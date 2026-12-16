import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Select, Space, Tabs, Tag, Typography } from 'antd';
import { ReloadOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { message } from '../../lib/feedback';
import { changedConfigFields, configFieldLabel, diffConfigFields, hasConfigChanges, hasEtagChanged, normalizeEtag, worldStatusTone, worldTypeOf, type ConfigDraft, type WorldType, } from '../../entities/world/helpers';
import { fetchWorldConfig, fetchWorlds, saveWorldConfig, worldKeys, } from '../../entities/world/queries';
import type { World, WorldConfig as WorldConfigDTO, } from '../../entities/world/schemas';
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
interface ConflictState {
    etag: string;
    config: WorldConfigDTO;
}
interface EditorState {
    uuid: string;
    base: WorldConfigDTO | null;
    draft: ConfigDraft;
    appliedEtag: string;
    conflict: ConflictState | null;
}
const EMPTY_STATE: EditorState = {
    uuid: '',
    base: null,
    draft: { serverIni: '', levelDataOverride: '', modOverrides: '' },
    appliedEtag: '',
    conflict: null,
};
function WorldOptionLabel({ world }: {
    world: World;
}) {
    const typeLabel = WORLD_TYPE_LABELS[worldTypeOf(world)];
    return (<Space size={6}>
            <span>{world.name || world.uuid}</span>
            <Tag color={world.isMaster ? 'blue' : 'default'}>{typeLabel}</Tag>
            <Tag color={world.running ? 'green' : 'default'}>
                {world.running ? tr("\u8FD0\u884C\u4E2D") : tr("\u5DF2\u505C\u6B62")}
            </Tag>
        </Space>);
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
    const queryClient = useQueryClient();
    const [searchParams] = useSearchParams();
    const [selectedUuid, setSelectedUuid] = useState(() => searchParams.get('world')?.trim() || '');
    const [activeTab, setActiveTab] = useState<TabKey>('modOverrides');
    const [state, setState] = useState<EditorState>(EMPTY_STATE);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<unknown>(null);
    const [lastDiff, setLastDiff] = useState<string[]>([]);
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 30000,
        retry: false,
    });
    const worlds = worldsQuery.data ?? [];
    const selectedWorld = worlds.find((item) => item.uuid === selectedUuid) ?? worlds[0] ?? null;
    const uuid = selectedWorld?.uuid ?? '';
    const configQuery = useQuery({
        queryKey: worldKeys.config(uuid),
        queryFn: () => fetchWorldConfig(uuid),
        enabled: Boolean(uuid),
        staleTime: 0,
        refetchOnWindowFocus: false,
    });
    useEffect(() => {
        const data = configQuery.data;
        if (!data || !uuid)
            return;
        // Sync the editor baseline/conflict state with the selected world's config.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState((prev) => {
            if (prev.uuid !== uuid || !prev.base) {
                return {
                    uuid,
                    base: data,
                    draft: draftFromConfig(data),
                    appliedEtag: normalizeEtag(data.etag),
                    conflict: null,
                };
            }
            if (!hasEtagChanged(prev.appliedEtag, data.etag)) {
                return prev;
            }
            if (hasConfigChanges(prev.base, prev.draft)) {
                return {
                    ...prev,
                    conflict: { etag: data.etag, config: data },
                };
            }
            return {
                uuid,
                base: data,
                draft: draftFromConfig(data),
                appliedEtag: normalizeEtag(data.etag),
                conflict: null,
            };
        });
    }, [configQuery.data, uuid]);
    const activeState = state.uuid === uuid ? state : EMPTY_STATE;
    const base = activeState.base;
    const baseDraft = base ? draftFromConfig(base) : null;
    const dirtyFields = base && baseDraft ? changedConfigFields(baseDraft, activeState.draft) : [];
    const dirty = dirtyFields.length > 0;
    const validationFieldName = validationField(saveError);
    const updateDraft = (field: TabKey, value: string) => {
        setState((prev) => {
            if (prev.uuid !== uuid || !prev.base)
                return prev;
            return {
                ...prev,
                draft: { ...prev.draft, [field]: value },
            };
        });
    };
    const resetDraft = () => {
        if (!base)
            return;
        setState((prev) => {
            if (prev.uuid !== uuid || !prev.base)
                return prev;
            return {
                ...prev,
                draft: draftFromConfig(prev.base),
            };
        });
        setSaveError(null);
        setLastDiff([]);
    };
    const applyServerConfig = (configUuid: string, config: WorldConfigDTO) => {
        setState({
            uuid: configUuid,
            base: config,
            draft: draftFromConfig(config),
            appliedEtag: normalizeEtag(config.etag),
            conflict: null,
        });
        setSaveError(null);
    };
    const reloadFromServer = async () => {
        setSaveError(null);
        const result = await configQuery.refetch();
        const latest = result.data ?? activeState.conflict?.config;
        if (latest) {
            applyServerConfig(uuid, latest);
            setLastDiff([]);
            queryClient.setQueryData(worldKeys.config(uuid), latest);
        }
        else {
            message.error(tr("\u91CD\u65B0\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25"));
        }
    };
    const handleWorldChange = (nextUuid: string) => {
        setSelectedUuid(nextUuid);
        setState(EMPTY_STATE);
        setSaveError(null);
        setLastDiff([]);
    };
    const handleSave = async () => {
        if (!base || !baseDraft || saving)
            return;
        const fullDiff = diffConfigFields(baseDraft, activeState.draft);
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
                etag: base.etag,
                payload,
            });
            const nextConfig = result.config;
            applyServerConfig(uuid, nextConfig);
            setLastDiff(result.diff.length > 0 ? result.diff : Object.keys(payload));
            queryClient.setQueryData(worldKeys.config(uuid), nextConfig);
            message.success(tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58"));
            void queryClient.invalidateQueries({ queryKey: worldKeys.detail(uuid) });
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
    const worldOptions = worlds.map((world) => ({
        value: world.uuid,
        label: <WorldOptionLabel world={world}/>,
    }));
    const renderConfigContent = () => {
        if (configQuery.isLoading && !base) {
            return <StateView status="loading" rows={10}/>;
        }
        if (configQuery.isError && !base) {
            return (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25")} description={errorText(configQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25"))} requestId={errorRequestId(configQuery.error)} onRetry={() => void configQuery.refetch()}/>);
        }
        if (!base || !baseDraft) {
            return <StateView status="empty" title={tr("\u6682\u65E0\u914D\u7F6E\u5185\u5BB9")}/>;
        }
        const errorFieldLabel = validationFieldName
            ? configFieldLabel(validationFieldName)
            : null;
        return (<div className={styles.stack}>
                {selectedWorld?.running ? (<Alert type="warning" showIcon title={tr("\u4E16\u754C\u6B63\u5728\u8FD0\u884C")} description={<span>{tr("\u4FDD\u5B58\u914D\u7F6E\u540E\u9700\u8981\u91CD\u542F\u8BE5\u4E16\u754C\u624D\u4F1A\u751F\u6548\u3002")}<Link to={`/worlds/${encodeURIComponent(uuid)}`}>{tr("\u524D\u5F80\u4E16\u754C\u8BE6\u60C5")}</Link>
                            </span>}/>) : null}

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
                            <Button icon={<ReloadOutlined />} loading={configQuery.isFetching} onClick={() => void configQuery.refetch()}>{tr("\u5237\u65B0\u914D\u7F6E")}</Button>
                            <Button icon={<UndoOutlined />} onClick={resetDraft} disabled={!dirty || saving}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                            <Button icon={<SaveOutlined />} type="primary" onClick={() => void handleSave()} loading={saving} disabled={!dirty}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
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
                                            <LazyCodeEditor value={activeState.draft.modOverrides} language="lua" height={480} onChange={(value) => updateDraft('modOverrides', value)} ariaLabel={tr("modoverrides.lua \u914D\u7F6E")}/>
                                        </Suspense>
                                    </div>),
                },
                {
                    key: 'levelDataOverride',
                    label: (<TabLabel filename="leveldataoverride.lua" dirty={dirtyFields.includes('levelDataOverride')} invalid={validationFieldName === 'levelDataOverride'}/>),
                    children: (<div className={styles.editorPane}>
                                        <Typography.Text type="secondary">{tr("\u4E16\u754C\u751F\u6210\u4E0E\u8D44\u6E90\u8986\u76D6\u914D\u7F6E\uFF08Lua \u683C\u5F0F\uFF09\uFF0C\u4FDD\u5B58\u65F6\u4EC5\u63D0\u4EA4\u5DF2\u53D8\u66F4\u5B57\u6BB5\u3002")}</Typography.Text>
                                        <Suspense fallback={<StateView status="loading" rows={10} compact/>}>
                                            <LazyCodeEditor value={activeState.draft.levelDataOverride} language="lua" height={480} onChange={(value) => updateDraft('levelDataOverride', value)} ariaLabel={tr("leveldataoverride.lua \u914D\u7F6E")}/>
                                        </Suspense>
                                    </div>),
                },
            ]}/>
                </Card>
            </div>);
    };
    return (<div className={styles.page}>
            <PageHeader title={tr("\u8DE8\u4E16\u754C\u6A21\u7EC4/\u4E16\u754C\u914D\u7F6E\u9009\u62E9\u5668")} description={tr("\u6309\u4E16\u754C\u9009\u62E9\u5E76\u7F16\u8F91 modoverrides.lua \u4E0E leveldataoverride.lua\uFF0C\u4FDD\u5B58\u65F6\u5E26\u7248\u672C\u6821\u9A8C\uFF0C\u51B2\u7A81\u65F6\u4FDD\u7559\u8349\u7A3F\u5E76\u63D0\u793A\u91CD\u65B0\u52A0\u8F7D\u3002")} actions={<Space wrap size={8}>
                        <Button icon={<ReloadOutlined />} loading={worldsQuery.isFetching} onClick={() => void worldsQuery.refetch()}>{tr("\u5237\u65B0\u4E16\u754C\u5217\u8868")}</Button>
                        <Link to="/mods">
                            <Button type="primary">{tr("\u6A21\u7EC4\u7BA1\u7406")}</Button>
                        </Link>
                    </Space>}/>

            {worldsQuery.isLoading ? (<StateView status="loading" rows={6}/>) : worldsQuery.isError ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={errorText(worldsQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u5217\u8868\u5931\u8D25"))} requestId={errorRequestId(worldsQuery.error)} onRetry={() => void worldsQuery.refetch()}/>) : worlds.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u4E16\u754C")} description={tr("\u5F53\u524D\u6CA1\u6709\u53EF\u914D\u7F6E\u7684\u4E16\u754C\uFF0C\u8BF7\u5148\u521B\u5EFA\u4E16\u754C\u3002")} action={<Link to="/worlds">
                            <Button type="primary">{tr("\u524D\u5F80\u4E16\u754C\u7BA1\u7406")}</Button>
                        </Link>}/>) : (<>
                    <Card size="small">
                        <div className={styles.selectorBar}>
                            <div className={styles.toolbarGroup}>
                                <Typography.Text strong>{tr("\u9009\u62E9\u4E16\u754C")}</Typography.Text>
                                <Select className={styles.worldSelect} value={uuid || undefined} onChange={handleWorldChange} options={worldOptions} optionLabelProp="label" placeholder={tr("\u8BF7\u9009\u62E9\u4E16\u754C")} aria-label={tr("\u9009\u62E9\u4E16\u754C")}/>
                                {selectedWorld ? (<StatusPill status={worldStatusTone(selectedWorld)}>
                                        {selectedWorld.running ? tr("\u8FD0\u884C\u4E2D") : tr("\u5DF2\u505C\u6B62")}
                                    </StatusPill>) : null}
                            </div>
                            {selectedWorld ? (<Typography.Text type="secondary">{tr("\u5F53\u524D\u4E16\u754C\uFF1A")}{selectedWorld.name || selectedWorld.uuid}
                                    {selectedWorld.isMaster ? tr("\uFF08\u68EE\u6797\uFF09") : ''}
                                </Typography.Text>) : null}
                        </div>
                    </Card>
                    {renderConfigContent()}
                </>)}
        </div>);
}
