import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Tabs, Tag, Typography } from 'antd';
import { ReloadOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import { workspaceLinks } from '../../shared/workspace/links';
import { useModWorkspace, type ModWorkspace } from '../mods/useModWorkspace';
import { modKeys } from '../../entities/mod/queries';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { changedConfigFields, configFieldLabel, diffConfigFields, hasConfigChanges, hasEtagChanged, worldTypeOf, type ConfigDraft, type WorldType, } from '../../entities/world/helpers';
import { fetchWorldConfig, fetchWorlds, saveWorldConfig, worldKeys, } from '../../entities/world/queries';
import type { WorldConfig as WorldConfigDTO } from '../../entities/world/schemas';
import { errorRequestId, errorText, isValidationError, isVersionConflict, validationField, } from '../worlds/errors';
import styles from './ModSelectorPage.module.css';
const LazyCodeEditor = lazy(() => import('../../shared/ui/CodeEditor'));
type TabKey = 'modOverrides' | 'levelDataOverride';
const WORLD_TYPE_LABELS: Record<WorldType, string> = {
    master: tr("\u68EE\u6797"),
    caves: tr("\u6D1E\u7A74"),
    custom: tr("\u81EA\u5B9A\u4E49"),
};
function draftFromConfig(config: WorldConfigDTO): ConfigDraft {
    return {
        serverIni: config.serverIni,
        levelDataOverride: config.levelDataOverride,
        modOverrides: config.modOverrides,
    };
}
interface EditorState {
    base: WorldConfigDTO;
    draft: ConfigDraft;
    conflict: WorldConfigDTO | null;
}
function editorState(config: WorldConfigDTO): EditorState {
    return { base: config, draft: draftFromConfig(config), conflict: null };
}
function TabLabel({ filename, dirty, invalid, }: {
    filename: string;
    dirty: boolean;
    invalid: boolean;
}) {
    const tags: ReactNode[] = [];
    if (dirty) {
        tags.push(<Tag key="dirty" color="orange">{tr("\u5DF2\u4FEE\u6539")}</Tag>);
    }
    if (invalid) {
        tags.push(<Tag key="invalid" color="red">{tr("\u683C\u5F0F\u9519\u8BEF")}</Tag>);
    }
    return (<span className={styles.tabLabel}>
            <span>{filename}</span>
            {tags}
        </span>);
}
export default function ModSelectorPage() {
    const workspace = useModWorkspace();
    return <ModEditor key={workspace.uuid} workspace={workspace}/>;
}
function ModEditor({ workspace }: { workspace: ModWorkspace }) {
    const { currentWorld: selectedWorld, uuid, worlds, listLink } = workspace;
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<TabKey>('modOverrides');
    const [activeState, setState] = useState<EditorState | null>(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<unknown>(null);
    const [lastDiff, setLastDiff] = useState<string[]>([]);
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 30000,
        retry: false,
    });
    const configQuery = useQuery({
        queryKey: worldKeys.config(uuid),
        queryFn: () => fetchWorldConfig(uuid),
        enabled: Boolean(uuid),
        staleTime: 0,
        refetchOnWindowFocus: false,
    });
    useEffect(() => {
        const data = configQuery.data;
        if (!data)
            return;
        // Preserve unsaved edits when another client has changed the same world.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState((prev) => {
            if (!prev)
                return editorState(data);
            if (!hasEtagChanged(prev.base.etag, data.etag))
                return prev.conflict ? { ...prev, conflict: null } : prev;
            if (hasConfigChanges(prev.base, prev.draft))
                return { ...prev, conflict: data };
            return editorState(data);
        });
    }, [configQuery.data]);
    const dirtyFields = activeState ? changedConfigFields(activeState.base, activeState.draft) : [];
    const dirty = dirtyFields.length > 0;
    useDialogDraft(dirty, saving);
    const validationFieldName = validationField(saveError);
    const updateDraft = (field: TabKey, value: string) => {
        setState((prev) => prev && { ...prev, draft: { ...prev.draft, [field]: value } });
    };
    const resetDraft = () => {
        if (activeState)
            setState(editorState(activeState.conflict ?? activeState.base));
        setSaveError(null);
        setLastDiff([]);
    };
    const reloadFromServer = async () => {
        const result = await configQuery.refetch();
        if (result.isError || !result.data) {
            message.error(tr("重新加载世界配置失败"));
            return;
        }
        setState(editorState(result.data));
        setSaveError(null);
        setLastDiff([]);
    };
    const handleSave = async () => {
        if (!activeState || saving || activeState.conflict)
            return;
        const fullDiff = diffConfigFields(activeState.base, activeState.draft);
        const payload: Partial<Pick<WorldConfigDTO, TabKey>> = {};
        if (fullDiff.modOverrides !== undefined)
            payload.modOverrides = fullDiff.modOverrides;
        if (fullDiff.levelDataOverride !== undefined) {
            payload.levelDataOverride = fullDiff.levelDataOverride;
        }
        if (Object.keys(payload).length === 0) {
            message.info(tr("\u6CA1\u6709\u9700\u8981\u4FDD\u5B58\u7684\u66F4\u6539"));
            return;
        }
        setSaving(true);
        setSaveError(null);
        setLastDiff([]);
        try {
            const result = await saveWorldConfig(uuid, {
                etag: activeState.base.etag,
                payload,
            });
            const nextConfig = result.config;
            setState(editorState(nextConfig));
            setLastDiff(result.diff.length > 0 ? result.diff : Object.keys(payload));
            queryClient.setQueryData(worldKeys.config(uuid), nextConfig);
            message.success(tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58"));
            void queryClient.invalidateQueries({ queryKey: worldKeys.detail(uuid) });
            if (payload.modOverrides !== undefined)
                void queryClient.invalidateQueries({ queryKey: modKeys.diagnostics(uuid) });
        }
        catch (error) {
            setSaveError(error);
            if (isVersionConflict(error)) {
                void configQuery.refetch();
            }
            message.error(errorText(error, tr("\u4FDD\u5B58\u914D\u7F6E\u5931\u8D25")));
        }
        finally {
            setSaving(false);
        }
    };
    const renderConfigContent = () => {
        if (configQuery.isLoading && !activeState) {
            return <StateView status="loading" rows={10}/>;
        }
        if (configQuery.isError && !activeState) {
            return (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25")} description={errorText(configQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25"))} requestId={errorRequestId(configQuery.error)} onRetry={() => void configQuery.refetch()}/>);
        }
        if (!activeState) {
            return <StateView status="empty" title={uuid ? tr("暂无配置内容") : tr("请选择世界")}/>;
        }
        const { base } = activeState;
        const errorFieldLabel = validationFieldName
            ? configFieldLabel(validationFieldName)
            : null;
        return (<div className={styles.stack}>
                {selectedWorld?.running ? <Typography.Text type="secondary">{tr("世界正在运行")} · {tr("保存配置后需要重启该世界才会生效。")}</Typography.Text> : null}

                <Card size="small">
                    <div className={styles.toolbar}>
                        <div className={styles.toolbarGroup}>
                            <span>{tr("\u914D\u7F6E\u7248\u672C\uFF1A")}</span>
                            <Typography.Text code copyable={{ text: base.etag }}>
                                {base.etag ? base.etag.slice(0, 16) : tr("\u65E0")}
                            </Typography.Text>
                            {dirty ? (<Tag color="orange">{tr("\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539")}</Tag>) : (<Tag color="success">{tr("\u5DF2\u540C\u6B65")}</Tag>)}
                            {dirtyFields.length > 0 ? (<Typography.Text type="secondary">{tr("\u5DF2\u4FEE\u6539\uFF1A")}{dirtyFields.map(configFieldLabel).join('、')}
                                </Typography.Text>) : null}
                        </div>
                        <Space wrap>
                            <Button icon={<ReloadOutlined />} disabled={saving} loading={configQuery.isFetching} onClick={() => void configQuery.refetch()}>{tr("\u5237\u65B0\u914D\u7F6E")}</Button>
                            <Button icon={<UndoOutlined />} onClick={resetDraft} disabled={!dirty || saving}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                            <Button icon={<SaveOutlined />} type="primary" onClick={() => void handleSave()} loading={saving} disabled={!dirty || Boolean(activeState.conflict) || configQuery.isFetching}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
                        </Space>
                    </div>
                </Card>

                {activeState.conflict ? (<Alert type="warning" showIcon title={tr("\u670D\u52A1\u5668\u914D\u7F6E\u5DF2\u66F4\u65B0")} description={<Space orientation="vertical" size={8}>
                                <span>{tr("\u4F60\u6B63\u5728\u7F16\u8F91\u8349\u7A3F\u671F\u95F4\uFF0C\u670D\u52A1\u5668\u4E0A\u7684\u914D\u7F6E\u5DF2\u88AB\u4FEE\u6539\uFF08\u65B0\u7248\u672C")}{' '}
                                    {activeState.conflict.etag.slice(0, 12) || tr("\u672A\u77E5")}{tr("\uFF09\u3002\u5F53\u524D\u8349\u7A3F\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u670D\u52A1\u5668\u914D\u7F6E\u540E\u518D\u5408\u5E76\u4FEE\u6539\u3002")}</span>
                                <Button size="small" type="primary" onClick={() => void reloadFromServer()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u670D\u52A1\u5668\u914D\u7F6E")}</Button>
                            </Space>}/>) : null}

                {saveError ? (<Alert type="error" showIcon closable onClose={() => setSaveError(null)} title={isVersionConflict(saveError)
                    ? tr("\u4FDD\u5B58\u5931\u8D25\uFF1A\u914D\u7F6E\u7248\u672C\u51B2\u7A81 (ERR_VERSION_CONFLICT)") : isValidationError(saveError)
                    ? trTpl("\u4FDD\u5B58\u5931\u8D25\uFF1A{0} \u683C\u5F0F\u9519\u8BEF", errorFieldLabel ?? tr("\u914D\u7F6E")) : tr("\u4FDD\u5B58\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                                <span>{errorText(saveError, tr("\u4FDD\u5B58\u914D\u7F6E\u5931\u8D25"))}</span>
                                {isVersionConflict(saveError) ? (<span>{tr("\u8349\u7A3F\u5DF2\u4FDD\u7559\u3002\u8BF7\u70B9\u51FB\u5237\u65B0\u83B7\u53D6\u6700\u65B0\u914D\u7F6E\uFF0C\u518D\u91CD\u65B0\u5E94\u7528\u4F60\u7684\u4FEE\u6539\u3002")}</span>) : null}
                                {isValidationError(saveError) && errorFieldLabel ? (<span>{tr("\u8BF7\u68C0\u67E5")}{errorFieldLabel}{tr("\u7684 Lua \u8BED\u6CD5\u540E\u91CD\u8BD5\u3002")}</span>) : null}
                                {errorRequestId(saveError) ? (<Typography.Text type="secondary">
                                        Request ID:{' '}
                                        <Typography.Text code>
                                            {errorRequestId(saveError)}
                                        </Typography.Text>
                                    </Typography.Text>) : null}
                            </Space>} action={isVersionConflict(saveError) ? (<Button size="small" onClick={() => void reloadFromServer()}>{tr("\u5237\u65B0\u914D\u7F6E")}</Button>) : undefined}/>) : null}

                {lastDiff.length > 0 ? (<Alert type="success" showIcon title={selectedWorld?.running
                    ? tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58\uFF0C\u91CD\u542F\u4E16\u754C\u540E\u751F\u6548") : tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58")} description={<div className={styles.diffList}>
                                <span>{tr("\u5DF2\u66F4\u65B0\u6587\u4EF6\uFF1A")}</span>
                                {lastDiff.map((field) => (<Tag key={field} color="green">
                                        {configFieldLabel(field)}
                                    </Tag>))}
                            </div>}/>) : null}

                <Card size="small">
                    <Tabs activeKey={activeTab} onChange={(key) => setActiveTab(key as TabKey)} items={[
                {
                    key: 'modOverrides',
                    label: (<TabLabel filename="modoverrides.lua" dirty={dirtyFields.includes('modOverrides')} invalid={validationFieldName === 'modOverrides'}/>),
                    children: (<div className={styles.editorPane}>
                                        <Typography.Text type="secondary">{tr("\u4E16\u754C\u6A21\u7EC4\u8986\u76D6\u914D\u7F6E\uFF08Lua \u683C\u5F0F\uFF09\uFF0C\u4FDD\u5B58\u65F6\u4EC5\u63D0\u4EA4\u5DF2\u53D8\u66F4\u5B57\u6BB5\u3002")}</Typography.Text>
                                        <Suspense fallback={<StateView status="loading" rows={10} compact/>}>
                                            <LazyCodeEditor value={activeState.draft.modOverrides} readOnly={saving} language="lua" height="clamp(240px, 40vh, 480px)" onChange={(value) => updateDraft('modOverrides', value)} ariaLabel={tr("modoverrides.lua \u914D\u7F6E")}/>
                                        </Suspense>
                                    </div>),
                },
                {
                    key: 'levelDataOverride',
                    label: (<TabLabel filename="leveldataoverride.lua" dirty={dirtyFields.includes('levelDataOverride')} invalid={validationFieldName === 'levelDataOverride'}/>),
                    children: (<div className={styles.editorPane}>
                                        <Typography.Text type="secondary">{tr("\u4E16\u754C\u751F\u6210\u4E0E\u8D44\u6E90\u8986\u76D6\u914D\u7F6E\uFF08Lua \u683C\u5F0F\uFF09\uFF0C\u4FDD\u5B58\u65F6\u4EC5\u63D0\u4EA4\u5DF2\u53D8\u66F4\u5B57\u6BB5\u3002")}</Typography.Text>
                                        <Suspense fallback={<StateView status="loading" rows={10} compact/>}>
                                            <LazyCodeEditor value={activeState.draft.levelDataOverride} readOnly={saving} language="lua" height="clamp(240px, 40vh, 480px)" onChange={(value) => updateDraft('levelDataOverride', value)} ariaLabel={tr("leveldataoverride.lua \u914D\u7F6E")}/>
                                        </Suspense>
                                    </div>),
                },
            ]}/>
                </Card>
            </div>);
    };
    return (<div className={styles.page}>
            <div className={styles.selectorBar}>
                <div className={styles.toolbarGroup}>
                    {selectedWorld && <>
                        <Tag color={selectedWorld.isMaster ? 'blue' : 'default'}>{WORLD_TYPE_LABELS[worldTypeOf(selectedWorld)]}</Tag>
                        <Tag color={selectedWorld.running ? 'green' : 'default'}>{selectedWorld.running ? tr('运行中') : tr('已停止')}</Tag>
                    </>}
                    <Button icon={<ReloadOutlined />} loading={worldsQuery.isFetching} onClick={() => void worldsQuery.refetch()}>{tr("刷新世界列表")}</Button>
                </div>
                <Space wrap>
                    {uuid && <Button disabled={dirty || saving} onClick={() => navigate(workspaceLinks.world(uuid))}>{tr("世界详情")}</Button>}
                    <Button disabled={dirty || saving} onClick={() => navigate(listLink('subscribed'))}>{tr("模组库")}</Button>
                    {uuid && <Button disabled={dirty || saving} onClick={() => navigate(listLink('diagnostics'))}>{tr("配置诊断")}</Button>}
                </Space>
            </div>
            {worldsQuery.isLoading ? <StateView status="loading" rows={6}/> : worldsQuery.isError && !worlds.length ? (
                <StateView status="error" title={tr("加载世界列表失败")} description={errorText(worldsQuery.error, tr("加载世界列表失败"))} requestId={errorRequestId(worldsQuery.error)} onRetry={() => void worldsQuery.refetch()}/>
            ) : !worlds.length ? (
                <StateView status="empty" title={tr("暂无世界")} description={tr("当前没有可配置的世界，请先创建世界。")}
                    action={<Link to={workspaceLinks.worlds()}><Button type="primary">{tr("前往世界管理")}</Button></Link>}/>
            ) : renderConfigContent()}
        </div>);
}
