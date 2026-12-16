import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Input, Space, Tabs, Tag, Typography } from 'antd';
import { ReloadOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { ApiError } from '../../shared/api/http';
import { ACCESS_LIST_LABELS, ACCESS_LIST_NAMES, type AccessListDTO, type AccessListName, } from '../../entities/room/schemas';
import { validateAccessListText } from '../../entities/room/helpers';
import { useAccessListQuery, useUpdateAccessListMutation } from './hooks';
import { describeRoomError, extractFieldErrors, isVersionConflict } from './errorUtils';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import styles from './RoomPage.module.css';
interface AccessBaseline {
    items: string[];
    etag: string;
}
interface EditorError {
    message: string;
    requestId?: string;
    conflict?: boolean;
}
function AccessListEditor({ list }: {
    list: AccessListName;
}) {
    const query = useAccessListQuery(list);
    const mutation = useUpdateAccessListMutation();
    const [baseline, setBaseline] = useState<AccessBaseline | null>(null);
    const [text, setText] = useState('');
    const [conflict, setConflict] = useState(false);
    const [errorState, setErrorState] = useState<EditorError | null>(null);
    const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
    const [successText, setSuccessText] = useState<string | null>(null);
    const applyBaseline = useCallback((data: AccessListDTO, etag: string) => {
        setBaseline({ items: data.items, etag });
        setText(data.items.join('\n'));
        setConflict(false);
        setErrorState(null);
        setServerFieldErrors({});
        setSuccessText(null);
    }, []);
    useEffect(() => {
        if (!query.data)
            return;
        if (baseline === null) {
            // Initializing the editor draft from the first loaded snapshot.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            applyBaseline(query.data.data, query.data.etag);
        }
    }, [query.data, baseline, applyBaseline]);
    const validation = useMemo(() => validateAccessListText(text), [text]);
    const dirty = useMemo(() => {
        if (!baseline)
            return false;
        return validation.items.join('\n') !== baseline.items.join('\n');
    }, [baseline, validation.items]);
    useDialogDraft(dirty, mutation.isPending);
    const serverEtag = query.data?.etag ?? '';
    const serverConflict = Boolean(baseline && serverEtag && baseline.etag && serverEtag !== baseline.etag);
    const handleReloadLatest = useCallback(async () => {
        if (mutation.isPending)
            return;
        try {
            const result = await query.refetch();
            const latest = result.data ?? query.data;
            if (!latest) {
                message.error(tr("\u65E0\u6CD5\u83B7\u53D6\u6700\u65B0\u540D\u5355\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5"));
                return;
            }
            applyBaseline(latest.data, latest.etag);
            message.success(tr("\u5DF2\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u540D\u5355"));
        }
        catch (error) {
            message.error(describeRoomError(error, tr("\u91CD\u65B0\u52A0\u8F7D\u540D\u5355\u5931\u8D25")).message);
        }
    }, [applyBaseline, mutation.isPending, query]);
    const handleSave = async () => {
        if (!baseline || mutation.isPending)
            return;
        setErrorState(null);
        setServerFieldErrors({});
        setSuccessText(null);
        if (!validation.canSave) {
            message.error(tr("\u8BF7\u5148\u4FEE\u6B63\u540D\u5355\u4E2D\u7684\u6821\u9A8C\u9519\u8BEF"));
            return;
        }
        if (!dirty) {
            message.info(tr("\u540D\u5355\u6CA1\u6709\u53D8\u66F4"));
            return;
        }
        try {
            const result = await mutation.mutateAsync({
                list,
                etag: baseline.etag,
                items: validation.items,
            });
            setBaseline({ items: result.data.items, etag: result.etag });
            setText(result.data.items.join('\n'));
            setConflict(false);
            setSuccessText(trTpl("\u5DF2\u4FDD\u5B58 {0} \u6761{1}\u540D\u5355", result.data.items.length, ACCESS_LIST_LABELS[list]));
            message.success(tr("\u540D\u5355\u5DF2\u4FDD\u5B58"));
        }
        catch (error) {
            if (isVersionConflict(error)) {
                setConflict(true);
                setErrorState({
                    message: describeRoomError(error, tr("\u540D\u5355\u5DF2\u88AB\u4FEE\u6539\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5")).message,
                    requestId: error instanceof ApiError ? error.requestId : undefined,
                    conflict: true,
                });
                return;
            }
            if (error instanceof ApiError && error.status === 422) {
                setServerFieldErrors(extractFieldErrors(error));
                setErrorState({
                    message: error.message || tr("\u540D\u5355\u6761\u76EE\u6821\u9A8C\u5931\u8D25"),
                    requestId: error.requestId,
                });
                return;
            }
            const info = describeRoomError(error, tr("\u4FDD\u5B58\u540D\u5355\u5931\u8D25"));
            setErrorState({ message: info.message, requestId: info.requestId });
            message.error(info.message);
        }
    };
    const handleResetDraft = () => {
        if (!baseline)
            return;
        setText(baseline.items.join('\n'));
        setErrorState(null);
        setServerFieldErrors({});
    };
    if (query.isLoading && !query.data && baseline === null) {
        return <StateView status="loading" rows={6} title={trTpl("\u6B63\u5728\u52A0\u8F7D{0}\u540D\u5355", ACCESS_LIST_LABELS[list])}/>;
    }
    if (!query.data && query.error && baseline === null) {
        const info = describeRoomError(query.error, tr("\u52A0\u8F7D\u540D\u5355\u5931\u8D25"));
        return (<StateView status="error" title={trTpl("\u52A0\u8F7D{0}\u540D\u5355\u5931\u8D25", ACCESS_LIST_LABELS[list])} description={info.message} requestId={info.requestId} onRetry={() => void query.refetch()} retryText={tr("\u91CD\u8BD5")}/>);
    }
    if (!baseline) {
        return <StateView status="loading" rows={6} title={trTpl("\u6B63\u5728\u51C6\u5907{0}\u540D\u5355", ACCESS_LIST_LABELS[list])}/>;
    }
    const serverErrorList = Object.entries(serverFieldErrors);
    const showConflictBanner = conflict || serverConflict;
    return (<div className={styles.stack}>
            {showConflictBanner ? (<Alert type="warning" showIcon title={trTpl("{0}\u540D\u5355\u5DF2\u5728\u670D\u52A1\u5668\u4E0A\u66F4\u65B0", ACCESS_LIST_LABELS[list])} description={tr("\u5F53\u524D\u6587\u672C\u6846\u4FDD\u7559\u4E86\u4F60\u672A\u4FDD\u5B58\u7684\u5185\u5BB9\u3002\u8BF7\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u540D\u5355\u540E\u518D\u5408\u5E76\u4FEE\u6539\uFF0C\u76F4\u63A5\u4FDD\u5B58\u4F1A\u89E6\u53D1\u7248\u672C\u51B2\u7A81\u3002")} action={<Button size="small" loading={query.isFetching} onClick={() => void handleReloadLatest()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u540D\u5355")}</Button>}/>) : null}

            {errorState ? (<Alert type="error" showIcon closable onClose={() => setErrorState(null)} title={errorState.conflict ? tr("\u7248\u672C\u51B2\u7A81\uFF0C\u8349\u7A3F\u5DF2\u4FDD\u7559") : errorState.message} description={<Space orientation="vertical" size={4}>
                            {errorState.conflict ? (<span>{errorState.message}{tr("\u3002\u4F60\u7684\u8F93\u5165\u4ECD\u4FDD\u7559\u5728\u6587\u672C\u6846\u4E2D\u3002")}</span>) : null}
                            {serverErrorList.length > 0 ? (<ul className={styles.plainList}>
                                    {serverErrorList.map(([key, msg]) => (<li key={key}>
                                            {key}：{msg}
                                        </li>))}
                                </ul>) : null}
                            {errorState.requestId ? (<Typography.Text type="secondary">
                                    Request ID:{' '}
                                    <Typography.Text code copyable={{ text: errorState.requestId }}>
                                        {errorState.requestId}
                                    </Typography.Text>
                                </Typography.Text>) : null}
                        </Space>} action={errorState.conflict ? (<Button size="small" loading={query.isFetching} onClick={() => void handleReloadLatest()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u540D\u5355")}</Button>) : undefined}/>) : null}

            {successText ? (<Alert type="success" showIcon closable onClose={() => setSuccessText(null)} title={successText}/>) : null}

            <Card size="small" title={trTpl("{0}\u540D\u5355", ACCESS_LIST_LABELS[list])} extra={<Space wrap>
                        <Typography.Text type="secondary">
                            {query.data?.data.updatedAt
                ? trTpl("\u66F4\u65B0\u4E8E {0}", new Date(query.data.data.updatedAt).toLocaleString()) : tr("\u5C1A\u672A\u8BB0\u5F55\u66F4\u65B0\u65F6\u95F4")}
                        </Typography.Text>
                    </Space>}>
                <Space orientation="vertical" size={12} className={styles.fullWidth}>
                    <Typography.Text type="secondary">{tr("\u6BCF\u884C\u586B\u5199\u4E00\u4E2A\u6761\u76EE\uFF08\u4F8B\u5982 Klei ID\uFF1AKU_xxxxxxxx\uFF09\u3002\u7A7A\u884C\u4F1A\u88AB\u5FFD\u7565\uFF0C\u91CD\u590D\u6761\u76EE\u4F1A\u81EA\u52A8\u53BB\u91CD\uFF0C\u5355\u6761\u6700\u957F 64 \u4E2A\u5B57\u7B26\u3002")}</Typography.Text>
                    <Input.TextArea value={text} onChange={(event) => setText(event.target.value)} rows={12} spellCheck={false} placeholder={trTpl("\u6BCF\u884C\u4E00\u4E2A{0}\u6761\u76EE", ACCESS_LIST_LABELS[list])} className={styles.monoInput} aria-label={trTpl("{0}\u540D\u5355\u6761\u76EE", ACCESS_LIST_LABELS[list])}/>

                    <Space wrap>
                        <Tag color={validation.errors.length > 0 ? 'red' : 'blue'}>{tr("\u6709\u6548\u6761\u76EE\uFF1A")}{validation.items.length}
                        </Tag>
                        {validation.emptyLines > 0 ? (<Tag>{tr("\u5DF2\u5FFD\u7565\u7A7A\u884C\uFF1A")}{validation.emptyLines}</Tag>) : null}
                        {validation.duplicates.length > 0 ? (<Tag color="orange">{tr("\u91CD\u590D\u6761\u76EE\uFF1A")}{validation.duplicates.length}</Tag>) : null}
                    </Space>

                    {validation.errors.length > 0 ? (<Alert type="error" showIcon title={tr("\u540D\u5355\u6821\u9A8C\u672A\u901A\u8FC7")} description={<ul className={styles.plainList}>
                                    {validation.errors.map((issue) => (<li key={`${issue.line}-${issue.value}`}>{tr("\u7B2C")}{issue.line}{tr("\u884C\uFF1A")}{issue.message}（
                                            <span className={styles.monoText}>{issue.value}</span>）
                                        </li>))}
                                </ul>}/>) : null}

                    {validation.duplicates.length > 0 ? (<Alert type="warning" showIcon title={tr("\u5B58\u5728\u91CD\u590D\u6761\u76EE")} description={<ul className={styles.plainList}>
                                    {validation.duplicates.map((issue) => (<li key={`${issue.line}-${issue.value}`}>{tr("\u7B2C")}{issue.line}{tr("\u884C\u300C")}{issue.value}{tr("\u300D\u5C06\u88AB\u53BB\u91CD")}</li>))}
                                </ul>}/>) : null}

                    <Space wrap>
                        <Button type="primary" icon={<SaveOutlined />} loading={mutation.isPending} disabled={!validation.canSave || !dirty} onClick={() => void handleSave()}>{tr("\u4FDD\u5B58\u540D\u5355")}</Button>
                        <Button icon={<UndoOutlined />} disabled={!dirty || mutation.isPending} onClick={handleResetDraft}>{tr("\u91CD\u7F6E\u8349\u7A3F")}</Button>
                        <Button icon={<ReloadOutlined />} loading={query.isFetching} disabled={mutation.isPending} onClick={() => void handleReloadLatest()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u6700\u65B0\u540D\u5355")}</Button>
                        {dirty ? <Tag color="orange">{tr("\u6709\u672A\u4FDD\u5B58\u4FEE\u6539")}</Tag> : <Tag>{tr("\u65E0\u672A\u4FDD\u5B58\u4FEE\u6539")}</Tag>}
                    </Space>
                </Space>
            </Card>
        </div>);
}
function parseAccessList(value: string | null): AccessListName {
    if (value === 'whitelist' || value === 'blacklist' || value === 'admins')
        return value;
    return 'admins';
}
export default function AccessTab() {
    const [searchParams] = useSearchParams();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const list = parseAccessList(searchParams.get('tab'));
    const setList = (next: AccessListName) => {
        const params = new URLSearchParams(searchParams);
        params.set('tab', next);
        navigate({ pathname: pathname === '/room' ? '/room/access' : pathname, search: params.toString() }, { replace: true });
    };
    return (<Tabs activeKey={list} onChange={(key) => setList(key as AccessListName)} items={ACCESS_LIST_NAMES.map((name) => ({
            key: name,
            label: ACCESS_LIST_LABELS[name],
            children: <AccessListEditor key={name} list={name}/>,
        }))}/>);
}
