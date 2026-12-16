import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Descriptions, Drawer, Input, Modal, Select, Space, Tabs, Tag, Typography, type TableColumnsType, } from 'antd';
import { CloudDownloadOutlined, DeleteOutlined, PlusOutlined, ReloadOutlined, SearchOutlined, ToolOutlined, } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import DataTable from '../../shared/ui/DataTable';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { ApiError } from '../../shared/api/http';
import { message } from '../../lib/feedback';
import { formatModTime, modStatusMeta, normalizeCatalogModId, type CatalogEntry, type DiagnosticIssue, type ModInfo, type ModSearchItem, type ModUpdateCandidate, type UgcModItem, } from '../../entities/mod/helpers';
import { addModInfoFile, deleteAllWorkshopMods, deleteUgcMod, fetchModCatalog, fetchModDiagnostics, fetchModUpdates, fetchSubscribedMods, fetchUgcMods, installCatalogMod, installWorkshopMod, modKeys, removeMod, repairModDownload, searchWorkshopMods, updateAllModInfos, updateMod, } from '../../entities/mod/queries';
import styles from './mods.module.css';
type ModsTab = 'subscribed' | 'catalog' | 'search' | 'updates' | 'diagnostics' | 'ugc';
interface ConfirmTarget {
    kind: 'remove' | 'repair';
    mod?: ModInfo;
}
function errorText(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        const base = error.message || fallback;
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${base} (${error.errorCode})`;
        }
        return base;
    }
    if (error instanceof Error && error.message)
        return error.message;
    return fallback;
}
function errorRequestId(error: unknown): string | undefined {
    return error instanceof ApiError ? error.requestId : undefined;
}
export default function ModsPage() {
    const queryClient = useQueryClient();
    const [searchParams] = useSearchParams();
    const levelContext = searchParams.get('level')?.trim() || '';
    const [activeTab, setActiveTab] = useState<ModsTab>('subscribed');
    // Subscribed mods state
    const [filter, setFilter] = useState('');
    const [filterDraft, setFilterDraft] = useState('');
    const [updatableOnly, setUpdatableOnly] = useState(false);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [busyModId, setBusyModId] = useState<string | null>(null);
    const [updatingAll, setUpdatingAll] = useState(false);
    const [detailMod, setDetailMod] = useState<ModInfo | null>(null);
    const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
    // Manual modinfo modal
    const [manualOpen, setManualOpen] = useState(false);
    const [manualWorkshopId, setManualWorkshopId] = useState('');
    const [manualLua, setManualLua] = useState('');
    const [manualSubmitting, setManualSubmitting] = useState(false);
    // Catalog state
    const [catalogSearch, setCatalogSearch] = useState('');
    const [catalogFilter, setCatalogFilter] = useState<'all' | 'installed' | 'not-installed' | 'updatable'>('all');
    const [installingModId, setInstallingModId] = useState<string | null>(null);
    // Workshop search state
    const [searchDraft, setSearchDraft] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [searchPage, setSearchPage] = useState(1);
    const [searchPageSize, setSearchPageSize] = useState(12);
    // Diagnostics state
    const [levelDraft, setLevelDraft] = useState(levelContext || 'Master');
    const [levelName, setLevelName] = useState(levelContext || 'Master');
    // UGC cache state
    const [ugcLevelDraft, setUgcLevelDraft] = useState(levelContext || 'Master');
    const [ugcLevel, setUgcLevel] = useState(levelContext || 'Master');
    const [ugcDeleteTarget, setUgcDeleteTarget] = useState<UgcModItem | null>(null);
    const [ugcDeleteAllOpen, setUgcDeleteAllOpen] = useState(false);
    const invalidateMods = () => {
        void queryClient.invalidateQueries({ queryKey: modKeys.all });
    };
    const subscribedQuery = useQuery({
        queryKey: modKeys.list({ page, pageSize, filter, updatable: updatableOnly }),
        queryFn: ({ signal }) => fetchSubscribedMods({ page, pageSize, filter, updatable: updatableOnly }, signal),
        enabled: activeTab === 'subscribed',
    });
    const catalogQuery = useQuery({
        queryKey: modKeys.catalog({
            q: catalogSearch,
            installed: catalogFilter === 'installed' ? true : catalogFilter === 'not-installed' ? false : undefined,
            updateAvailable: catalogFilter === 'updatable' ? true : undefined,
        }),
        queryFn: ({ signal }) => fetchModCatalog({
            q: catalogSearch,
            installed: catalogFilter === 'installed' ? true : catalogFilter === 'not-installed' ? false : undefined,
            updateAvailable: catalogFilter === 'updatable' ? true : undefined,
        }, signal),
        enabled: activeTab === 'catalog',
    });
    const searchResultsQuery = useQuery({
        queryKey: modKeys.search(searchQuery, searchPage, searchPageSize),
        queryFn: ({ signal }) => searchWorkshopMods({ q: searchQuery, page: searchPage, pageSize: searchPageSize }, signal),
        enabled: activeTab === 'search' && searchQuery.trim().length > 0,
        staleTime: 60000,
    });
    const updatesQuery = useQuery({
        queryKey: modKeys.updates(),
        queryFn: ({ signal }) => fetchModUpdates(signal),
        enabled: activeTab === 'updates',
        staleTime: 0,
    });
    const diagnosticsQuery = useQuery({
        queryKey: modKeys.diagnostics(levelName),
        queryFn: ({ signal }) => fetchModDiagnostics(levelName, signal),
        enabled: activeTab === 'diagnostics' && levelName.trim().length > 0,
    });
    const ugcQuery = useQuery({
        queryKey: modKeys.ugc(ugcLevel),
        queryFn: ({ signal }) => fetchUgcMods(ugcLevel, signal),
        enabled: activeTab === 'ugc' && ugcLevel.trim().length > 0,
        staleTime: 0,
        retry: false,
    });
    const ugcItems = ugcQuery.data ?? [];
    const runModUpdate = async (mod: ModInfo) => {
        setBusyModId(mod.modId);
        try {
            const updated = await updateMod(mod.modId);
            message.success(trTpl("\u5DF2\u66F4\u65B0\u6A21\u7EC4 {0}", updated.name || updated.modId));
            setDetailMod((current) => (current && current.modId === updated.modId ? updated : current));
            invalidateMods();
        }
        catch (error) {
            message.error(errorText(error, tr("\u66F4\u65B0\u6A21\u7EC4\u5931\u8D25")));
        }
        finally {
            setBusyModId(null);
        }
    };
    const runInstallCatalog = async (entry: CatalogEntry) => {
        setInstallingModId(entry.modId);
        try {
            const result = await installCatalogMod(entry.modId);
            message.success(trTpl("\u5DF2\u5B89\u88C5\u6A21\u7EC4 {0}", result.name || result.modId));
            invalidateMods();
        }
        catch (error) {
            message.error(errorText(error, tr("\u5B89\u88C5\u6A21\u7EC4\u5931\u8D25")));
        }
        finally {
            setInstallingModId(null);
        }
    };
    const runInstallWorkshop = async (modId: string) => {
        setInstallingModId(modId);
        try {
            const info = await installWorkshopMod(modId);
            message.success(trTpl("\u5DF2\u5B89\u88C5\u6A21\u7EC4 {0}", info.name || info.modId));
            setDetailMod(info);
            invalidateMods();
        }
        catch (error) {
            message.error(errorText(error, tr("\u5B89\u88C5\u6A21\u7EC4\u5931\u8D25")));
        }
        finally {
            setInstallingModId(null);
        }
    };
    const handleUpdateAll = async () => {
        setUpdatingAll(true);
        try {
            await updateAllModInfos();
            message.success(tr("\u5DF2\u5237\u65B0\u5168\u90E8\u6A21\u7EC4\u5143\u6570\u636E"));
            invalidateMods();
        }
        catch (error) {
            message.error(errorText(error, tr("\u5237\u65B0\u6A21\u7EC4\u5143\u6570\u636E\u5931\u8D25")));
        }
        finally {
            setUpdatingAll(false);
        }
    };
    const handleConfirm = async () => {
        if (!confirmTarget)
            return;
        if (confirmTarget.kind === 'remove' && confirmTarget.mod) {
            const target = confirmTarget.mod;
            try {
                await removeMod(target.modId);
            }
            catch (error) {
                message.error(errorText(error, tr("\u79FB\u9664\u6A21\u7EC4\u5931\u8D25")));
                throw error;
            }
            message.success(trTpl("\u5DF2\u79FB\u9664\u6A21\u7EC4 {0}", target.name || target.modId));
            setDetailMod(null);
            invalidateMods();
            return;
        }
        if (confirmTarget.kind === 'repair') {
            try {
                await repairModDownload();
            }
            catch (error) {
                message.error(errorText(error, tr("\u4FEE\u590D\u6A21\u7EC4\u4E0B\u8F7D\u5E93\u5931\u8D25")));
                throw error;
            }
            message.success(tr("\u5DF2\u63D0\u4EA4\u6A21\u7EC4\u4E0B\u8F7D\u5E93\u4FEE\u590D"));
            invalidateMods();
        }
    };
    const handleManualSubmit = async () => {
        const workshopId = manualWorkshopId.trim();
        if (!workshopId) {
            message.warning(tr("\u8BF7\u586B\u5199\u521B\u610F\u5DE5\u574A ID"));
            return;
        }
        if (!manualLua.trim()) {
            message.warning(tr("\u8BF7\u7C98\u8D34 modinfo.lua \u5185\u5BB9"));
            return;
        }
        setManualSubmitting(true);
        try {
            await addModInfoFile(workshopId, manualLua);
            message.success(trTpl("\u5DF2\u6DFB\u52A0\u6A21\u7EC4 {0}", workshopId));
            setManualOpen(false);
            setManualWorkshopId('');
            setManualLua('');
            invalidateMods();
        }
        catch (error) {
            message.error(errorText(error, tr("\u624B\u52A8\u6DFB\u52A0\u6A21\u7EC4\u5931\u8D25")));
        }
        finally {
            setManualSubmitting(false);
        }
    };
    const handleDeleteUgc = async () => {
        if (!ugcDeleteTarget)
            return;
        try {
            await deleteUgcMod(ugcLevel, ugcDeleteTarget.workshopId);
        }
        catch (error) {
            message.error(errorText(error, tr("删除 UGC 模组失败")));
            throw error;
        }
        message.success(trTpl("已删除 UGC 模组 {0}", ugcDeleteTarget.name || ugcDeleteTarget.workshopId));
        setUgcDeleteTarget(null);
        invalidateMods();
        void ugcQuery.refetch();
    };
    const handleDeleteAllWorkshop = async () => {
        try {
            await deleteAllWorkshopMods();
        }
        catch (error) {
            message.error(errorText(error, tr("删除全部 Workshop 模组失败")));
            throw error;
        }
        message.success(tr("已删除全部 Workshop 模组"));
        invalidateMods();
        void ugcQuery.refetch();
    };
    const handleSearchSubmit = (value: string) => {
        const trimmed = value.trim();
        setSearchQuery(trimmed);
        setSearchPage(1);
    };
    const subscribedColumns: TableColumnsType<ModInfo> = [
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'name',
            key: 'name',
            width: 300,
            render: (_, mod) => (<div className={styles.nameCell}>
                    <Space size={8} align="start">
                        {mod.img ? (<img src={mod.img} alt="" className={styles.modThumb} loading="lazy"/>) : null}
                        <div className={styles.nameText}>
                            <Typography.Text strong>{mod.name || mod.modId}</Typography.Text>
                            <Typography.Text type="secondary" className={styles.mono}>
                                {mod.modId}
                            </Typography.Text>
                        </div>
                    </Space>
                </div>),
        },
        {
            title: tr("\u4F5C\u8005"),
            dataIndex: 'auth',
            key: 'auth',
            width: 140,
            ellipsis: true,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u7248\u672C"),
            dataIndex: 'version',
            key: 'version',
            width: 100,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u66F4\u65B0\u65F6\u95F4"),
            dataIndex: 'lastTime',
            key: 'lastTime',
            width: 170,
            render: (value: number) => formatModTime(value),
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'status',
            width: 130,
            render: (_, mod) => {
                const meta = modStatusMeta(mod);
                return <StatusPill status={meta.tone}>{meta.label}</StatusPill>;
            },
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 220,
            render: (_, mod) => (<Space size={4} wrap>
                    <Button size="small" type="link" onClick={() => setDetailMod(mod)}>{tr("\u8BE6\u60C5")}</Button>
                    <Button size="small" type="link" loading={busyModId === mod.modId} onClick={() => void runModUpdate(mod)}>{tr("\u66F4\u65B0/\u4E0B\u8F7D")}</Button>
                    <Button size="small" type="link" danger onClick={() => setConfirmTarget({ kind: 'remove', mod })}>{tr("\u79FB\u9664")}</Button>
                </Space>),
        },
    ];
    const catalogColumns: TableColumnsType<CatalogEntry> = [
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'name',
            key: 'name',
            width: 280,
            render: (_, entry) => (<div className={styles.nameCell}>
                    <Typography.Text strong>{entry.name || entry.modId}</Typography.Text>
                    <Typography.Text type="secondary" className={styles.mono}>
                        {normalizeCatalogModId(entry.modId)}
                    </Typography.Text>
                </div>),
        },
        {
            title: tr("\u5206\u7C7B"),
            dataIndex: 'category',
            key: 'category',
            width: 110,
            render: (value: string) => (value ? <Tag>{value}</Tag> : '—'),
        },
        {
            title: tr("\u8BF4\u660E"),
            dataIndex: 'description',
            key: 'description',
            ellipsis: true,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u6807\u7B7E"),
            dataIndex: 'tags',
            key: 'tags',
            width: 180,
            render: (tags: string[]) => (tags.length > 0 ? (<Space size={4} wrap>
                        {tags.map((tag) => (<Tag key={tag} color="blue">
                                {tag}
                            </Tag>))}
                    </Space>) : '—'),
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'status',
            width: 150,
            render: (_, entry) => (<Space size={4} wrap>
                    {entry.installed ? <Tag color="success">{tr("\u5DF2\u5B89\u88C5")}</Tag> : <Tag>{tr("\u672A\u5B89\u88C5")}</Tag>}
                    {entry.updateAvailable ? <Tag color="warning">{tr("\u53EF\u66F4\u65B0")}</Tag> : null}
                </Space>),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 150,
            render: (_, entry) => (<Space size={4}>
                    {entry.installed ? (<Link to={`/mods/add/${encodeURIComponent(normalizeCatalogModId(entry.modId))}`}>
                            <Button size="small" type="link">{tr("\u8BE6\u60C5")}</Button>
                        </Link>) : (<Button size="small" type="primary" icon={<CloudDownloadOutlined />} loading={installingModId === entry.modId} onClick={() => void runInstallCatalog(entry)}>{tr("\u5B89\u88C5")}</Button>)}
                </Space>),
        },
    ];
    const searchColumns: TableColumnsType<ModSearchItem> = [
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'name',
            key: 'name',
            width: 300,
            render: (_, item) => (<div className={styles.nameCell}>
                    <Space size={8} align="start">
                        {item.img ? (<img src={item.img} alt="" className={styles.modThumb} loading="lazy"/>) : null}
                        <div className={styles.nameText}>
                            <Typography.Text strong>{item.name || item.id}</Typography.Text>
                            <Typography.Text type="secondary" className={styles.mono}>
                                {item.id}
                            </Typography.Text>
                            {item.author ? (<Typography.Text type="secondary" className={styles.small}>{tr("\u4F5C\u8005\uFF1A")}{item.author}
                                </Typography.Text>) : null}
                        </div>
                    </Space>
                </div>),
        },
        {
            title: tr("\u8BA2\u9605\u6570"),
            dataIndex: 'subscriptions',
            key: 'subscriptions',
            width: 100,
            render: (value: number) => value || 0,
        },
        {
            title: tr("\u8BC4\u5206"),
            key: 'vote',
            width: 120,
            render: (_, item) => (item.vote.num > 0
                ? `${item.vote.star}/${item.vote.num}`
                : '—'),
        },
        {
            title: tr("\u66F4\u65B0\u65F6\u95F4"),
            dataIndex: 'lastTime',
            key: 'lastTime',
            width: 170,
            render: (value: number) => formatModTime(value),
        },
        {
            title: tr("\u7B80\u4ECB"),
            dataIndex: 'description',
            key: 'description',
            ellipsis: true,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 130,
            render: (_, item) => (<Button size="small" type="primary" loading={installingModId === item.id} onClick={() => void runInstallWorkshop(item.id)}>{tr("\u5B89\u88C5")}</Button>),
        },
    ];
    const updateColumns: TableColumnsType<ModUpdateCandidate> = [
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'name',
            key: 'name',
            render: (_, item) => (<div className={styles.nameCell}>
                    <Typography.Text strong>{item.name || item.modId}</Typography.Text>
                    <Typography.Text type="secondary" className={styles.mono}>
                        {item.modId}
                    </Typography.Text>
                </div>),
        },
        {
            title: tr("\u672C\u5730\u7248\u672C\u65F6\u95F4"),
            dataIndex: 'localUpdatedAt',
            key: 'localUpdatedAt',
            width: 190,
            render: (value: number) => formatModTime(value),
        },
        {
            title: tr("\u8FDC\u7AEF\u7248\u672C\u65F6\u95F4"),
            dataIndex: 'remoteUpdatedAt',
            key: 'remoteUpdatedAt',
            width: 190,
            render: (value: number) => formatModTime(value),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 140,
            render: (_, item) => (<Button size="small" type="primary" loading={busyModId === item.modId} onClick={() => void runModUpdate({
                    modId: item.modId,
                    name: item.name,
                    auth: '',
                    consumerAppid: 0,
                    creatorAppid: 0,
                    description: '',
                    fileUrl: '',
                    img: '',
                    lastTime: item.localUpdatedAt,
                    version: '',
                    modConfig: {},
                    update: true,
                })}>{tr("\u66F4\u65B0")}</Button>),
        },
    ];
    const diagnosticsReport = diagnosticsQuery.data;
    const catalog = catalogQuery.data;
    const subscribedTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <div className={styles.toolbarGroup}>
                    <Input allowClear value={filterDraft} onChange={(event) => setFilterDraft(event.target.value)} onPressEnter={() => {
            setFilter(filterDraft.trim());
            setPage(1);
        }} placeholder={tr("\u6309\u540D\u79F0\u6216\u6A21\u7EC4 ID \u7B5B\u9009\u5DF2\u8BA2\u9605\u6A21\u7EC4")} prefix={<SearchOutlined />} className={styles.searchInput}/>
                    <Button onClick={() => {
            setFilter(filterDraft.trim());
            setPage(1);
        }}>{tr("\u7B5B\u9009")}</Button>
                    <Select value={updatableOnly ? 'updatable' : 'all'} onChange={(value) => {
            setUpdatableOnly(value === 'updatable');
            setPage(1);
        }} options={[
            { value: 'all', label: tr("\u5168\u90E8\u6A21\u7EC4") },
            { value: 'updatable', label: tr("\u4EC5\u53EF\u66F4\u65B0") },
        ]} className={styles.filterSelect}/>
                </div>
                <Space wrap>
                    <Button icon={<ReloadOutlined />} onClick={() => void subscribedQuery.refetch()} loading={subscribedQuery.isFetching && !subscribedQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
                    <Button loading={updatingAll} onClick={() => void handleUpdateAll()}>{tr("\u5237\u65B0\u5168\u90E8\u5143\u6570\u636E")}</Button>
                    <Button icon={<ToolOutlined />} onClick={() => setConfirmTarget({ kind: 'repair' })}>{tr("\u4FEE\u590D\u4E0B\u8F7D\u5E93")}</Button>
                    <Button icon={<PlusOutlined />} onClick={() => setManualOpen(true)}>{tr("\u624B\u52A8\u6DFB\u52A0")}</Button>
                </Space>
            </div>

            {subscribedQuery.isLoading ? (<StateView status="loading" rows={6}/>) : subscribedQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u5DF2\u8BA2\u9605\u6A21\u7EC4\u5931\u8D25")} description={errorText(subscribedQuery.error, tr("\u83B7\u53D6\u5DF2\u8BA2\u9605\u6A21\u7EC4\u5931\u8D25"))} requestId={errorRequestId(subscribedQuery.error)} onRetry={() => void subscribedQuery.refetch()}/>) : (<DataTable<ModInfo> rowKey={(mod) => mod.modId || String(mod.id ?? mod.name)} columns={subscribedColumns} dataSource={subscribedQuery.data?.items ?? []} loading={subscribedQuery.isFetching} pagination={{
                current: subscribedQuery.data?.page ?? page,
                pageSize: subscribedQuery.data?.pageSize ?? pageSize,
                total: subscribedQuery.data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                },
            }} emptyTitle={tr("\u6682\u65E0\u5DF2\u8BA2\u9605\u6A21\u7EC4")} emptyDescription={tr("\u53EF\u5728\u6A21\u7EC4\u76EE\u5F55\u6216\u521B\u610F\u5DE5\u574A\u641C\u7D22\u4E2D\u5B89\u88C5\u6A21\u7EC4")} renderMobileCard={(mod) => {
                const meta = modStatusMeta(mod);
                return (<div className={styles.mobileCard}>
                                <div className={styles.mobileHeader}>
                                    <div className={styles.nameText}>
                                        <Typography.Text strong>{mod.name || mod.modId}</Typography.Text>
                                        <Typography.Text type="secondary" className={styles.mono}>
                                            {mod.modId}
                                        </Typography.Text>
                                    </div>
                                    <StatusPill status={meta.tone}>{meta.label}</StatusPill>
                                </div>
                                <Typography.Text type="secondary" className={styles.small}>
                                    {mod.description || tr("\u6682\u65E0\u7B80\u4ECB")}
                                </Typography.Text>
                                <div className={styles.mobileActions}>
                                    <Button size="small" onClick={() => setDetailMod(mod)}>{tr("\u8BE6\u60C5")}</Button>
                                    <Button size="small" loading={busyModId === mod.modId} onClick={() => void runModUpdate(mod)}>{tr("\u66F4\u65B0/\u4E0B\u8F7D")}</Button>
                                    <Button size="small" danger onClick={() => setConfirmTarget({ kind: 'remove', mod })}>{tr("\u79FB\u9664")}</Button>
                                </div>
                            </div>);
            }}/>)}
        </div>);
    const catalogTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <div className={styles.toolbarGroup}>
                    <Input allowClear value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder={tr("\u641C\u7D22\u6A21\u7EC4\u76EE\u5F55\uFF08\u540D\u79F0\u3001\u6807\u7B7E\u3001\u5206\u7C7B\uFF09")} prefix={<SearchOutlined />} className={styles.searchInput}/>
                    <Select value={catalogFilter} onChange={setCatalogFilter} options={[
            { value: 'all', label: tr("\u5168\u90E8\u76EE\u5F55") },
            { value: 'not-installed', label: tr("\u672A\u5B89\u88C5") },
            { value: 'installed', label: tr("\u5DF2\u5B89\u88C5") },
            { value: 'updatable', label: tr("\u53EF\u66F4\u65B0") },
        ]} className={styles.filterSelect}/>
                </div>
                <Button icon={<ReloadOutlined />} onClick={() => void catalogQuery.refetch()} loading={catalogQuery.isFetching && !catalogQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
            </div>

            {catalog && catalog.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u76EE\u5F55\u52A0\u8F7D\u8B66\u544A")} description={<ul className={styles.plainList}>
                            {catalog.warnings.map((warning) => (<li key={warning}>{warning}</li>))}
                        </ul>}/>) : null}

            {catalogQuery.isLoading ? (<StateView status="loading" rows={6}/>) : catalogQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u6A21\u7EC4\u76EE\u5F55\u5931\u8D25")} description={errorText(catalogQuery.error, tr("\u83B7\u53D6\u6A21\u7EC4\u76EE\u5F55\u5931\u8D25"))} requestId={errorRequestId(catalogQuery.error)} onRetry={() => void catalogQuery.refetch()}/>) : (<DataTable<CatalogEntry> rowKey={(entry) => entry.modId} columns={catalogColumns} dataSource={catalog?.entries ?? []} loading={catalogQuery.isFetching} pagination={{ pageSize: 20, showSizeChanger: true }} emptyTitle={tr("\u76EE\u5F55\u4E2D\u6682\u65E0\u5339\u914D\u7684\u6A21\u7EC4")} renderMobileCard={(entry) => (<div className={styles.mobileCard}>
                            <div className={styles.mobileHeader}>
                                <div className={styles.nameText}>
                                    <Typography.Text strong>{entry.name || entry.modId}</Typography.Text>
                                    <Typography.Text type="secondary" className={styles.mono}>
                                        {normalizeCatalogModId(entry.modId)}
                                    </Typography.Text>
                                </div>
                                {entry.installed ? <Tag color="success">{tr("\u5DF2\u5B89\u88C5")}</Tag> : <Tag>{tr("\u672A\u5B89\u88C5")}</Tag>}
                            </div>
                            <Typography.Text type="secondary" className={styles.small}>
                                {entry.description || tr("\u6682\u65E0\u7B80\u4ECB")}
                            </Typography.Text>
                            <div className={styles.mobileActions}>
                                {entry.installed ? (<Link to={`/mods/add/${encodeURIComponent(normalizeCatalogModId(entry.modId))}`}>
                                        <Button size="small">{tr("\u8BE6\u60C5")}</Button>
                                    </Link>) : (<Button size="small" type="primary" loading={installingModId === entry.modId} onClick={() => void runInstallCatalog(entry)}>{tr("\u5B89\u88C5")}</Button>)}
                            </div>
                        </div>)}/>)}
        </div>);
    const searchTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <div className={styles.toolbarGroup}>
                    <Input.Search allowClear enterButton={tr("\u641C\u7D22")} value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} onSearch={handleSearchSubmit} placeholder={tr("\u8F93\u5165\u6A21\u7EC4\u540D\u79F0\u6216\u5173\u952E\u8BCD\u641C\u7D22 Steam \u521B\u610F\u5DE5\u574A")} className={styles.searchInputWide}/>
                </div>
            </div>

            {!searchQuery ? (<StateView status="empty" title={tr("\u641C\u7D22\u521B\u610F\u5DE5\u574A\u6A21\u7EC4")} description={tr("\u8F93\u5165\u5173\u952E\u8BCD\u540E\u6309\u56DE\u8F66\u6216\u70B9\u51FB\u641C\u7D22\uFF0C\u7ED3\u679C\u6765\u81EA Steam \u521B\u610F\u5DE5\u574A")}/>) : searchResultsQuery.isLoading ? (<StateView status="loading" rows={6}/>) : searchResultsQuery.isError ? (<StateView status="error" title={tr("\u641C\u7D22\u521B\u610F\u5DE5\u574A\u5931\u8D25")} description={errorText(searchResultsQuery.error, tr("\u641C\u7D22\u521B\u610F\u5DE5\u574A\u5931\u8D25"))} requestId={errorRequestId(searchResultsQuery.error)} onRetry={() => void searchResultsQuery.refetch()}/>) : (<DataTable<ModSearchItem> rowKey={(item) => item.id} columns={searchColumns} dataSource={searchResultsQuery.data?.items ?? []} loading={searchResultsQuery.isFetching} pagination={{
                current: searchResultsQuery.data?.page ?? searchPage,
                pageSize: searchResultsQuery.data?.pageSize ?? searchPageSize,
                total: searchResultsQuery.data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextSize) => {
                    setSearchPage(nextPage);
                    setSearchPageSize(nextSize);
                },
            }} emptyTitle={tr("\u672A\u627E\u5230\u76F8\u5173\u6A21\u7EC4")} renderMobileCard={(item) => (<div className={styles.mobileCard}>
                            <div className={styles.mobileHeader}>
                                <div className={styles.nameText}>
                                    <Typography.Text strong>{item.name || item.id}</Typography.Text>
                                    <Typography.Text type="secondary" className={styles.mono}>
                                        {item.id}
                                    </Typography.Text>
                                </div>
                                {(item.vote.num > 0 ? item.vote.star : 0) > 0 ? (<Tag color="gold">{item.vote.star}/{item.vote.num}</Tag>) : null}
                            </div>
                            <Typography.Text type="secondary" className={styles.small}>
                                {item.description || tr("\u6682\u65E0\u7B80\u4ECB")}
                            </Typography.Text>
                            <div className={styles.mobileActions}>
                                <Button size="small" type="primary" loading={installingModId === item.id} onClick={() => void runInstallWorkshop(item.id)}>{tr("\u5B89\u88C5")}</Button>
                            </div>
                        </div>)}/>)}
        </div>);
    const updatesTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <Typography.Text type="secondary">{tr("\u5BF9\u6BD4\u5DF2\u8BA2\u9605\u6A21\u7EC4\u4E0E Steam \u5143\u6570\u636E\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u4E0B\u8F7D\u6587\u4EF6\u3002")}</Typography.Text>
                <Button icon={<ReloadOutlined />} loading={updatesQuery.isFetching} onClick={() => void updatesQuery.refetch()}>{tr("\u91CD\u65B0\u68C0\u67E5\u66F4\u65B0")}</Button>
            </div>

            {updatesQuery.isLoading ? (<StateView status="loading" rows={5}/>) : updatesQuery.isError ? (<StateView status="error" title={tr("\u68C0\u67E5\u6A21\u7EC4\u66F4\u65B0\u5931\u8D25")} description={errorText(updatesQuery.error, tr("\u68C0\u67E5\u6A21\u7EC4\u66F4\u65B0\u5931\u8D25"))} requestId={errorRequestId(updatesQuery.error)} onRetry={() => void updatesQuery.refetch()}/>) : updatesQuery.data ? (<>
                    <Alert type={updatesQuery.data.updates.length > 0 ? 'warning' : 'success'} showIcon title={updatesQuery.data.updates.length > 0
                ? trTpl("\u53D1\u73B0 {0} \u4E2A\u53EF\u66F4\u65B0\u6A21\u7EC4", updatesQuery.data.updates.length) : tr("\u6240\u6709\u6A21\u7EC4\u5747\u4E3A\u6700\u65B0")} description={trTpl("\u96C6\u7FA4\uFF1A{0} \u00B7 \u5DF2\u68C0\u67E5 {1} \u4E2A\u6A21\u7EC4 \u00B7 \u68C0\u67E5\u65F6\u95F4\uFF1A{2}", updatesQuery.data.clusterName || tr("\u5F53\u524D\u96C6\u7FA4"), updatesQuery.data.checked, formatModTime(updatesQuery.data.checkedAt))}/>
                    <DataTable<ModUpdateCandidate> rowKey={(item) => item.modId} columns={updateColumns} dataSource={updatesQuery.data.updates} pagination={false} emptyTitle={tr("\u6682\u65E0\u53EF\u7528\u66F4\u65B0")} renderMobileCard={(item) => (<div className={styles.mobileCard}>
                                <div className={styles.mobileHeader}>
                                    <div className={styles.nameText}>
                                        <Typography.Text strong>{item.name || item.modId}</Typography.Text>
                                        <Typography.Text type="secondary" className={styles.mono}>
                                            {item.modId}
                                        </Typography.Text>
                                    </div>
                                </div>
                                <Typography.Text type="secondary" className={styles.small}>{tr("\u672C\u5730\uFF1A")}{formatModTime(item.localUpdatedAt)}
                                </Typography.Text>
                                <Typography.Text type="secondary" className={styles.small}>{tr("\u8FDC\u7AEF\uFF1A")}{formatModTime(item.remoteUpdatedAt)}
                                </Typography.Text>
                                <div className={styles.mobileActions}>
                                    <Button size="small" type="primary" loading={busyModId === item.modId} onClick={() => void runModUpdate({
                    modId: item.modId,
                    name: item.name,
                    auth: '',
                    consumerAppid: 0,
                    creatorAppid: 0,
                    description: '',
                    fileUrl: '',
                    img: '',
                    lastTime: item.localUpdatedAt,
                    version: '',
                    modConfig: {},
                    update: true,
                })}>{tr("\u66F4\u65B0")}</Button>
                                </div>
                            </div>)}/>
                </>) : null}
        </div>);
    const diagnosticsColumns: TableColumnsType<DiagnosticIssue> = [
        {
            title: tr("\u7EA7\u522B"),
            dataIndex: 'severity',
            key: 'severity',
            width: 90,
            render: (value: string) => {
                const color = value === 'error' ? 'error' : value === 'warning' ? 'warning' : 'default';
                return <Tag color={color}>{value === 'error' ? tr("\u9519\u8BEF") : value === 'warning' ? tr("\u8B66\u544A") : tr("\u63D0\u793A")}</Tag>;
            },
        },
        {
            title: tr("\u4EE3\u7801"),
            dataIndex: 'code',
            key: 'code',
            width: 190,
            render: (value: string) => <span className={styles.mono}>{value || '—'}</span>,
        },
        {
            title: tr("\u6A21\u7EC4 ID"),
            dataIndex: 'modId',
            key: 'modId',
            width: 120,
            render: (value?: string) => value || '—',
        },
        {
            title: tr("\u8BF4\u660E"),
            dataIndex: 'message',
            key: 'message',
        },
    ];
    const diagnosticsTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <div className={styles.toolbarGroup}>
                    <Input value={levelDraft} onChange={(event) => setLevelDraft(event.target.value)} placeholder={tr("\u4E16\u754C\u540D\u79F0\uFF08levelName\uFF09\uFF0C\u4F8B\u5982 Master \u6216 Caves")} className={styles.searchInput}/>
                    <Button type="primary" onClick={() => setLevelName(levelDraft.trim())} disabled={levelDraft.trim().length === 0}>{tr("\u5F00\u59CB\u8BCA\u65AD")}</Button>
                </div>
                <Button icon={<ReloadOutlined />} onClick={() => void diagnosticsQuery.refetch()} loading={diagnosticsQuery.isFetching && !diagnosticsQuery.isLoading} disabled={!levelName}>{tr("\u91CD\u65B0\u8BCA\u65AD")}</Button>
            </div>

            {!levelName ? (<StateView status="empty" title={tr("\u8BF7\u9009\u62E9\u6216\u8F93\u5165\u4E16\u754C\u540D\u79F0")}/>) : diagnosticsQuery.isLoading ? (<StateView status="loading" rows={5}/>) : diagnosticsQuery.isError ? (<StateView status="error" title={tr("\u6A21\u7EC4\u8BCA\u65AD\u5931\u8D25")} description={errorText(diagnosticsQuery.error, tr("\u6A21\u7EC4\u8BCA\u65AD\u5931\u8D25"))} requestId={errorRequestId(diagnosticsQuery.error)} onRetry={() => void diagnosticsQuery.refetch()}/>) : diagnosticsReport ? (<>
                    <Alert type={diagnosticsReport.healthy ? 'success' : diagnosticsReport.issues.some((issue) => issue.severity === 'error') ? 'error' : 'warning'} showIcon title={diagnosticsReport.healthy ? tr("\u914D\u7F6E\u68C0\u67E5\u901A\u8FC7") : trTpl("\u53D1\u73B0 {0} \u4E2A\u95EE\u9898", diagnosticsReport.issues.length)} description={trTpl("\u96C6\u7FA4\uFF1A{0} \u00B7 \u4E16\u754C\uFF1A{1} \u00B7 \u68C0\u67E5\u65F6\u95F4\uFF1A{2}", diagnosticsReport.clusterName || tr("\u5F53\u524D\u96C6\u7FA4"), diagnosticsReport.levelName, formatModTime(diagnosticsReport.checkedAt))}/>
                    <Card size="small" title={tr("\u542F\u7528\u7684\u6A21\u7EC4")}>
                        {diagnosticsReport.enabledMods.length > 0 ? (<Space size={6} wrap>
                                {diagnosticsReport.enabledMods.map((modId) => (<Tag key={modId} className={styles.monoTag}>{modId}</Tag>))}
                            </Space>) : (<Typography.Text type="secondary">{tr("modoverrides.lua \u4E2D\u672A\u542F\u7528\u4EFB\u4F55\u6A21\u7EC4")}</Typography.Text>)}
                    </Card>
                    {diagnosticsReport.issues.length > 0 ? (<DataTable<DiagnosticIssue> rowKey={(issue, index) => `${issue.code}-${issue.modId ?? ''}-${index ?? 0}`} pagination={false} dataSource={diagnosticsReport.issues} columns={diagnosticsColumns} renderMobileCard={(issue) => (<div className={styles.mobileCard}>
                                    <Tag color={issue.severity === 'error' ? 'error' : issue.severity === 'warning' ? 'warning' : 'default'}>
                                        {issue.severity === 'error' ? tr("\u9519\u8BEF") : issue.severity === 'warning' ? tr("\u8B66\u544A") : tr("\u63D0\u793A")}
                                    </Tag>
                                    <Typography.Text>{issue.message}</Typography.Text>
                                    <Typography.Text type="secondary" className={styles.small}>
                                        {issue.code}{issue.modId ? ` · ${issue.modId}` : ''}
                                    </Typography.Text>
                                </div>)}/>) : (<Typography.Text type="secondary">{tr("\u672A\u53D1\u73B0\u95EE\u9898\u3002")}</Typography.Text>)}
                </>) : null}
        </div>);
    const ugcColumns: TableColumnsType<UgcModItem> = [
        {
            title: tr("模组"),
            key: 'mod',
            render: (_value, item) => (<div className={styles.nameCell}>
                    <Space size={8} align="start">
                        {item.img ? <img src={item.img} alt="" width={36} height={36} style={{ borderRadius: 4, objectFit: 'cover' }} /> : null}
                        <div>
                            <Typography.Text strong>{item.name || item.workshopId}</Typography.Text>
                            <Typography.Text type="secondary" className={styles.mono}>{item.workshopId}</Typography.Text>
                        </div>
                    </Space>
                </div>),
        },
        { title: tr("本地下载时间"), key: 'timeUpdated', render: (_value, item) => formatModTime(item.timeUpdated) },
        { title: tr("创意工坊更新时间"), key: 'timeLast', render: (_value, item) => formatModTime(item.timeLast) },
        {
            title: tr("操作"),
            key: 'actions',
            width: 120,
            render: (_value, item) => (<Button size="small" danger onClick={() => setUgcDeleteTarget(item)}>{tr("删除")}</Button>),
        },
    ];
    const ugcTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <div className={styles.toolbarGroup}>
                    <Input value={ugcLevelDraft} onChange={(event) => setUgcLevelDraft(event.target.value)} placeholder={tr("世界名称（levelName），例如 Master 或 Caves")} className={styles.searchInput}/>
                    <Button type="primary" onClick={() => setUgcLevel(ugcLevelDraft.trim())} disabled={ugcLevelDraft.trim().length === 0}>{tr("查询 UGC 缓存")}</Button>
                    <Button icon={<ReloadOutlined />} onClick={() => void ugcQuery.refetch()} loading={ugcQuery.isFetching && !ugcQuery.isLoading} disabled={!ugcLevel}>{tr("刷新")}</Button>
                </div>
                <Button danger icon={<DeleteOutlined />} onClick={() => setUgcDeleteAllOpen(true)}>{tr("删除全部 Workshop 模组")}</Button>
            </div>
            <Alert type="info" showIcon title={tr("UGC 缓存说明")} description={tr("这里列出从创意工坊下载到本地 UGC 目录的模组文件，可单独删除某个世界的 UGC 缓存；“删除全部 Workshop 模组”会清理游戏安装目录 mods 下的所有 workshop 模组目录。删除后对应模组需要重新下载。")}/>
            {!ugcLevel ? (<StateView status="empty" title={tr("请输入世界名称")}/>) : ugcQuery.isLoading ? (<StateView status="loading" rows={5}/>) : ugcQuery.isError ? (<StateView status="error" title={tr("加载 UGC 缓存失败")} description={errorText(ugcQuery.error, tr("加载 UGC 缓存失败"))} requestId={errorRequestId(ugcQuery.error)} onRetry={() => void ugcQuery.refetch()}/>) : ugcItems.length === 0 ? (<StateView status="empty" title={tr("暂无 UGC 缓存")} description={tr("当前世界没有已下载的 UGC 模组缓存。")}/>) : (<DataTable<UgcModItem> rowKey={(item) => item.workshopId} columns={ugcColumns} dataSource={ugcItems} pagination={false} renderMobileCard={(item) => (<div className={styles.mobileCard}>
                            <Typography.Text strong>{item.name || item.workshopId}</Typography.Text>
                            <Typography.Text type="secondary" className={styles.mono}>{item.workshopId}</Typography.Text>
                            <div className={styles.small}>
                                <div>{tr("本地下载时间")}：{formatModTime(item.timeUpdated)}</div>
                                <div>{tr("创意工坊更新时间")}：{formatModTime(item.timeLast)}</div>
                            </div>
                            <Button size="small" danger onClick={() => setUgcDeleteTarget(item)}>{tr("删除")}</Button>
                        </div>)}/>)}
        </div>);
    const tabItems = [
        { key: 'subscribed', label: tr("\u5DF2\u8BA2\u9605"), children: subscribedTab },
        { key: 'catalog', label: tr("\u6A21\u7EC4\u76EE\u5F55"), children: catalogTab },
        { key: 'search', label: tr("\u521B\u610F\u5DE5\u574A\u641C\u7D22"), children: searchTab },
        { key: 'updates', label: tr("\u66F4\u65B0\u68C0\u67E5"), children: updatesTab },
        { key: 'diagnostics', label: tr("\u914D\u7F6E\u8BCA\u65AD"), children: diagnosticsTab },
        { key: 'ugc', label: tr("UGC 缓存"), children: ugcTab },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u6A21\u7EC4\u7BA1\u7406")} description={tr("\u7BA1\u7406\u5DF2\u8BA2\u9605\u6A21\u7EC4\u3001\u6D4F\u89C8\u76EE\u5F55\u4E0E\u521B\u610F\u5DE5\u574A\u3001\u68C0\u67E5\u66F4\u65B0\u5E76\u8BCA\u65AD\u4E16\u754C\u6A21\u7EC4\u914D\u7F6E")} actions={(<Button icon={<ReloadOutlined />} onClick={() => {
                invalidateMods();
            }}>{tr("\u5237\u65B0\u5168\u90E8")}</Button>)}/>

            <Tabs activeKey={activeTab} onChange={(key) => setActiveTab(key as ModsTab)} items={tabItems} destroyOnHidden={false}/>

            <Drawer open={detailMod !== null} onClose={() => setDetailMod(null)} width="min(560px, 100vw)" title={detailMod?.name || detailMod?.modId || tr("\u6A21\u7EC4\u8BE6\u60C5")}>
                {detailMod ? (<Space orientation="vertical" size={16} className={styles.drawerBody}>
                        {detailMod.img ? (<img src={detailMod.img} alt="" className={styles.drawerImage}/>) : null}
                        <Descriptions column={1} size="small" items={[
                { key: 'modId', label: tr("\u6A21\u7EC4 ID"), children: <span className={styles.mono}>{detailMod.modId}</span> },
                { key: 'name', label: tr("\u540D\u79F0"), children: detailMod.name || '—' },
                { key: 'auth', label: tr("\u4F5C\u8005"), children: detailMod.auth || '—' },
                { key: 'version', label: tr("\u7248\u672C"), children: detailMod.version || '—' },
                { key: 'lastTime', label: tr("\u66F4\u65B0\u65F6\u95F4"), children: formatModTime(detailMod.lastTime) },
                {
                    key: 'status',
                    label: tr("\u72B6\u6001"),
                    children: (<StatusPill status={modStatusMeta(detailMod).tone}>
                                            {modStatusMeta(detailMod).label}
                                        </StatusPill>),
                },
            ]}/>
                        {detailMod.description ? (<div>
                                <Typography.Title level={5}>{tr("\u7B80\u4ECB")}</Typography.Title>
                                <Typography.Paragraph className={styles.preWrap}>
                                    {detailMod.description}
                                </Typography.Paragraph>
                            </div>) : null}
                        {Object.keys(detailMod.modConfig ?? {}).length > 0 ? (<div>
                                <Typography.Title level={5}>{tr("\u6A21\u7EC4\u914D\u7F6E")}</Typography.Title>
                                <pre className={styles.codeBlock}>
                                    {JSON.stringify(detailMod.modConfig, null, 2)}
                                </pre>
                            </div>) : null}
                        <Space wrap>
                            <Button type="primary" loading={busyModId === detailMod.modId} onClick={() => void runModUpdate(detailMod)}>{tr("\u66F4\u65B0/\u4E0B\u8F7D")}</Button>
                            <Link to={`/mods/add/${encodeURIComponent(detailMod.modId)}`}>
                                <Button>{tr("\u6253\u5F00\u8BE6\u60C5\u9875")}</Button>
                            </Link>
                            <Button danger onClick={() => setConfirmTarget({ kind: 'remove', mod: detailMod })}>{tr("\u79FB\u9664\u6A21\u7EC4")}</Button>
                        </Space>
                    </Space>) : null}
            </Drawer>

            <Modal open={manualOpen} title={tr("\u624B\u52A8\u6DFB\u52A0\u6A21\u7EC4")} okText={tr("\u6DFB\u52A0")} cancelText={tr("\u53D6\u6D88")} confirmLoading={manualSubmitting} onOk={() => void handleManualSubmit()} onCancel={() => {
            if (!manualSubmitting)
                setManualOpen(false);
        }} width={640}>
                <Space orientation="vertical" size={12} className={styles.modalBody}>
                    <Typography.Text type="secondary">{tr("\u901A\u8FC7\u521B\u610F\u5DE5\u574A ID \u548C modinfo.lua \u5185\u5BB9\u624B\u52A8\u521B\u5EFA\u672C\u5730\u6A21\u7EC4\u8BB0\u5F55\u3002")}</Typography.Text>
                    <Input value={manualWorkshopId} onChange={(event) => setManualWorkshopId(event.target.value)} placeholder={tr("\u521B\u610F\u5DE5\u574A ID\uFF08\u7EAF\u6570\u5B57\uFF09")} disabled={manualSubmitting}/>
                    <Input.TextArea value={manualLua} onChange={(event) => setManualLua(event.target.value)} placeholder={tr("\u7C98\u8D34 modinfo.lua \u5185\u5BB9")} rows={10} disabled={manualSubmitting} className={styles.mono}/>
                </Space>
            </Modal>

            <ConfirmAction open={ugcDeleteTarget !== null} risk="medium" title={tr("删除 UGC 模组缓存")} description={ugcDeleteTarget ? trTpl("将删除世界 {0} 的 UGC 模组 {1} 本地缓存文件。", ugcLevel, ugcDeleteTarget.name || ugcDeleteTarget.workshopId) : undefined} impact={tr("删除后该模组需要重新下载，正在使用该模组的游戏世界可能受到影响。")} okText={tr("确认删除")} onCancel={() => setUgcDeleteTarget(null)} onConfirm={handleDeleteUgc} onSuccess={() => setUgcDeleteTarget(null)}/>
            <ConfirmAction open={ugcDeleteAllOpen} risk="high" confirmText={tr("删除全部")} title={tr("删除全部 Workshop 模组")} description={tr("将删除游戏安装目录 mods 下所有名称包含 workshop 的模组目录。")} impact={tr("所有已下载的创意工坊模组文件都会被删除，需要重新下载后才能使用。")} okText={tr("确认删除全部")} onCancel={() => setUgcDeleteAllOpen(false)} onConfirm={handleDeleteAllWorkshop} onSuccess={() => setUgcDeleteAllOpen(false)}/>
            <ConfirmAction open={confirmTarget !== null} risk="medium" title={confirmTarget?.kind === 'remove' ? tr("\u79FB\u9664\u6A21\u7EC4") : tr("\u4FEE\u590D\u6A21\u7EC4\u4E0B\u8F7D\u5E93")} description={confirmTarget?.kind === 'remove' && confirmTarget.mod
            ? trTpl("\u5C06\u79FB\u9664\u6A21\u7EC4 {0} \u7684\u672C\u5730\u8BB0\u5F55\u4E0E\u6587\u4EF6\u3002", confirmTarget.mod.name || confirmTarget.mod.modId) : tr("\u5C06\u901A\u8FC7 SteamCMD \u4FEE\u590D DST \u6A21\u7EC4\u4E0B\u8F7D\u5E93\uFF0C\u671F\u95F4\u53EF\u80FD\u9700\u8981\u4E00\u4E9B\u65F6\u95F4\u3002")} impact={confirmTarget?.kind === 'remove'
            ? tr("\u5DF2\u542F\u7528\u8BE5\u6A21\u7EC4\u7684\u4E16\u754C\u53EF\u80FD\u9700\u8981\u5728 modoverrides.lua \u4E2D\u540C\u6B65\u8C03\u6574\u3002") : tr("\u4FEE\u590D\u8FC7\u7A0B\u4E0D\u4F1A\u5220\u9664\u5DF2\u8BA2\u9605\u6A21\u7EC4\u7684\u8BB0\u5F55\u3002")} okText={confirmTarget?.kind === 'remove' ? tr("\u786E\u8BA4\u79FB\u9664") : tr("\u5F00\u59CB\u4FEE\u590D")} onCancel={() => setConfirmTarget(null)} onConfirm={handleConfirm} onSuccess={() => setConfirmTarget(null)}/>
        </div>);
}
