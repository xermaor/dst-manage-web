import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Input, Select, Space, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import PrefabIcon from '../../shared/ui/PrefabIcon';
import PrefabTag from '../../shared/ui/PrefabTag';
import { formatDateTime, formatJson } from '../../entities/player/helpers';
import { inventoryCandidateSchema, inventoryItemSchema, type InventoryCandidate, type InventoryItem, type PlayerSnapshot, } from '../../entities/player/schemas';
import { isRecord } from '../../shared/lib/guards';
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
function extractCandidates(details: unknown): InventoryCandidate[] {
    if (!isRecord(details) || !Array.isArray(details.candidates))
        return [];
    const out: InventoryCandidate[] = [];
    for (const entry of details.candidates) {
        const parsed = inventoryCandidateSchema.safeParse(entry);
        if (parsed.success && parsed.data.sourceId)
            out.push(parsed.data);
    }
    return out;
}
function formatMetricValue(value: unknown): string {
    return typeof value === 'number' && Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '—';
}
function metricLine(name: string, raw: unknown): string {
    if (!isRecord(raw))
        return `${name}: ${formatJson(raw)}`;
    const value = formatMetricValue(raw.value);
    const maximum = typeof raw.maximum === 'number' ? ` / ${formatMetricValue(raw.maximum)}` : '';
    const unit = typeof raw.unit === 'string' && raw.unit ? ` ${raw.unit}` : '';
    const ratio = typeof raw.ratio === 'number' ? `（${Math.round(raw.ratio * 100)}%）` : '';
    const availability = typeof raw.availability === 'string' ? raw.availability : 'unknown';
    const reason = typeof raw.reason === 'string' && raw.reason ? ` · ${raw.reason}` : '';
    return `${name}: ${value}${maximum}${unit}${ratio} · ${availability}${reason}`;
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
                    <Typography.Text strong title={item.nodeId || undefined}>{item.prefab || tr("\u672A\u77E5\u7269\u54C1")}</Typography.Text>
                    {item.name && item.name !== item.prefab ? (<Typography.Text type="secondary" title={item.nameSource || undefined}>{item.name}</Typography.Text>) : null}
                    {typeof item.count === 'number' ? <Tag color="blue">×{item.count}</Tag> : <Tag color="orange">{tr("\u6570\u91CF\u672A\u77E5")}</Tag>}
                    {item.containerKind ? <Tag>{item.containerKind}{typeof item.slotCount === 'number' ? ` ${item.slotCount}` : ''}</Tag> : null}
                    {item.warnings?.map((warning) => (<Tag key={warning} color="orange">{warning}</Tag>))}
                </Space>
            </div>
            {metricEntries.length > 0 ? (<Collapse size="small" ghost items={[
                {
                    key: 'metrics',
                    label: trTpl("\u9644\u52A0\u5C5E\u6027\uFF08{0}\uFF09", metricEntries.length),
                    children: (<ul className={styles.plainList}>
                            {metricEntries.map(([name, raw]) => (<li key={name}>{metricLine(name, raw)}</li>))}
                        </ul>),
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
    const [source, setSource] = useState<'auto' | 'live' | 'save'>('auto');
    const [sourceId, setSourceId] = useState('');
    const [session, setSession] = useState('');
    const queryOptions = useMemo(() => ({
        source,
        sourceId: sourceId.trim() || undefined,
        session: session.trim() || undefined,
    }), [source, sourceId, session]);
    const query = useQuery({
        queryKey: [...playerKeys.inventory(kuId, world ?? ''), source, sourceId.trim(), session.trim()],
        queryFn: ({ signal }) => fetchPlayerInventory(kuId, world, queryOptions, signal),
        staleTime: 5000,
    });
    const errorInfo = query.error ? describePlayerError(query.error, tr("\u8BFB\u53D6\u73A9\u5BB6\u80CC\u5305\u5931\u8D25")) : null;
    const errorCandidates = errorInfo ? extractCandidates(errorInfo.details) : [];
    const data = query.data;
    const equipment = data?.equipment ?? [];
    const inventory = data?.inventory ?? [];
    return (<div className={styles.tabStack}>
            <Card size="small" title={tr("\u88C5\u5907\u4E0E\u80CC\u5305")} extra={<Space size={6} wrap>
                    <Tag color={snapshot ? 'green' : 'default'}>{snapshot ? tr("\u5728\u7EBF") : tr("\u79BB\u7EBF")}</Tag>
                    <Select size="small" value={source} onChange={(value: 'auto' | 'live' | 'save') => {
            setSource(value);
            if (value !== 'save')
                setSourceId('');
        }} options={[
            { value: 'auto', label: tr("\u81EA\u52A8\uFF08\u5728\u7EBF\u4F18\u5148\uFF09") },
            { value: 'live', label: tr("\u4EC5\u5728\u7EBF\u5B9E\u65F6") },
            { value: 'save', label: tr("\u4EC5\u5B58\u6863\u5FEB\u7167") },
        ]} aria-label={tr("\u80CC\u5305\u6765\u6E90")}/>
                    <Button size="small" icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{tr("\u5237\u65B0")}</Button>
                </Space>}>
                <div className={styles.tabStack}>
                    <Space size={8} wrap>
                        <Input size="small" value={session} onChange={(event) => setSession(event.target.value)} placeholder={tr("\u5B58\u6863\u4F1A\u8BDD ID\uFF08\u53EF\u9009\uFF09")} aria-label={tr("\u5B58\u6863\u4F1A\u8BDD ID")} className={styles.worldSelect}/>
                        <Input size="small" value={sourceId} onChange={(event) => setSourceId(event.target.value)} placeholder={tr("\u5B58\u6863\u6765\u6E90 ID\uFF08\u53EF\u9009\uFF09")} aria-label={tr("\u5B58\u6863\u6765\u6E90 ID")} className={styles.worldSelect}/>
                    </Space>

                    {query.isLoading && !data ? (<StateView status="loading" rows={5} compact/>) : query.isError && !data ? (<div className={styles.tabStack}>
                            {errorCandidates.length > 0 ? (<Alert type="warning" showIcon title={tr("\u5B58\u5728\u591A\u4E2A\u5B58\u6863\u6765\u6E90")} description={<Space wrap size={6}>
                                        {errorCandidates.map((candidate) => (<Button key={candidate.sourceId} size="small" onClick={() => {
                    setSource('save');
                    setSourceId(candidate.sourceId);
                }}>{[candidate.worldName || candidate.worldId || candidate.sessionId, candidate.sessionId, candidate.fileModifiedAt ? formatDateTime(candidate.fileModifiedAt) : ''].filter(Boolean).join(' · ')}</Button>))}
                                    </Space>}/>) : null}
                            <StateView status="error" title={tr("\u8BFB\u53D6\u80CC\u5305\u5931\u8D25")} description={errorInfo?.message} requestId={errorInfo?.requestId} onRetry={() => void query.refetch()}/>
                        </div>) : data ? (<div className={styles.tabStack}>
                            {query.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u5931\u8D25")} description={errorInfo?.message}/>) : null}
                            <Space size={6} wrap>
                                <Tag color="purple">{tr("\u6765\u6E90\uFF1A")}{data.source || '—'}</Tag>
                                <Tag color={data.status === 'partial' ? 'orange' : 'green'}>{data.status || tr("\u5B8C\u6574")}</Tag>
                                {data.partial ? <Tag color="orange">{tr("\u90E8\u5206\u89E3\u6790")}</Tag> : null}
                                {data.empty ? <Tag>{tr("\u7A7A\u80CC\u5305")}</Tag> : null}
                                {data.coverage ? <Tag>{data.coverage}</Tag> : null}
                                <Tag>{tr("\u4E16\u754C\uFF1A")}{data.worldUuid || '—'}</Tag>
                                {typeof data.slotCount === 'number' ? <Tag>{tr("\u69FD\u4F4D\uFF1A")}{data.slotCount}</Tag> : null}
                                {data.character ? <PrefabTag prefab={data.character} prefix={tr("\u89D2\u8272\uFF1A")}/> : null}
                            </Space>
                            <Typography.Text type="secondary">
                                {tr("\u91C7\u96C6\u65F6\u95F4\uFF1A")}{formatDateTime(data.capturedAt, tr("\u672A\u77E5"))}
                                {data.fileModifiedAt ? trTpl(" \u00B7 \u6587\u4EF6\u4FEE\u6539\uFF1A{0}", formatDateTime(data.fileModifiedAt)) : ''}
                                {data.timeSource ? trTpl(" \u00B7 \u65F6\u95F4\u6765\u6E90\uFF1A{0}", data.timeSource) : ''}
                                {data.sourceId ? trTpl(" \u00B7 \u6765\u6E90 ID\uFF1A{0}", data.sourceId) : ''}
                                {data.fileName ? trTpl(" \u00B7 \u6587\u4EF6\uFF1A{0}", data.fileName) : ''}
                                {data.sessionId ? trTpl(" \u00B7 \u4F1A\u8BDD\uFF1A{0}", data.sessionId) : ''}
                            </Typography.Text>

                            {data.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u89E3\u6790\u63D0\u793A")} description={<ul className={styles.plainList}>
                                        {data.warnings.map((warning, index) => (<li key={`${warning}-${index}`}>{warning}</li>))}
                                    </ul>}/>) : null}
                            {data.limitsReached.length > 0 ? (<Alert type="warning" showIcon title={tr("\u89E3\u6790\u9650\u5236")} description={data.limitsReached.join('、')}/>) : null}
                            {data.candidates.length > 0 && source === 'save' ? (<Space size={6} wrap>
                                    {data.candidates.map((candidate) => (<Button key={candidate.sourceId} size="small" type={candidate.sourceId === data.sourceId ? 'primary' : 'default'} onClick={() => setSourceId(candidate.sourceId)}>
                                            {[candidate.worldName || candidate.worldId, candidate.sessionId, candidate.fileModifiedAt ? formatDateTime(candidate.fileModifiedAt) : ''].filter(Boolean).join(' · ')}
                                        </Button>))}
                                </Space>) : null}

                            {data.empty ? (<Alert type="info" showIcon title={tr("\u80CC\u5305\u4E3A\u7A7A")} description={tr("\u5F53\u524D\u6765\u6E90\u672A\u8BFB\u53D6\u5230\u88C5\u5907\u3001\u7269\u54C1\u680F\u6216\u624B\u6301\u7269\u54C1\u3002")}/>) : null}

                            <div>
                                <Typography.Text strong>{tr("\u88C5\u5907\u680F")}</Typography.Text>
                                <div className={styles.inventorySection}>
                                    <InventoryItemList items={equipment} emptyText={tr("\u672A\u8BFB\u53D6\u5230\u88C5\u5907\u3002")}/>
                                </div>
                            </div>
                            <div>
                                <Typography.Text strong>{tr("\u7269\u54C1\u680F\u4E0E\u5BB9\u5668")}</Typography.Text>
                                <div className={styles.inventorySection}>
                                    <InventoryItemList items={inventory} emptyText={tr("\u672A\u8BFB\u53D6\u5230\u7269\u54C1\u3002")}/>
                                </div>
                            </div>
                            {data.activeItem ? (<div>
                                    <Typography.Text strong>{tr("\u5F53\u524D\u624B\u6301")}</Typography.Text>
                                    <div className={styles.inventorySection}>
                                        <InventoryItemCard item={data.activeItem}/>
                                    </div>
                                </div>) : null}
                        </div>) : (<StateView status="empty" title={tr("\u6682\u65E0\u80CC\u5305\u5FEB\u7167")}/>)}
                </div>
            </Card>
        </div>);
}
