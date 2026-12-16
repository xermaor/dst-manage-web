import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Segmented, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import DataTable from '../../shared/ui/DataTable';
import WorldControls from './WorldControls';
import { workspaceLinks } from '../../shared/workspace/links';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import type { World } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import { WorldStatus, WorldTypeTag } from './WorldOverviewTab';
import WorldCreateModal from './WorldCreateModal';
import styles from './worlds.module.css';
interface Notice {
    label: string;
    jobId: number;
    name?: string;
}
export default function WorldsPage() {
    const queryClient = useQueryClient();
    const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
    const [createOpen, setCreateOpen] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        refetchInterval: 5000,
        refetchOnWindowFocus: true,
        staleTime: 2000,
    });
    const worlds = worldsQuery.data ?? [];
    const invalidateWorldData = () => {
        void queryClient.invalidateQueries({ queryKey: worldKeys.all });
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
    };
    const renderActions = (world: World) => <Space wrap>
        <Link to={workspaceLinks.room('runtime', world.uuid)}>{tr('世界工作台')}</Link>
        <WorldControls world={world} compact onSubmitted={(job) => setNotice({ ...job, name: world.name })} />
    </Space>;
    const renderCard = (world: World) => (<Card key={world.uuid} className={styles.worldCard} size="small">
            <div className={styles.cardHeader}>
                <div className={styles.cardTitle}>
                    <h3 className={styles.cardName}>
                        <Link to={`/worlds/${encodeURIComponent(world.uuid)}`}>{world.name || world.uuid}</Link>
                    </h3>
                    <span className={styles.cardUuid}>{world.uuid}</span>
                </div>
                <WorldTypeTag world={world}/>
            </div>
            <div className={styles.cardMeta}>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u72B6\u6001")}</span>
                    <span className={styles.metaValue}>
                        <WorldStatus world={world} />
                    </span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u7AEF\u53E3")}</span>
                    <span className={styles.metaValue}>{world.port || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u5728\u7EBF\u73A9\u5BB6")}</span>
                    <span className={styles.metaValue}>{world.playersOnline}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u5DF2\u542F\u7528\u6A21\u7EC4")}</span>
                    <span className={styles.metaValue}>{world.modsEnabled}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u8FD0\u884C\u6A21\u5F0F")}</span>
                    <span className={styles.metaValue}>{world.runtimeMode || '—'}</span>
                </div>
                <div className={styles.metaItem}>
                    <span className={styles.metaLabel}>{tr("\u6587\u4EF6")}</span>
                    <span className={styles.metaValue}>
                        {world.exists ? tr("\u5DF2\u5C31\u7EEA") : <Tag color="red">{tr("\u7F3A\u5931")}</Tag>}
                    </span>
                </div>
            </div>
            <div className={styles.cardActions}>{renderActions(world)}</div>
        </Card>);
    const columns: TableColumnsType<World> = [
        {
            title: tr("\u540D\u79F0"),
            key: 'name',
            render: (_value, world) => (<div className={styles.nameCell}>
                    <Link className={styles.nameLink} to={`/worlds/${encodeURIComponent(world.uuid)}`}>
                        {world.name || world.uuid}
                    </Link>
                    <span className={styles.cellMuted}>{world.uuid}</span>
                </div>),
        },
        {
            title: tr("\u7C7B\u578B"),
            key: 'type',
            width: 100,
            render: (_value, world) => <WorldTypeTag world={world}/>,
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'status',
            width: 120,
            render: (_value, world) => <WorldStatus world={world} />,
        },
        {
            title: tr("\u7AEF\u53E3"),
            dataIndex: 'port',
            key: 'port',
            width: 90,
            render: (port: number) => port || '—',
        },
        {
            title: tr("\u5728\u7EBF\u73A9\u5BB6"),
            dataIndex: 'playersOnline',
            key: 'playersOnline',
            width: 100,
        },
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'modsEnabled',
            key: 'modsEnabled',
            width: 80,
        },
        {
            title: tr("\u8FD0\u884C\u6A21\u5F0F"),
            dataIndex: 'runtimeMode',
            key: 'runtimeMode',
            width: 110,
            render: (mode: string) => mode || '—',
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 300,
            render: (_value, world) => renderActions(world),
        },
    ];
    const headerActions = (<Space wrap>
            <Button icon={<ReloadOutlined />} onClick={() => void worldsQuery.refetch()} loading={worldsQuery.isFetching && !worldsQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr("\u521B\u5EFA\u4E16\u754C")}</Button>
        </Space>);
    return (<>
            <PageHeader title={tr("\u4E16\u754C\u7BA1\u7406")} description={tr("\u67E5\u770B\u5E76\u7BA1\u7406\u4E16\u754C\u8FD0\u884C\u72B6\u6001\u3001\u914D\u7F6E\u3001\u65E5\u5FD7\u4E0E\u63A7\u5236\u53F0\u3002")} actions={headerActions}/>

            {notice ? (<Alert className={styles.notice} type="info" showIcon closable onClose={() => setNotice(null)} title={trTpl("\u5DF2\u63D0\u4EA4{0}\u4EFB\u52A1{1}{2}", notice.label, notice.jobId ? ` #${notice.jobId}` : '', notice.name ? `（${notice.name}）` : '')} description={<Space size={8} wrap>
                            <span>{tr("\u4EFB\u52A1\u5728\u540E\u53F0\u6267\u884C\uFF0C\u4E16\u754C\u5217\u8868\u4F1A\u81EA\u52A8\u5237\u65B0\u3002")}</span>
                            <Link to="/system/jobs">{tr("\u524D\u5F80\u4EFB\u52A1\u4E2D\u5FC3")}</Link>
                        </Space>}/>) : null}

            {worldsQuery.isError && worlds.length > 0 ? (<Alert className={styles.notice} type="warning" showIcon title={tr("\u5237\u65B0\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={errorText(worldsQuery.error, tr("\u5237\u65B0\u4E16\u754C\u5217\u8868\u5931\u8D25"))}/>) : null}

            {worldsQuery.isLoading ? (<StateView status="loading" rows={6}/>) : worldsQuery.isError && worlds.length === 0 ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={errorText(worldsQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u5217\u8868\u5931\u8D25"))} requestId={errorRequestId(worldsQuery.error)} onRetry={() => void worldsQuery.refetch()}/>) : worlds.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u4E16\u754C")} description={tr("\u521B\u5EFA\u7B2C\u4E00\u4E2A\u4E16\u754C\u540E\uFF0C\u5373\u53EF\u5728\u8FD9\u91CC\u542F\u52A8\u3001\u914D\u7F6E\u548C\u67E5\u770B\u65E5\u5FD7\u3002")} action={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr("\u521B\u5EFA\u4E16\u754C")}</Button>}/>) : (<>
                    <div className={styles.toolbar}>
                        <Typography.Text type="secondary">{tr("\u5171")}{worlds.length}{tr("\u4E2A\u4E16\u754C")}</Typography.Text>
                        <Segmented className={styles.segmented} value={viewMode} onChange={(value) => setViewMode(value as 'table' | 'cards')} options={[
                { label: tr("\u8868\u683C"), value: 'table' },
                { label: tr("\u5361\u7247"), value: 'cards' },
            ]}/>
                    </div>

                    {viewMode === 'cards' ? (<div className={styles.cardsGrid}>{worlds.map(renderCard)}</div>) : (<DataTable<World> rowKey="uuid" columns={columns} dataSource={worlds} pagination={false} loading={worldsQuery.isFetching && !worldsQuery.isLoading} emptyTitle={tr("\u6682\u65E0\u4E16\u754C")} emptyDescription={tr("\u521B\u5EFA\u7B2C\u4E00\u4E2A\u4E16\u754C\u540E\uFF0C\u5373\u53EF\u5728\u8FD9\u91CC\u542F\u52A8\u3001\u914D\u7F6E\u548C\u67E5\u770B\u65E5\u5FD7\u3002")} emptyAction={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>{tr("\u521B\u5EFA\u4E16\u754C")}</Button>} renderMobileCard={renderCard}/>)}
                </>)}

            {createOpen && <WorldCreateModal open onCancel={() => setCreateOpen(false)} onCreated={(jobId, name) => {
                setCreateOpen(false);
                setNotice({ label: tr('创建'), jobId, name });
                invalidateWorldData();
            }}/>}
        </>);
}
