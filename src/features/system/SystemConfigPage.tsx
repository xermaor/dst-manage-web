import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, Popover, Select, Space, Switch, Tag, Typography, } from 'antd';
import { InfoCircleOutlined, ReloadOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { DST_CONFIG_ARCH_OPTIONS, DST_CONFIG_CONTAINER_LOCKED_KEYS, DST_CONFIG_FIELD_LABELS, buildDstConfigPatch, validateDstConfigDraft, type DstConfig, type DstConfigWritableKey, } from '../../entities/system/configHelpers';
import { describeSystemError } from '../../entities/system/helpers';
import { dstConfigKeys, fetchDstConfig, saveDstConfig } from './dstConfigApi';
import styles from './system.module.css';
const LOCKED_KEYS = new Set<DstConfigWritableKey>(DST_CONFIG_CONTAINER_LOCKED_KEYS);
function fieldLabel(key: DstConfigWritableKey, text: string): string {
    return `${text}（${key}）`;
}
export default function SystemConfigPage() {
    const queryClient = useQueryClient();
    const [form] = Form.useForm<DstConfig>();
    const [baseline, setBaseline] = useState<DstConfig | null>(null);
    const [draft, setDraft] = useState<DstConfig | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<DstConfigWritableKey, string>>>({});
    const [saveError, setSaveError] = useState<{
        message: string;
        requestId?: string;
    } | null>(null);
    const [saving, setSaving] = useState(false);
    const configQuery = useQuery({
        queryKey: dstConfigKeys.all,
        queryFn: ({ signal }) => fetchDstConfig(signal),
        staleTime: 0,
        retry: false,
    });
    const applyBaseline = useCallback((config: DstConfig) => {
        setBaseline(config);
        setDraft(config);
        form.setFieldsValue(config);
        setFieldErrors({});
        setSaveError(null);
    }, [form]);
    useEffect(() => {
        if (!configQuery.data || baseline !== null)
            return;
        // Initialize the editable draft from the first loaded server snapshot.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        applyBaseline(configQuery.data);
    }, [configQuery.data, baseline, applyBaseline]);
    const containerMode = baseline?.containerMode === true;
    const flPatchSupported = baseline?.flPatchSupported !== false;
    const patch = useMemo(() => {
        if (!baseline || !draft)
            return {};
        return buildDstConfigPatch(baseline, draft);
    }, [baseline, draft]);
    const dirty = Object.keys(patch).length > 0;
    const errorEntries = Object.entries(fieldErrors) as Array<[
        DstConfigWritableKey,
        string
    ]>;
    const refresh = async () => {
        if (dirty) {
            message.warning(tr("\u5F53\u524D\u6709\u672A\u4FDD\u5B58\u7684\u4FEE\u6539\uFF0C\u8BF7\u5148\u4FDD\u5B58\u6216\u91CD\u7F6E\u540E\u518D\u5237\u65B0"));
            return;
        }
        try {
            const result = await configQuery.refetch();
            if (result.data) {
                applyBaseline(result.data);
                message.success(tr("\u5DF2\u91CD\u65B0\u52A0\u8F7D DST \u914D\u7F6E"));
            }
        }
        catch (error) {
            message.error(describeSystemError(error, tr("\u5237\u65B0 DST \u914D\u7F6E\u5931\u8D25")).message);
        }
    };
    const resetDraft = () => {
        if (!baseline)
            return;
        setDraft(baseline);
        form.setFieldsValue(baseline);
        setFieldErrors({});
        setSaveError(null);
        message.info(tr("\u5DF2\u6062\u590D\u4E3A\u5DF2\u4FDD\u5B58\u7684\u914D\u7F6E"));
    };
    const handleSave = async () => {
        if (!baseline || !draft || saving)
            return;
        const formValues = form.getFieldsValue();
        const draftNow: DstConfig = {
            ...baseline,
            ...draft,
            ...formValues,
            arch: draft.arch,
            flPatchEnabled: draft.flPatchEnabled,
            beta: draft.beta,
        };
        const errors = validateDstConfigDraft(draftNow, {
            containerMode: baseline.containerMode,
            flPatchSupported: baseline.flPatchSupported,
        });
        setFieldErrors(errors);
        const errorKeys = Object.keys(errors) as DstConfigWritableKey[];
        if (errorKeys.length > 0) {
            message.error(errors[errorKeys[0]] ?? tr("\u8BF7\u68C0\u67E5\u8868\u5355\u586B\u5199"));
            return;
        }
        const nextPatch = buildDstConfigPatch(baseline, draftNow);
        if (Object.keys(nextPatch).length === 0) {
            message.info(tr("\u914D\u7F6E\u6CA1\u6709\u53D8\u66F4"));
            return;
        }
        setSaving(true);
        setSaveError(null);
        try {
            const updated = await saveDstConfig(nextPatch);
            applyBaseline(updated);
            queryClient.setQueryData(dstConfigKeys.all, updated);
            void queryClient.invalidateQueries({
                predicate: (query) => {
                    const key = query.queryKey;
                    if (!Array.isArray(key) || key[0] !== 'v2')
                        return false;
                    return key[1] !== 'dst-config' && key[1] !== 'user' && key[1] !== 'auth';
                },
            });
            message.success(tr("DST \u914D\u7F6E\u5DF2\u4FDD\u5B58\uFF0C\u90E8\u5206\u4FEE\u6539\u53EF\u80FD\u9700\u8981\u91CD\u542F\u6E38\u620F\u6216\u91CD\u8F7D\u914D\u7F6E\u540E\u751F\u6548"));
        }
        catch (error) {
            const info = describeSystemError(error, tr("\u4FDD\u5B58 DST \u914D\u7F6E\u5931\u8D25"));
            setSaveError({ message: info.message, requestId: info.requestId });
            message.error(info.message);
        }
        finally {
            setSaving(false);
        }
    };
    const updateBeta = (checked: boolean) => {
        const nextBeta = checked ? 1 : 0;
        setDraft((current) => (current ? { ...current, beta: nextBeta } : current));
        if (fieldErrors.beta) {
            setFieldErrors((current) => {
                const next = { ...current };
                delete next.beta;
                return next;
            });
        }
        if (saveError)
            setSaveError(null);
    };
    const updateDraft = (changed: Partial<DstConfig>) => {
        setDraft((current) => (current ? { ...current, ...changed } : current));
        if (Object.keys(changed).some((key) => key in fieldErrors)) {
            setFieldErrors((current) => {
                const next = { ...current };
                for (const key of Object.keys(changed)) {
                    delete next[key as DstConfigWritableKey];
                }
                return next;
            });
        }
    };
    const handleValuesChange = (changed: Partial<DstConfig>) => {
        if ('arch' in changed) {
            if (changed.arch === 32) {
                updateDraft({ arch: 32, flPatchEnabled: false });
                return;
            }
            updateDraft({ arch: 64 });
            return;
        }
        updateDraft(changed);
    };
    const updateFlPatch = (checked: boolean) => {
        updateDraft({ flPatchEnabled: checked });
    };
    const selectedArch = Number(draft?.arch ?? baseline?.arch ?? 32) === 64 ? 64 : 32;
    const selectedArchOption = DST_CONFIG_ARCH_OPTIONS.find((option) => option.value === selectedArch);
    const flPatchEnabled = draft?.flPatchEnabled === true;
    const betaEnabled = Number(draft?.beta ?? baseline?.beta ?? 0) === 1;
    const renderFieldExtra = (key: DstConfigWritableKey, extra?: string) => {
        if (containerMode && LOCKED_KEYS.has(key)) {
            return tr("\u5BB9\u5668\u6A21\u5F0F\u4E0B\u8BE5\u8DEF\u5F84\u7531\u955C\u50CF\u56FA\u5B9A\uFF0C\u5DF2\u9501\u5B9A\u4E0D\u53EF\u4FEE\u6539");
        }
        return extra;
    };
    const renderError = (key: DstConfigWritableKey) => fieldErrors[key] ? <div className={styles.fieldError}>{fieldErrors[key]}</div> : null;
    return (<div className={styles.page}>
            <PageHeader title={tr("DST \u914D\u7F6E")} description={tr("\u914D\u7F6E\u9762\u677F\u4E0E DST \u4E13\u7528\u670D\u52A1\u5668\u5171\u4EAB\u7684\u5B89\u88C5\u8DEF\u5F84\u3001\u96C6\u7FA4\u5B58\u6863\u8DEF\u5F84\u53CA\u542F\u52A8\u53C2\u6570\u3002")} actions={<Space wrap size={8}>
                        <Popover
                            placement="bottomRight"
                            trigger={['click']}
                            title={tr("\u914D\u7F6E\u8BF4\u660E")}
                            content={<div className={styles.hintPopover}>
                                <p>{tr("DST \u914D\u7F6E\u4E2D\u7684\u5B89\u88C5\u8DEF\u5F84\u3001\u670D\u52A1\u5668\u67B6\u6784\u3001FL \u6027\u80FD\u8865\u4E01\u7B49\u4FEE\u6539\u901A\u5E38\u9700\u8981\u91CD\u542F\u5BF9\u5E94\u4E16\u754C\uFF08\u6216\u5728\u5BB9\u5668/\u670D\u52A1\u4E2D\u91CD\u8F7D\u914D\u7F6E\uFF09\u540E\u624D\u80FD\u751F\u6548\u3002\u4FEE\u6539\u524D\u8BF7\u786E\u8BA4\u76EE\u6807\u76EE\u5F55\u5B58\u5728\u4E14\u9762\u677F\u8FDB\u7A0B\u5177\u6709\u8BFB\u5199\u6743\u9650\u3002")}</p>
                                <p>{tr("\u9762\u677F\u901A\u8FC7 steamcmd \u5B89\u88C5/\u66F4\u65B0\u670D\u52A1\u7AEF\uFF0C\u5E76\u4F7F\u7528 forceInstallDir\u3001persistentStorageRoot\u3001confDir\u3001cluster \u7EC4\u6210\u5B58\u6863\u76EE\u5F55\uFF1B\u82E5\u4F7F\u7528 Docker\uFF0C\u8BF7\u786E\u4FDD\u8FD9\u4E9B\u8DEF\u5F84\u5728\u5BB9\u5668\u5185\u53EF\u8FBE\u3002")}</p>
                                {containerMode ? <p>{tr("\u68C0\u6D4B\u5230 DST_ADMIN_CONTAINER_MODE=true\uFF1Asteamcmd\u3001force_install_dir\u3001cluster \u7B49\u8DEF\u5F84\u7531 Docker \u955C\u50CF\u56FA\u5B9A\uFF0C\u76F8\u5173\u5B57\u6BB5\u5DF2\u7981\u7528\u7F16\u8F91\u3002\u5982\u9700\u8C03\u6574\uFF0C\u8BF7\u4FEE\u6539\u5BB9\u5668\u6302\u8F7D\u6216\u955C\u50CF\u914D\u7F6E\uFF0C\u800C\u4E0D\u662F\u5728\u6B64\u5904\u4FEE\u6539\u3002")}</p> : null}
                                <Space wrap size={8}>
                                    <Link to="/room">{tr("\u524D\u5F80\u623F\u95F4\u914D\u7F6E")}</Link>
                                    <Link to="/worlds">{tr("\u524D\u5F80\u4E16\u754C\u7BA1\u7406")}</Link>
                                </Space>
                            </div>}
                        >
                            <Button type="text" size="small" icon={<InfoCircleOutlined />}>{tr("\u8BF4\u660E")}</Button>
                        </Popover>
                        <Button icon={<ReloadOutlined />} loading={configQuery.isFetching} onClick={() => void refresh()}>{tr("\u5237\u65B0")}</Button>
                        <Button icon={<UndoOutlined />} disabled={!dirty || saving} onClick={resetDraft}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                        <Button type="primary" icon={<SaveOutlined />} loading={saving} disabled={!baseline || saving} onClick={() => void handleSave()}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
                    </Space>}/>

            {saveError ? (<Alert type="error" showIcon closable title={tr("\u4FDD\u5B58 DST \u914D\u7F6E\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                            <span>{saveError.message}</span>
                            {saveError.requestId ? (<Typography.Text type="secondary">
                                    Request ID: <Typography.Text code copyable={{ text: saveError.requestId }}>{saveError.requestId}</Typography.Text>
                                </Typography.Text>) : null}
                        </Space>} onClose={() => setSaveError(null)}/>) : null}

            {errorEntries.length > 0 ? (<Alert type="error" showIcon title={tr("\u8BF7\u4FEE\u6B63\u4EE5\u4E0B\u914D\u7F6E\u9879\u540E\u518D\u4FDD\u5B58")} description={<Space orientation="vertical" size={2}>
                            {errorEntries.map(([key, text]) => (<span key={key}>
                                    {DST_CONFIG_FIELD_LABELS[key] ?? key}：{text}
                                </span>))}
                        </Space>}/>) : null}

            {configQuery.isLoading && !baseline ? (<StateView status="loading" rows={8}/>) : configQuery.isError && !baseline ? (<StateView status="error" title={tr("\u52A0\u8F7D DST \u914D\u7F6E\u5931\u8D25")} description={describeSystemError(configQuery.error, tr("\u83B7\u53D6 DST \u914D\u7F6E\u5931\u8D25")).message} requestId={describeSystemError(configQuery.error, tr("\u83B7\u53D6 DST \u914D\u7F6E\u5931\u8D25")).requestId} onRetry={() => void configQuery.refetch()}/>) : baseline && draft ? (<Form<DstConfig> form={form} layout="vertical" onValuesChange={(changed: Partial<DstConfig>) => handleValuesChange(changed)}>
                    <div className={styles.stack}>
                        <Card size="small" title={tr("\u5B89\u88C5\u8DEF\u5F84")} extra={<Tag color="blue">{tr("SteamCMD / \u670D\u52A1\u7AEF")}</Tag>}>
                            <div className={styles.writeGrid}>
                                <div>
                                    <Form.Item label={fieldLabel('steamcmd', tr("SteamCMD \u8DEF\u5F84"))} name="steamcmd" extra={renderFieldExtra('steamcmd', tr("steamcmd \u53EF\u6267\u884C\u6587\u4EF6\u6216\u811A\u672C\u6240\u5728\u76EE\u5F55"))} validateStatus={fieldErrors.steamcmd ? 'error' : undefined}>
                                        <Input disabled={containerMode} placeholder="/opt/steamcmd" allowClear={!containerMode}/>
                                    </Form.Item>
                                    {renderError('steamcmd')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('forceInstallDir', tr("DST \u670D\u52A1\u7AEF\u5B89\u88C5\u76EE\u5F55"))} name="forceInstallDir" extra={renderFieldExtra('forceInstallDir', tr("DST \u4E13\u7528\u670D\u52A1\u7AEF\uFF08app 343050\uFF09\u5B89\u88C5\u76EE\u5F55"))} validateStatus={fieldErrors.forceInstallDir ? 'error' : undefined}>
                                        <Input disabled={containerMode} placeholder="/opt/dst-dedicated-server" allowClear={!containerMode}/>
                                    </Form.Item>
                                    {renderError('forceInstallDir')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('doNotStarveServerDirectory', tr("DST \u670D\u52A1\u7AEF\u6570\u636E\u76EE\u5F55"))} name="doNotStarveServerDirectory" extra={tr("\u670D\u52A1\u7AEF\u6570\u636E\u76EE\u5F55\uFF08doNotStarveServerDirectory\uFF09")} validateStatus={fieldErrors.doNotStarveServerDirectory ? 'error' : undefined}>
                                        <Input placeholder="/opt/dst/data" allowClear/>
                                    </Form.Item>
                                    {renderError('doNotStarveServerDirectory')}
                                </div>
                            </div>
                        </Card>

                        <Card size="small" title={tr("\u96C6\u7FA4\u4E0E\u5B58\u6863\u8DEF\u5F84")} extra={<Tag color="cyan">Cluster / Save</Tag>}>
                            <div className={styles.writeGrid}>
                                <div>
                                    <Form.Item label={fieldLabel('cluster', tr("\u96C6\u7FA4\u540D\u79F0"))} name="cluster" extra={renderFieldExtra('cluster', tr("\u9762\u677F\u7BA1\u7406\u4E0E DST \u5B9E\u9645\u4F7F\u7528\u7684\u96C6\u7FA4\u76EE\u5F55\u540D\uFF0C\u4F8B\u5982 Cluster_1"))} validateStatus={fieldErrors.cluster ? 'error' : undefined}>
                                        <Input disabled={containerMode} placeholder="Cluster_1" allowClear={!containerMode}/>
                                    </Form.Item>
                                    {renderError('cluster')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('persistentStorageRoot', tr("\u5B58\u6863\u6839\u76EE\u5F55"))} name="persistentStorageRoot" extra={tr("persistent_storage_root\uFF0C\u9965\u8352\u5B58\u6863\u76EE\u5F55\u7684\u6839\u8DEF\u5F84")} validateStatus={fieldErrors.persistentStorageRoot ? 'error' : undefined}>
                                        <Input placeholder="/root/.klei" allowClear/>
                                    </Form.Item>
                                    {renderError('persistentStorageRoot')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('confDir', tr("\u914D\u7F6E\u76EE\u5F55"))} name="confDir" extra={tr("conf_dir\uFF0C\u901A\u5E38\u4E3A DoNotStarveTogether")} validateStatus={fieldErrors.confDir ? 'error' : undefined}>
                                        <Input placeholder="DoNotStarveTogether" allowClear/>
                                    </Form.Item>
                                    {renderError('confDir')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('backup', tr("\u5907\u4EFD\u76EE\u5F55"))} name="backup" extra={tr("\u9762\u677F\u521B\u5EFA\u4E0E\u6062\u590D\u5907\u4EFD\u7684\u76EE\u5F55")} validateStatus={fieldErrors.backup ? 'error' : undefined}>
                                        <Input placeholder="/opt/backup" allowClear/>
                                    </Form.Item>
                                    {renderError('backup')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('ugcDirectory', tr("UGC \u76EE\u5F55"))} name="ugcDirectory" extra={tr("ugc_directory\uFF0C\u6A21\u7EC4 UGC \u7F13\u5B58\u76EE\u5F55")} validateStatus={fieldErrors.ugcDirectory ? 'error' : undefined}>
                                        <Input placeholder="/opt/ugc" allowClear/>
                                    </Form.Item>
                                    {renderError('ugcDirectory')}
                                </div>
                                <div>
                                    <Form.Item label={fieldLabel('modDownloadPath', tr("\u6A21\u7EC4\u4E0B\u8F7D\u76EE\u5F55"))} name="modDownloadPath" extra={tr("\u6A21\u7EC4\u4E0B\u8F7D\u4E0E\u89E3\u538B\u7684\u5DE5\u4F5C\u76EE\u5F55")} validateStatus={fieldErrors.modDownloadPath ? 'error' : undefined}>
                                        <Input placeholder="/opt/mods" allowClear/>
                                    </Form.Item>
                                    {renderError('modDownloadPath')}
                                </div>
                            </div>
                        </Card>

                        <Card size="small" title={tr("\u8FD0\u884C\u53C2\u6570")} extra={<Tag color="purple">{tr("\u542F\u52A8 / \u5206\u652F")}</Tag>}>
                            <div className={styles.writeGrid}>
                                <div>
                                    <Form.Item label={fieldLabel('arch', tr("\u670D\u52A1\u5668\u67B6\u6784"))} name="arch" extra={<span>
                                                {selectedArchOption
                    ? selectedArchOption.description
                    : tr("\u9009\u62E9\u670D\u52A1\u5668\u67B6\u6784")}
                                            </span>} validateStatus={fieldErrors.arch ? 'error' : undefined}>
                                        <Select aria-label={tr("\u9009\u62E9\u670D\u52A1\u5668\u67B6\u6784")} options={DST_CONFIG_ARCH_OPTIONS.map((option) => ({
                value: option.value,
                label: `${option.value} · ${option.label} — ${option.description}`,
            }))}/>
                                    </Form.Item>
                                    {renderError('arch')}
                                    <Form.Item label={fieldLabel('flPatchEnabled', tr("FL \u6027\u80FD\u8865\u4E01"))} extra={!flPatchSupported ? tr("FL \u6027\u80FD\u8865\u4E01\u4EC5\u652F\u6301 Linux x86-64\uFF0C\u5E76\u9700\u8981\u5B89\u88C5 FL \u6027\u80FD\u8865\u4E01\u3002") : tr("\u5F00\u542F\u540E\uFF0C64 \u4F4D\u4E16\u754C\u542F\u52A8\u65F6\u52A0\u8F7D FL \u6027\u80FD\u8865\u4E01\uFF08\u4EC5\u652F\u6301 Linux x86-64\uFF09\uFF0C\u4FEE\u6539\u540E\u9700\u91CD\u542F\u4E16\u754C\u751F\u6548\u3002")} validateStatus={fieldErrors.flPatchEnabled ? 'error' : undefined}>
                                        <Space wrap size={10}>
                                            <Switch checked={flPatchEnabled && selectedArch === 64 && flPatchSupported} disabled={!flPatchSupported || selectedArch === 32} checkedChildren={tr("\u5F00\u542F")} unCheckedChildren={tr("\u5173\u95ED")} onChange={updateFlPatch} aria-label={tr("\u5207\u6362 FL \u6027\u80FD\u8865\u4E01")}/>
                                            <Typography.Text type="secondary">
                                                {selectedArch === 32
                    ? tr("\u0033\u0032 \u4F4D\u67B6\u6784\u4E0D\u652F\u6301 FL \u6027\u80FD\u8865\u4E01")
                    : flPatchEnabled ? 'flPatchEnabled = true' : 'flPatchEnabled = false'}
                                            </Typography.Text>
                                        </Space>
                                    </Form.Item>
                                    {renderError('flPatchEnabled')}
                                    <div className={styles.inlineHint}>
                                        <InfoCircleOutlined />
                                        <span>{tr("Lua \u8FD0\u884C\u6A21\u5F0F\u8BF7\u5728 LuaJIT \u7BA1\u7406\u9875\u6309\u4E16\u754C\u8BBE\u7F6E")}：{tr("\u539F\u7248 Game Lua\u3001LuaJIT \u6216\u5B9E\u9A8C\u6027\u5206\u4EE3 GC \u7531\u4E16\u754C\u8FD0\u884C\u6A21\u5F0F\u51B3\u5B9A\uFF0C\u672C\u9875\u53EA\u914D\u7F6E\u57FA\u7840\u67B6\u6784\u4E0E FL \u6027\u80FD\u8865\u4E01\u3002")}</span>
                                    </div>
                                </div>
                                <div>
                                    <Form.Item label={tr("Beta \u6D4B\u8BD5\u5206\u652F\uFF08beta\uFF09")} extra={betaEnabled
                ? tr("\u5DF2\u5F00\u542F beta \u5206\u652F\uFF08beta=1\uFF09\uFF0C\u542F\u52A8/\u66F4\u65B0\u5C06\u4F7F\u7528\u6D4B\u8BD5\u5206\u652F") : tr("\u5F53\u524D\u4F7F\u7528\u6B63\u5F0F\u5206\u652F\uFF08beta=0\uFF09")}>
                                        <Space wrap size={10}>
                                            <Switch checked={betaEnabled} checkedChildren={tr("\u5F00\u542F")} unCheckedChildren={tr("\u5173\u95ED")} onChange={updateBeta} aria-label={tr("\u5207\u6362 Beta \u6D4B\u8BD5\u5206\u652F")}/>
                                            <Typography.Text type="secondary">
                                                {betaEnabled ? 'beta = 1' : 'beta = 0'}
                                            </Typography.Text>
                                        </Space>
                                    </Form.Item>
                                    {renderError('beta')}
                                </div>
                            </div>
                        </Card>

                        <Card size="small">
                            <div className={styles.toolbar}>
                                <Space wrap size={8}>
                                    <Tag color={dirty ? 'orange' : 'default'}>
                                        {dirty ? trTpl("\u6709 {0} \u9879\u672A\u4FDD\u5B58\u4FEE\u6539", Object.keys(patch).length) : tr("\u914D\u7F6E\u5DF2\u540C\u6B65")}
                                    </Tag>
                                    {containerMode ? <Tag color="gold">{tr("\u5BB9\u5668\u6A21\u5F0F")}</Tag> : null}
                                    {!flPatchSupported ? <Tag>{tr("\u6027\u80FD\u8865\u4E01\u4E0D\u53EF\u7528")}</Tag> : null}
                                </Space>
                                <Space wrap size={8}>
                                    <Button icon={<UndoOutlined />} disabled={!dirty || saving} onClick={resetDraft}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                                    <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void handleSave()}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
                                </Space>
                            </div>
                        </Card>
                    </div>
                </Form>) : null}
        </div>);
}
