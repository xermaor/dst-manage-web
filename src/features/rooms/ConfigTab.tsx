import { tr } from "../../shared/i18n/tr.ts";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Form, Input, InputNumber, Select, Space, Switch, Tag, Typography, } from 'antd';
import { ReloadOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { ApiError } from '../../shared/api/http';
import { CONFIG_FIELD_LABELS, draftFromConfig, extractConfigUpdate, type RoomConfigDraft, } from '../../entities/room/helpers';
import type { RoomConfig } from '../../entities/room/schemas';
import { useRoomConfigQuery, useUpdateRoomConfigMutation } from './hooks';
import { describeRoomError, extractFieldErrors, isVersionConflict } from './errorUtils';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import styles from './RoomPage.module.css';
interface ConfigBaseline {
    config: RoomConfig;
    etag: string;
    draft: RoomConfigDraft;
}
interface SaveErrorState {
    message: string;
    requestId?: string;
    conflict?: boolean;
}
const GAME_MODE_OPTIONS = [
    { value: 'endless', label: tr("\u65E0\u5C3D\uFF08endless\uFF09") },
    { value: 'survival', label: tr("\u751F\u5B58\uFF08survival\uFF09") },
    { value: 'wilderness', label: tr("\u8352\u91CE\uFF08wilderness\uFF09") },
];
const FORM_FIELD_NAMES: readonly (keyof RoomConfigDraft)[] = [
    'clusterName',
    'clusterDescription',
    'clusterIntention',
    'clusterPassword',
    'clusterLanguage',
    'maxPlayers',
    'gameMode',
    'pvp',
    'pauseWhenNoPlayers',
    'voteEnabled',
    'voteKickEnabled',
    'lanOnlyCluster',
    'offlineCluster',
    'whitelistSlots',
    'tickRate',
    'consoleEnabled',
    'maxSnapshots',
    'shardEnabled',
    'bindIp',
    'masterIp',
    'masterPort',
    'clusterKey',
    'steamGroupId',
    'steamGroupOnly',
    'steamGroupAdmins',
];
function isFormFieldName(name: string): name is keyof RoomConfigDraft {
    return (FORM_FIELD_NAMES as readonly string[]).includes(name);
}
export default function ConfigTab() {
    const [form] = Form.useForm<RoomConfigDraft>();
    const configQuery = useRoomConfigQuery(false);
    const updateMutation = useUpdateRoomConfigMutation();
    const [baseline, setBaseline] = useState<ConfigBaseline | null>(null);
    const [draft, setDraft] = useState<RoomConfigDraft | null>(null);
    const [tokenInput, setTokenInput] = useState('');
    const [clearToken, setClearToken] = useState(false);
    const [revealToken, setRevealToken] = useState(false);
    const [saveError, setSaveError] = useState<SaveErrorState | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [successDiff, setSuccessDiff] = useState<string[] | null>(null);
    const revealQuery = useRoomConfigQuery(true, revealToken);
    const applyBaseline = useCallback((config: RoomConfig, etag: string) => {
        const nextDraft = draftFromConfig(config);
        setBaseline({ config, etag, draft: nextDraft });
        setDraft(nextDraft);
        setTokenInput('');
        setClearToken(false);
        setRevealToken(false);
        setSaveError(null);
        setFieldErrors({});
        setSuccessDiff(null);
    }, []);
    useEffect(() => {
        if (!configQuery.data)
            return;
        if (baseline === null) {
            // Initializing the form draft from the first loaded snapshot.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            applyBaseline(configQuery.data.config, configQuery.data.etag);
        }
    }, [configQuery.data, baseline, applyBaseline]);
    useEffect(() => {
        if (!baseline)
            return;
        form.setFieldsValue(baseline.draft);
    }, [baseline, form]);
    const serverEtag = configQuery.data?.etag ?? '';
    const serverConflict = Boolean(baseline && serverEtag && baseline.etag && serverEtag !== baseline.etag);
    const diffResult = useMemo(() => {
        if (!baseline || !draft) {
            return { update: {}, changedFields: [] as string[] };
        }
        return extractConfigUpdate(baseline.draft, draft, {
            clusterToken: tokenInput,
            clearToken,
        });
    }, [baseline, draft, tokenInput, clearToken]);
    useDialogDraft(diffResult.changedFields.length > 0, updateMutation.isPending);
    const handleReloadLatest = useCallback(async () => {
        if (updateMutation.isPending)
            return;
        try {
            const result = await configQuery.refetch();
            const latest = result.data ?? configQuery.data;
            if (!latest) {
                message.error(tr("\u65E0\u6CD5\u83B7\u53D6\u6700\u65B0\u914D\u7F6E\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5"));
                return;
            }
            applyBaseline(latest.config, latest.etag);
            message.success(tr("\u5DF2\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E"));
        }
        catch (error) {
            message.error(describeRoomError(error, tr("\u91CD\u65B0\u52A0\u8F7D\u914D\u7F6E\u5931\u8D25")).message);
        }
    }, [applyBaseline, configQuery, updateMutation.isPending]);
    const handleResetDraft = () => {
        if (!baseline)
            return;
        const resetDraft = draftFromConfig(baseline.config);
        setDraft(resetDraft);
        form.setFieldsValue(resetDraft);
        setTokenInput('');
        setClearToken(false);
        setSaveError(null);
        setFieldErrors({});
    };
    const handleSave = async () => {
        if (!baseline || !draft || updateMutation.isPending)
            return;
        setSaveError(null);
        setFieldErrors({});
        setSuccessDiff(null);
        try {
            await form.validateFields();
        }
        catch {
            return;
        }
        if (diffResult.changedFields.length === 0) {
            message.info(tr("\u914D\u7F6E\u6CA1\u6709\u53D8\u66F4"));
            return;
        }
        try {
            const result = await updateMutation.mutateAsync({
                etag: baseline.etag,
                update: diffResult.update,
            });
            const nextDraft = draftFromConfig(result.config);
            setBaseline({ config: result.config, etag: result.etag, draft: nextDraft });
            setDraft(nextDraft);
            form.setFieldsValue(nextDraft);
            setTokenInput('');
            setClearToken(false);
            setRevealToken(false);
            setSaveError(null);
            setFieldErrors({});
            setSuccessDiff(result.diff);
            message.success(tr("\u623F\u95F4\u914D\u7F6E\u5DF2\u4FDD\u5B58"));
        }
        catch (error) {
            if (isVersionConflict(error)) {
                setSaveError({
                    message: describeRoomError(error, tr("\u914D\u7F6E\u5DF2\u88AB\u4FEE\u6539\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5")).message,
                    requestId: error instanceof ApiError ? error.requestId : undefined,
                    conflict: true,
                });
                return;
            }
            if (error instanceof ApiError && error.status === 428) {
                setSaveError({
                    message: tr("\u7F3A\u5C11\u914D\u7F6E\u7248\u672C\u4FE1\u606F\uFF08428\uFF09\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E\u540E\u518D\u4FDD\u5B58"),
                    requestId: error.requestId,
                    conflict: true,
                });
                return;
            }
            if (error instanceof ApiError && error.status === 422) {
                const details = extractFieldErrors(error);
                setFieldErrors(details);
                form.setFields(Object.entries(details)
                    .filter(([name]) => isFormFieldName(name))
                    .map(([name, msg]) => ({ name: name as keyof RoomConfigDraft, errors: [msg] })));
                setSaveError({
                    message: error.message || tr("\u914D\u7F6E\u53C2\u6570\u6821\u9A8C\u5931\u8D25"),
                    requestId: error.requestId,
                });
                return;
            }
            const info = describeRoomError(error, tr("\u4FDD\u5B58\u914D\u7F6E\u5931\u8D25"));
            setSaveError({ message: info.message, requestId: info.requestId });
            message.error(info.message);
        }
    };
    const errorInfo = configQuery.error
        ? describeRoomError(configQuery.error, tr("\u52A0\u8F7D\u623F\u95F4\u914D\u7F6E\u5931\u8D25"))
        : null;
    if (configQuery.isLoading && !configQuery.data && !baseline) {
        return <StateView status="loading" rows={8} title={tr("\u6B63\u5728\u52A0\u8F7D\u623F\u95F4\u914D\u7F6E")}/>;
    }
    if (!configQuery.data && errorInfo && !baseline) {
        return (<StateView status="error" title={tr("\u52A0\u8F7D\u623F\u95F4\u914D\u7F6E\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void configQuery.refetch()} retryText={tr("\u91CD\u8BD5")}/>);
    }
    if (!baseline || !draft) {
        return <StateView status="loading" rows={8} title={tr("\u6B63\u5728\u51C6\u5907\u914D\u7F6E\u8868\u5355")}/>;
    }
    const tokenSet = baseline.config.tokenSet || Boolean(baseline.config.clusterToken);
    const hasChanges = diffResult.changedFields.length > 0;
    const revealedToken = revealQuery.data?.config.clusterToken ?? '';
    const revealError = revealQuery.error
        ? describeRoomError(revealQuery.error, tr("\u8BFB\u53D6 Token \u5931\u8D25"))
        : null;
    const fieldErrorEntries = Object.entries(fieldErrors).filter(([name]) => !isFormFieldName(name));
    return (<div className={styles.formContainer}>
            {serverConflict ? (<Alert type="warning" showIcon title={tr("\u670D\u52A1\u5668\u914D\u7F6E\u5DF2\u66F4\u65B0")} description={tr("\u68C0\u6D4B\u5230\u670D\u52A1\u5668\u4E0A\u7684\u914D\u7F6E\u7248\u672C\u4E0E\u5F53\u524D\u8349\u7A3F\u4E0D\u4E00\u81F4\u3002\u5F53\u524D\u8868\u5355\u4ECD\u4FDD\u7559\u4F60\u7684\u672A\u4FDD\u5B58\u8349\u7A3F\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E\u540E\u518D\u5408\u5E76\u4FEE\u6539\uFF0C\u5426\u5219\u4FDD\u5B58\u4F1A\u89E6\u53D1\u7248\u672C\u51B2\u7A81\u3002")} action={<Button size="small" loading={configQuery.isFetching} onClick={() => void handleReloadLatest()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E")}</Button>}/>) : null}

            {saveError ? (<Alert type="error" showIcon closable onClose={() => setSaveError(null)} title={saveError.conflict ? tr("\u7248\u672C\u51B2\u7A81\uFF0C\u8349\u7A3F\u5DF2\u4FDD\u7559") : saveError.message} description={<Space orientation="vertical" size={4}>
                            {saveError.conflict ? (<span>
                                    {saveError.message}{tr("\u3002\u4F60\u7684\u4FEE\u6539\u4ECD\u4FDD\u7559\u5728\u8868\u5355\u4E2D\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E\u540E\u518D\u8C03\u6574\u3002")}</span>) : null}
                            {saveError.requestId ? (<Typography.Text type="secondary">
                                    Request ID:{' '}
                                    <Typography.Text code copyable={{ text: saveError.requestId }}>
                                        {saveError.requestId}
                                    </Typography.Text>
                                </Typography.Text>) : null}
                        </Space>} action={saveError.conflict ? (<Button size="small" loading={configQuery.isFetching} onClick={() => void handleReloadLatest()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E")}</Button>) : undefined}/>) : null}

            {successDiff ? (<Alert type="success" showIcon closable onClose={() => setSuccessDiff(null)} title={tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58")} description={successDiff.length > 0 ? (<Space wrap size={4}>
                                <Typography.Text type="secondary">{tr("\u53D8\u66F4\u5B57\u6BB5\uFF1A")}</Typography.Text>
                                {successDiff.map((field) => (<Tag key={field} color="blue">
                                        {CONFIG_FIELD_LABELS[field] ?? field}
                                    </Tag>))}
                            </Space>) : (tr("\u670D\u52A1\u5668\u672A\u62A5\u544A\u5B57\u6BB5\u53D8\u66F4\u3002"))}/>) : null}

            {fieldErrorEntries.length > 0 ? (<Alert type="error" showIcon title={tr("\u914D\u7F6E\u53C2\u6570\u6821\u9A8C\u5931\u8D25")} description={<ul className={styles.plainList}>
                            {fieldErrorEntries.map(([name, msg]) => (<li key={name}>
                                    {CONFIG_FIELD_LABELS[name] ?? name}：{msg}
                                </li>))}
                        </ul>}/>) : null}

            <Alert type="info" showIcon title={tr("\u4FDD\u7559\u8349\u7A3F\u63D0\u793A")} description={tr("\u82E5\u670D\u52A1\u5668\u914D\u7F6E\u5728\u4F60\u7F16\u8F91\u671F\u95F4\u53D1\u751F\u53D8\u5316\uFF0C\u9875\u9762\u4F1A\u63D0\u793A\u7248\u672C\u51B2\u7A81\u5E76\u4FDD\u7559\u5F53\u524D\u8349\u7A3F\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u8986\u76D6\u4F60\u7684\u4FEE\u6539\u3002")}/>

            <Form<RoomConfigDraft> form={form} layout="vertical" onValuesChange={(_changed, all) => setDraft(all as RoomConfigDraft)}>
                <Card size="small" title={tr("\u57FA\u7840\u914D\u7F6E")}>
                    <div className={styles.formGrid}>
                        <Form.Item label={tr("\u623F\u95F4\u540D\u79F0")} name="clusterName" rules={[
            { required: true, whitespace: true, message: tr("\u8BF7\u8F93\u5165\u623F\u95F4\u540D\u79F0") },
            { max: 64, message: tr("\u623F\u95F4\u540D\u79F0\u957F\u5EA6\u9700\u5728 1-64 \u4E2A\u5B57\u7B26\u4E4B\u95F4") },
        ]}>
                            <Input maxLength={64} placeholder={tr("\u4F8B\u5982 Cluster_1")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u623F\u95F4\u5BC6\u7801")} name="clusterPassword">
                            <Input maxLength={64} placeholder={tr("\u7559\u7A7A\u8868\u793A\u65E0\u5BC6\u7801")} autoComplete="off"/>
                        </Form.Item>
                        <Form.Item label={tr("\u623F\u95F4\u63CF\u8FF0")} name="clusterDescription">
                            <Input placeholder={tr("\u53EF\u9009")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u623F\u95F4\u503E\u5411")} name="clusterIntention">
                            <Input placeholder={tr("\u53EF\u9009")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u623F\u95F4\u8BED\u8A00")} name="clusterLanguage">
                            <Input placeholder={tr("\u53EF\u9009\uFF0C\u4F8B\u5982 zh")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u6700\u5927\u73A9\u5BB6\u6570")} name="maxPlayers" rules={[
            { required: true, message: tr("\u8BF7\u8F93\u5165\u6700\u5927\u73A9\u5BB6\u6570") },
            { type: 'number', min: 1, max: 64, message: tr("\u6700\u5927\u73A9\u5BB6\u6570\u9700\u5728 1-64 \u4E4B\u95F4") },
        ]}>
                            <InputNumber min={1} max={64} precision={0} className={styles.fullWidth}/>
                        </Form.Item>
                        <Form.Item label={tr("\u6E38\u620F\u6A21\u5F0F")} name="gameMode" rules={[{ required: true, message: tr("\u8BF7\u9009\u62E9\u6E38\u620F\u6A21\u5F0F") }]}>
                            <Select options={GAME_MODE_OPTIONS}/>
                        </Form.Item>
                        <Form.Item label={tr("\u767D\u540D\u5355\u69FD\u4F4D")} name="whitelistSlots">
                            <InputNumber min={0} precision={0} className={styles.fullWidth}/>
                        </Form.Item>
                        <Form.Item label={tr("Tick \u901F\u7387")} name="tickRate">
                            <InputNumber min={1} precision={0} className={styles.fullWidth}/>
                        </Form.Item>
                        <Form.Item label={tr("\u6700\u5927\u5FEB\u7167\u6570")} name="maxSnapshots">
                            <InputNumber min={0} precision={0} className={styles.fullWidth}/>
                        </Form.Item>
                        <Form.Item label="PVP" name="pvp" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("\u65E0\u73A9\u5BB6\u65F6\u6682\u505C")} name="pauseWhenNoPlayers" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("\u542F\u7528\u6295\u7968")} name="voteEnabled" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("\u542F\u7528\u6295\u7968\u8E22\u4EBA")} name="voteKickEnabled" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("\u542F\u7528\u63A7\u5236\u53F0")} name="consoleEnabled" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                    </div>
                </Card>

                <Card size="small" title={tr("\u7F51\u7EDC\u4E0E\u7AEF\u53E3")}>
                    <div className={styles.formGrid}>
                        <Form.Item label={tr("\u7ED1\u5B9A IP\uFF08bindIp\uFF09")} name="bindIp">
                            <Input placeholder={tr("\u7559\u7A7A\u8868\u793A\u9ED8\u8BA4")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u4E3B\u4E16\u754C IP\uFF08masterIp\uFF09")} name="masterIp">
                            <Input placeholder={tr("\u7559\u7A7A\u8868\u793A\u9ED8\u8BA4")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u4E3B\u4E16\u754C\u7AEF\u53E3\uFF08masterPort\uFF09")} name="masterPort" rules={[
            { required: true, message: tr("\u8BF7\u8F93\u5165\u4E3B\u4E16\u754C\u7AEF\u53E3") },
            { type: 'number', min: 1, max: 65535, message: tr("\u7AEF\u53E3\u9700\u5728 1-65535 \u4E4B\u95F4") },
        ]}>
                            <InputNumber min={1} max={65535} precision={0} className={styles.fullWidth}/>
                        </Form.Item>
                        <Form.Item label={tr("\u4EC5\u5C40\u57DF\u7F51\uFF08lanOnlyCluster\uFF09")} name="lanOnlyCluster" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("\u79BB\u7EBF\u623F\u95F4\uFF08offlineCluster\uFF09")} name="offlineCluster" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("\u542F\u7528\u5206\u7247\uFF08shardEnabled\uFF09")} name="shardEnabled" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                    </div>
                </Card>

                <Card size="small" title={tr("Steam \u4E0E Token")}>
                    <div className={styles.formGrid}>
                        <Form.Item label="Cluster Key" name="clusterKey">
                            <Input placeholder={tr("\u53EF\u9009")} autoComplete="off"/>
                        </Form.Item>
                        <Form.Item label={tr("Steam \u7EC4 ID")} name="steamGroupId">
                            <Input placeholder={tr("\u53EF\u9009")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u4EC5 Steam \u7EC4")} name="steamGroupOnly" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item label={tr("Steam \u7EC4\u7BA1\u7406\u5458")} name="steamGroupAdmins" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                    </div>

                    <div className={styles.tokenSection}>
                        <Space wrap align="center">
                            <Typography.Text strong>Cluster Token</Typography.Text>
                            {tokenSet ? (<Tag color="green">{tr("\u5DF2\u8BBE\u7F6E")}</Tag>) : (<Tag>{tr("\u672A\u8BBE\u7F6E")}</Tag>)}
                            {clearToken ? <Tag color="orange">{tr("\u4FDD\u5B58\u540E\u5C06\u6E05\u9664")}</Tag> : null}
                        </Space>
                        <Space wrap>
                            <Button size="small" onClick={() => setRevealToken((prev) => !prev)} loading={revealToken && revealQuery.isFetching} disabled={!tokenSet}>
                                {revealToken ? tr("\u9690\u85CF token") : tr("\u663E\u793A token")}
                            </Button>
                            <Button size="small" danger={!clearToken} disabled={!tokenSet && !clearToken} onClick={() => {
            setClearToken((prev) => !prev);
            setTokenInput('');
        }}>
                                {clearToken ? tr("\u53D6\u6D88\u6E05\u9664 token") : tr("\u6E05\u9664 token")}
                            </Button>
                        </Space>
                    </div>

                    {revealToken ? (<div className={styles.revealBox}>
                            {revealQuery.isFetching ? (<Typography.Text type="secondary">{tr("\u6B63\u5728\u8BFB\u53D6 Token\u2026")}</Typography.Text>) : revealError ? (<Alert type="error" showIcon title={tr("\u8BFB\u53D6 Token \u5931\u8D25")} description={revealError.message}/>) : revealedToken ? (<Typography.Text code copyable={{ text: revealedToken }}>
                                    {revealedToken}
                                </Typography.Text>) : (<Typography.Text type="secondary">{tr("\u672A\u8BBE\u7F6E Token")}</Typography.Text>)}
                        </div>) : (<Typography.Text type="secondary">{tr("\u5F53\u524D Token \u4EE5 ******** \u63A9\u7801\u663E\u793A\uFF0C\u9ED8\u8BA4\u4E0D\u5C55\u793A\u3002")}</Typography.Text>)}

                    {clearToken ? (<Alert type="warning" showIcon title={tr("\u5C06\u5728\u4FDD\u5B58\u65F6\u6E05\u9664\u5DF2\u4FDD\u5B58\u7684 Cluster Token")} description={tr("\u6E05\u9664\u540E\u9700\u8981\u91CD\u65B0\u586B\u5199 Token \u624D\u80FD\u8FDE\u63A5 Klei \u670D\u52A1\uFF0C\u8BF7\u786E\u8BA4\u64CD\u4F5C\u3002")}/>) : null}

                    <Form.Item label={tr("\u66FF\u6362 Token")} extra={tr("\u7559\u7A7A\u8868\u793A\u4FDD\u6301\u73B0\u6709 Token \u4E0D\u53D8\uFF1B\u586B\u5199\u540E\u4FDD\u5B58\u65F6\u66FF\u6362\uFF0C\u4E0D\u4F1A\u56DE\u663E\u5DF2\u4FDD\u5B58\u7684 Token\u3002")} className={styles.tokenInput}>
                        <Input.Password value={tokenInput} disabled={clearToken} autoComplete="off" placeholder={clearToken
            ? tr("\u5C06\u6E05\u9664\u5DF2\u4FDD\u5B58\u7684 token") : tokenSet
            ? tr("********\uFF08\u5DF2\u8BBE\u7F6E\uFF0C\u7559\u7A7A\u4FDD\u6301\u4E0D\u53D8\uFF09") : tr("\u672A\u8BBE\u7F6E\uFF0C\u8F93\u5165\u65B0\u7684 token")} onChange={(event) => {
            setTokenInput(event.target.value);
            if (clearToken)
                setClearToken(false);
        }}/>
                    </Form.Item>
                </Card>

                <div className={styles.formActions}>
                    <Space wrap>
                        <Button type="primary" icon={<SaveOutlined />} loading={updateMutation.isPending} disabled={!hasChanges} onClick={() => void handleSave()}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
                        <Button icon={<UndoOutlined />} disabled={!hasChanges || updateMutation.isPending} onClick={handleResetDraft}>{tr("\u91CD\u7F6E\u8349\u7A3F")}</Button>
                        <Button icon={<ReloadOutlined />} disabled={updateMutation.isPending} loading={configQuery.isFetching} onClick={() => void handleReloadLatest()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u914D\u7F6E")}</Button>
                        {hasChanges ? (<Tag color="orange">{tr("\u6709")}{diffResult.changedFields.length}{tr("\u9879\u672A\u4FDD\u5B58\u4FEE\u6539")}</Tag>) : (<Tag>{tr("\u65E0\u672A\u4FDD\u5B58\u4FEE\u6539")}</Tag>)}
                    </Space>
                </div>
            </Form>
        </div>);
}
