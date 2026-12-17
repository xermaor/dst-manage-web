import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useQuery } from '@tanstack/react-query';
import { Alert, Card, Collapse, Space, Tag, Typography } from 'antd';
import StateView from '../../shared/ui/StateView';
import PrefabIcon from '../../shared/ui/PrefabIcon';
import PrefabTag from '../../shared/ui/PrefabTag';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { formatDateTime, formatJson } from '../../entities/player/helpers';
import { inventoryItemSchema, type InventoryItem, type PlayerSnapshot, } from '../../entities/player/schemas';
import { fetchPlayerInventory, playerKeys } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
export interface PlayerInventoryTabProps {
    kuId: string;
    world: string | undefined;
    snapshot: PlayerSnapshot | null;
}
function toInventoryItem(raw: unknown): InventoryItem | null {
    const parsed = inventoryItemSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
}
function InventoryItemCard({ item, depth = 0 }: {
    item: InventoryItem;
    depth?: number;
}) {
    const metricEntries = Object.entries(item.metrics ?? {});
    const nested = (item.contents ?? [])
        .map((child) => toInventoryItem(child))
        .filter((child): child is InventoryItem => child !== null);
    return (<div className={styles.inventoryItem} data-depth={depth}>
            <div className={styles.inventoryItemHead}>
                <Space size={6} wrap align="center">
                    {item.slot ? <Tag>{item.slot}</Tag> : null}
                    <PrefabIcon prefab={item.prefab} size={28}/>
                    <Typography.Text strong>{item.prefab || tr("\u672A\u77E5\u7269\u54C1")}</Typography.Text>
                    {item.name ? <Typography.Text type="secondary">{item.name}</Typography.Text> : null}
                    {item.count > 0 ? <Tag color="blue">×{item.count}</Tag> : null}
                </Space>
            </div>
            {metricEntries.length > 0 ? (<Collapse size="small" ghost items={[
                {
                    key: 'metrics',
                    label: trTpl("\u9644\u52A0\u5C5E\u6027\uFF08{0}\uFF09", metricEntries.length),
                    children: <pre className={styles.jsonBlock}>{formatJson(item.metrics)}</pre>,
                },
            ]}/>) : null}
            {nested.length > 0 ? (<div className={styles.inventoryNested}>
                    {nested.map((child, index) => (<InventoryItemCard key={`${child.prefab}-${child.slot}-${index}`} item={child} depth={depth + 1}/>))}
                </div>) : null}
        </div>);
}
function InventoryItemList({ items, emptyText }: {
    items: readonly InventoryItem[];
    emptyText: string;
}) {
    if (items.length === 0) {
        return <Typography.Text type="secondary">{emptyText}</Typography.Text>;
    }
    return (<div className={styles.inventoryList}>
            {items.map((item, index) => (<InventoryItemCard key={`${item.slot}-${item.prefab}-${index}`} item={item}/>))}
        </div>);
}
export default function PlayerInventoryTab({ kuId, world, snapshot }: PlayerInventoryTabProps) {
    const { connectionState } = useRealtime();
    const pollInterval = connectionState === 'connected' ? false : 5000;
    const query = useQuery({
        queryKey: playerKeys.inventory(kuId, world ?? ''),
        queryFn: ({ signal }) => fetchPlayerInventory(kuId, world, signal),
        staleTime: 5000,
        refetchInterval: pollInterval,
        refetchIntervalInBackground: false,
    });
    const errorInfo = query.error ? describePlayerError(query.error, tr("\u8BFB\u53D6\u5B58\u6863\u80CC\u5305\u5931\u8D25")) : null;
    const data = query.data;
    const saveEquipment = data?.equipment ?? [];
    const saveInventory = data?.inventory ?? [];
    return (<div className={styles.tabStack}>
            <Card size="small" title={tr("\u5B9E\u65F6\u88C5\u5907\u4E0E\u80CC\u5305\uFF08\u5728\u7EBF\u5FEB\u7167\uFF09")} extra={<Tag color="blue">{tr("\u5B9E\u65F6\u5FEB\u7167")}</Tag>}>
                {snapshot ? (<div className={styles.tabStack}>
                        <div className={styles.equipmentGrid}>
                            <div className={styles.equipmentSlot}>
                                <Typography.Text type="secondary">{tr("\u624B\u6301")}</Typography.Text>
                                <Space size={6} align="center">
                                    {snapshot.equipment.hand ? <PrefabIcon prefab={snapshot.equipment.hand} size={22}/> : null}
                                    <Typography.Text strong>{snapshot.equipment.hand || '—'}</Typography.Text>
                                </Space>
                            </div>
                            <div className={styles.equipmentSlot}>
                                <Typography.Text type="secondary">{tr("\u5934\u90E8")}</Typography.Text>
                                <Space size={6} align="center">
                                    {snapshot.equipment.head ? <PrefabIcon prefab={snapshot.equipment.head} size={22}/> : null}
                                    <Typography.Text strong>{snapshot.equipment.head || '—'}</Typography.Text>
                                </Space>
                            </div>
                            <div className={styles.equipmentSlot}>
                                <Typography.Text type="secondary">{tr("\u8EAB\u4F53")}</Typography.Text>
                                <Space size={6} align="center">
                                    {snapshot.equipment.body ? <PrefabIcon prefab={snapshot.equipment.body} size={22}/> : null}
                                    <Typography.Text strong>{snapshot.equipment.body || '—'}</Typography.Text>
                                </Space>
                            </div>
                        </div>
                        <Space size={8} wrap>
                            <Tag>{tr("\u7269\u54C1\u680F\uFF1A")}{snapshot.inventorySummary.items}</Tag>
                            <Tag>{tr("\u80CC\u5305\uFF1A")}{snapshot.inventorySummary.backpackItems}</Tag>
                            <Tag>{tr("\u5929\u6570\uFF1A")}{Math.floor(snapshot.day)}</Tag>
                        </Space>
                        <Typography.Text type="secondary">{tr("\u6765\u6E90\uFF1A\u5F53\u524D\u5728\u7EBF\u5FEB\u7167\uFF08Lua \u5FEB\u7167\u811A\u672C\u5B9E\u65F6\u91C7\u96C6\uFF09\uFF0C\u5E76\u975E\u5B58\u6863\u6587\u4EF6\u89E3\u6790\u7ED3\u679C\u3002")}</Typography.Text>
                    </div>) : (<Alert type="info" showIcon title={tr("\u73A9\u5BB6\u5F53\u524D\u4E0D\u5728\u7EBF")} description={tr("\u65E0\u6CD5\u83B7\u53D6\u5B9E\u65F6\u88C5\u5907\u4E0E\u80CC\u5305\u5FEB\u7167\uFF0C\u53EF\u67E5\u770B\u4E0B\u65B9\u6700\u8FD1\u4E00\u6B21\u5B58\u6863\u89E3\u6790\u7ED3\u679C\u3002")}/>)}
            </Card>

            <Card size="small" title={tr("\u5B58\u6863\u5FEB\u7167")} extra={<Tag color="purple">{tr("\u5B58\u6863\u89E3\u6790")}</Tag>}>
                {query.isLoading ? (<StateView status="loading" rows={5} compact/>) : query.isError && !data ? (<StateView status="error" title={tr("\u8BFB\u53D6\u5B58\u6863\u80CC\u5305\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void query.refetch()}/>) : data ? (<div className={styles.tabStack}>
                        <Space size={8} wrap>
                            <Tag color="purple">{tr("\u6765\u6E90\uFF1A")}{data.source || tr("\u5B58\u6863\u6587\u4EF6")}</Tag>
                            {data.partial ? <Tag color="orange">{tr("\u90E8\u5206\u89E3\u6790")}</Tag> : null}
                            <Tag>{tr("\u4E16\u754C\uFF1A")}{data.worldUuid || '—'}</Tag>
                            {data.levelName ? <Tag>{tr("\u5173\u5361\uFF1A")}{data.levelName}</Tag> : null}
                            {data.character ? <PrefabTag prefab={data.character} prefix={tr("\u89D2\u8272\uFF1A")}/> : null}
                        </Space>
                        <Typography.Text type="secondary">{tr("\u91C7\u96C6\u65F6\u95F4\uFF1A")}{formatDateTime(data.capturedAt, tr("\u672A\u77E5"))}
                            {data.fileName ? trTpl(" \u00B7 \u6587\u4EF6\uFF1A{0}", data.fileName) : ''}
                            {data.sessionId ? trTpl(" \u00B7 \u4F1A\u8BDD\uFF1A{0}", data.sessionId) : ''}
                        </Typography.Text>

                        {data.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u5B58\u6863\u89E3\u6790\u63D0\u793A")} description={<ul className={styles.plainList}>
                                        {data.warnings.map((warning, index) => (<li key={`${warning}-${index}`}>{warning}</li>))}
                                    </ul>}/>) : null}

                        <div>
                            <Typography.Text strong>{tr("\u88C5\u5907\u680F")}</Typography.Text>
                            <div className={styles.inventorySection}>
                                <InventoryItemList items={saveEquipment} emptyText={tr("\u5B58\u6863\u4E2D\u672A\u89E3\u6790\u5230\u88C5\u5907\u3002")}/>
                            </div>
                        </div>

                        <div>
                            <Typography.Text strong>{tr("\u7269\u54C1\u680F\u4E0E\u80CC\u5305")}</Typography.Text>
                            <div className={styles.inventorySection}>
                                <InventoryItemList items={saveInventory} emptyText={tr("\u5B58\u6863\u4E2D\u672A\u89E3\u6790\u5230\u7269\u54C1\u3002")}/>
                            </div>
                        </div>

                        {data.activeItem ? (<div>
                                <Typography.Text strong>{tr("\u5F53\u524D\u624B\u6301")}</Typography.Text>
                                <div className={styles.inventorySection}>
                                    <InventoryItemCard item={data.activeItem}/>
                                </div>
                            </div>) : null}
                    </div>) : (<StateView status="empty" title={tr("\u6682\u65E0\u5B58\u6863\u5FEB\u7167")}/>)}
            </Card>
        </div>);
}
