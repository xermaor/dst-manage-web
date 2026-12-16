import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Collapse, Descriptions, Input, Select, Space, Tag, Typography, } from 'antd';
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import AreaTabs from '../../shared/ui/AreaTabs';
import StateView from '../../shared/ui/StateView';
import { workspaceLinks } from '../../shared/workspace/links';
import { useWorkspace } from '../../app/providers/WorkspaceProvider';
import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import { formatDateTime, flattenOnlinePlayers, formatJson } from '../../entities/player/helpers';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import { fetchOnlinePlayers, playerKeys } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
interface InventoryItemView {
    slot: string;
    prefab: string;
    name: string;
    count: number;
    metrics: Record<string, unknown>;
    contents: InventoryItemView[];
}
interface InventorySnapshotView {
    kuId: string;
    worldUuid: string;
    capturedAt: string;
    levelName: string;
    sessionId: string;
    fileName: string;
    character: string;
    equipment: InventoryItemView[];
    inventory: InventoryItemView[];
    activeItem: InventoryItemView | null;
    warnings: string[];
    partial: boolean;
    source: string;
}
function stringValue(value: unknown, fallback = ''): string {
    if (typeof value === 'string')
        return value;
    if (typeof value === 'number' && Number.isFinite(value))
        return String(value);
    return fallback;
}
function numberValue(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed))
            return parsed;
    }
    return 0;
}
function booleanValue(value: unknown): boolean {
    return value === true || value === 'true' || value === 1;
}
function normalizeInventoryItem(raw: unknown): InventoryItemView | null {
    if (!isRecord(raw))
        return null;
    const prefab = stringValue(raw.prefab ?? raw.prefabName ?? raw.item ?? raw.itemPrefab);
    const slot = stringValue(raw.slot ?? raw.slotName ?? raw.slotId);
    if (!prefab && !slot && !isRecord(raw.metrics) && !Array.isArray(raw.contents)) {
        return null;
    }
    const contentsSource = raw.contents ?? raw.items ?? raw.children;
    const contents = Array.isArray(contentsSource)
        ? contentsSource
            .map((child) => normalizeInventoryItem(child))
            .filter((child): child is InventoryItemView => child !== null)
        : [];
    return {
        slot,
        prefab,
        name: stringValue(raw.name ?? raw.displayName),
        count: numberValue(raw.count ?? raw.amount ?? raw.stack),
        metrics: isRecord(raw.metrics) ? raw.metrics : {},
        contents,
    };
}
function normalizeItemList(raw: unknown): InventoryItemView[] {
    if (Array.isArray(raw)) {
        return raw
            .map((item) => normalizeInventoryItem(item))
            .filter((item): item is InventoryItemView => item !== null);
    }
    if (!isRecord(raw))
        return [];
    // Some snapshots group items by slot/container key instead of an array.
    const items: InventoryItemView[] = [];
    for (const [key, value] of Object.entries(raw)) {
        if (!isRecord(value))
            continue;
        const normalized = normalizeInventoryItem({ slot: key, ...value });
        if (normalized)
            items.push(normalized);
    }
    return items;
}
function normalizeInventorySnapshot(raw: unknown): InventorySnapshotView {
    const root = isRecord(raw) ? raw : {};
    const sourceRecord = isRecord(root.data)
        ? root.data
        : isRecord(root.snapshot)
            ? root.snapshot
            : root;
    const warningsSource = sourceRecord.warnings;
    const warnings = Array.isArray(warningsSource)
        ? warningsSource.map((item) => stringValue(item)).filter(Boolean)
        : typeof warningsSource === 'string' && warningsSource
            ? [warningsSource]
            : [];
    return {
        kuId: stringValue(sourceRecord.kuId ?? sourceRecord.playerId ?? sourceRecord.player_id),
        worldUuid: stringValue(sourceRecord.worldUuid ?? sourceRecord.world_uuid),
        capturedAt: stringValue(sourceRecord.capturedAt ?? sourceRecord.captured_at ?? sourceRecord.time ?? sourceRecord.timestamp),
        levelName: stringValue(sourceRecord.levelName ?? sourceRecord.level_name),
        sessionId: stringValue(sourceRecord.sessionId ?? sourceRecord.session_id),
        fileName: stringValue(sourceRecord.fileName ?? sourceRecord.file_name),
        character: stringValue(sourceRecord.character),
        equipment: normalizeItemList(sourceRecord.equipment ?? sourceRecord.equip),
        inventory: normalizeItemList(sourceRecord.inventory ?? sourceRecord.items),
        activeItem: normalizeInventoryItem(sourceRecord.activeItem ?? sourceRecord.active_item ?? sourceRecord.active),
        warnings,
        partial: booleanValue(sourceRecord.partial),
        source: stringValue(sourceRecord.source),
    };
}
function InventoryItemCard({ item, depth = 0 }: {
    item: InventoryItemView;
    depth?: number;
}) {
    const metricEntries = Object.entries(item.metrics ?? {});
    return (<div className={styles.inventoryItem} data-depth={depth}>
            <div className={styles.inventoryItemHead}>
                <Space size={6} wrap>
                    {item.slot ? <Tag>{item.slot}</Tag> : null}
                    <Typography.Text strong>{item.prefab || tr("\u672A\u77E5\u7269\u54C1")}</Typography.Text>
                    {item.name && item.name !== item.prefab ? (<Typography.Text type="secondary">{item.name}</Typography.Text>) : null}
                    <Tag color="blue">×{item.count > 0 ? item.count : 1}</Tag>
                </Space>
            </div>
            {metricEntries.length > 0 ? (<Collapse size="small" ghost items={[
                {
                    key: 'metrics',
                    label: trTpl("\u9644\u52A0\u5C5E\u6027\uFF08{0}\uFF09", metricEntries.length),
                    children: <pre className={styles.jsonBlock}>{formatJson(item.metrics)}</pre>,
                },
            ]}/>) : null}
            {item.contents.length > 0 ? (<div className={styles.inventoryNested}>
                    {item.contents.map((child, index) => (<InventoryItemCard key={`${child.slot}-${child.prefab}-${index}`} item={child} depth={depth + 1}/>))}
                </div>) : null}
        </div>);
}
function InventoryItemList({ items, emptyText, }: {
    items: readonly InventoryItemView[];
    emptyText: string;
}) {
    if (items.length === 0) {
        return <Typography.Text type="secondary">{emptyText}</Typography.Text>;
    }
    return (<div className={styles.inventoryList}>
            {items.map((item, index) => (<InventoryItemCard key={`${item.slot}-${item.prefab}-${index}`} item={item}/>))}
        </div>);
}
interface SubmittedQuery {
    kuId: string;
    world: string | undefined;
}
export default function InventoryPage() {
    const [searchParams] = useSearchParams();
    const { currentWorld } = useWorkspace();
    const requestedWorld = searchParams.get('world')?.trim();
    const initialWorld = requestedWorld || currentWorld?.uuid || 'all';
    const initialPlayer = (searchParams.get('player') ?? searchParams.get('kuId') ?? '').trim();
    const [worldFilter, setWorldFilter] = useState(initialWorld);
    const [kuIdInput, setKuIdInput] = useState(initialPlayer);
    const [inputError, setInputError] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState<SubmittedQuery | null>(() => initialPlayer
        ? {
            kuId: initialPlayer,
            world: initialWorld && initialWorld !== 'all' ? initialWorld : undefined,
        }
        : null);
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 30000,
        retry: false,
    });
    const onlineQuery = useQuery({
        queryKey: playerKeys.online(worldFilter),
        queryFn: ({ signal }) => fetchOnlinePlayers(worldFilter, signal),
        staleTime: 5000,
        retry: false,
    });
    const onlinePlayers = useMemo(() => flattenOnlinePlayers(onlineQuery.data ?? { worlds: [], errors: [], requestedAt: '' }), [onlineQuery.data]);
    const worldOptions = useMemo(() => {
        const worlds = worldsQuery.data ?? [];
        const options = [
            { value: 'all', label: tr("\u5168\u90E8\u4E16\u754C\uFF08\u9ED8\u8BA4\u4E3B\u4E16\u754C\u5B58\u6863\uFF09") },
            ...worlds.map((world) => ({
                value: world.uuid,
                label: world.name ? `${world.name} (${world.uuid})` : world.uuid,
            })),
        ];
        if (worldFilter !== 'all' && !options.some((option) => option.value === worldFilter)) {
            options.push({ value: worldFilter, label: worldFilter });
        }
        return options;
    }, [worldsQuery.data, worldFilter]);
    const playerOptions = useMemo(() => onlinePlayers.map((player) => ({
        value: player.kuId,
        label: `${player.name || tr("\u672A\u77E5\u73A9\u5BB6")} (${player.kuId})${player.worldUuid ? ` · ${player.worldUuid}` : ''}`,
        disabled: !player.kuId,
    })), [onlinePlayers]);
    const inventoryQuery = useQuery({
        queryKey: playerKeys.inventory(submitted?.kuId ?? '', submitted?.world ?? ''),
        queryFn: async ({ signal }) => {
            if (!submitted)
                throw new Error(tr("\u7F3A\u5C11\u67E5\u8BE2\u53C2\u6570"));
            const raw = await api.get<unknown>(`/api/v2/players/${encodeURIComponent(submitted.kuId)}/inventory`, {
                query: submitted.world ? { world: submitted.world } : undefined,
                signal,
            });
            return normalizeInventorySnapshot(raw);
        },
        enabled: Boolean(submitted?.kuId),
        staleTime: 5000,
        retry: false,
    });
    const errorInfo = describePlayerError(inventoryQuery.error, tr("\u8BFB\u53D6\u5B58\u6863\u80CC\u5305\u5931\u8D25"));
    const snapshot = inventoryQuery.data;
    const handleSearch = () => {
        const kuId = kuIdInput.trim();
        if (!kuId) {
            setInputError(tr("\u8BF7\u8F93\u5165\u6216\u9009\u62E9\u73A9\u5BB6 KuID"));
            return;
        }
        setInputError(null);
        setSubmitted({
            kuId,
            world: worldFilter && worldFilter !== 'all' ? worldFilter : undefined,
        });
    };
    const handleSelectPlayer = (kuId: string | undefined) => {
        setKuIdInput(kuId ?? '');
        if (inputError)
            setInputError(null);
    };
    const onlineError = onlineQuery.isError
        ? describePlayerError(onlineQuery.error, tr("\u52A0\u8F7D\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25")).message
        : null;
    const emptyItems = snapshot
        ? snapshot.equipment.length === 0 && snapshot.inventory.length === 0 && !snapshot.activeItem
        : false;
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5B58\u6863\u80CC\u5305\u5FEB\u7167")} description={tr("\u53EA\u8BFB\u89E3\u6790\u73A9\u5BB6\u6700\u8FD1\u5B58\u6863\u4E2D\u7684\u88C5\u5907\u3001\u7269\u54C1\u680F\u4E0E\u5BB9\u5668\u5185\u5BB9\uFF0C\u4E0D\u4F1A\u4FEE\u6539\u4EFB\u4F55\u5B58\u6863\u6587\u4EF6\u3002")} actions={<Space wrap size={8}>
                        <Button icon={<ReloadOutlined />} loading={inventoryQuery.isFetching} disabled={!submitted} onClick={() => void inventoryQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                        <Link to="/players">
                            <Button type="primary">{tr("\u524D\u5F80\u73A9\u5BB6\u4E2D\u5FC3")}</Button>
                        </Link>
                    </Space>}/>

            <AreaTabs activeKey="inventory" items={[
                { key: 'center', label: tr("\u73A9\u5BB6\u4E2D\u5FC3"), to: workspaceLinks.players(initialWorld !== 'all' ? initialWorld : currentWorld?.uuid) },
                { key: 'live', label: tr("\u5B9E\u65F6\u73A9\u5BB6"), to: workspaceLinks.monitorPlayers() },
                { key: 'logs', label: tr("\u73A9\u5BB6\u65E5\u5FD7"), to: workspaceLinks.playerLogs() },
                { key: 'inventory', label: tr("\u80CC\u5305\u5FEB\u7167"), to: workspaceLinks.inventory(initialWorld !== 'all' ? initialWorld : undefined) },
            ]}/>

            <Alert type="info" showIcon title={tr("\u5B58\u6863\u53EA\u8BFB\u5FEB\u7167")} description={tr("\u672C\u9875\u6570\u636E\u6765\u81EA\u73A9\u5BB6\u5B58\u6863\u6587\u4EF6\u5FEB\u7167\uFF0C\u5E76\u975E\u5B9E\u65F6\u5728\u7EBF\u72B6\u6001\uFF1B\u5982\u9700\u67E5\u770B\u5B9E\u65F6\u88C5\u5907/\u80CC\u5305\uFF0C\u8BF7\u5728\u73A9\u5BB6\u4E2D\u5FC3\u6253\u5F00\u5728\u7EBF\u73A9\u5BB6\u8BE6\u60C5\u3002")}/>

            <Card size="small">
                <div className={styles.tabStack}>
                    <Space wrap size={8} className={styles.fullWidth}>
                        <Select className={styles.worldSelect} value={worldFilter} loading={worldsQuery.isLoading} onChange={(value) => setWorldFilter(value)} options={worldOptions} placeholder={tr("\u9009\u62E9\u4E16\u754C")} aria-label={tr("\u9009\u62E9\u4E16\u754C")}/>
                        <Select className={styles.worldSelect} value={playerOptions.some((option) => option.value === kuIdInput) ? kuIdInput : undefined} allowClear showSearch optionFilterProp="label" loading={onlineQuery.isFetching} onChange={handleSelectPlayer} options={playerOptions} placeholder={onlineQuery.isFetching ? tr("\u52A0\u8F7D\u5728\u7EBF\u73A9\u5BB6\u2026") : tr("\u4ECE\u5F53\u524D\u5728\u7EBF\u73A9\u5BB6\u9009\u62E9\uFF08\u53EF\u9009\uFF09")} notFoundContent={onlineError ?? tr("\u5F53\u524D\u4E16\u754C\u6682\u65E0\u5728\u7EBF\u73A9\u5BB6\uFF0C\u53EF\u624B\u52A8\u8F93\u5165 KuID")} aria-label={tr("\u9009\u62E9\u5728\u7EBF\u73A9\u5BB6")}/>
                        <Input className={styles.filterSearch} value={kuIdInput} onChange={(event) => {
            setKuIdInput(event.target.value);
            if (inputError)
                setInputError(null);
        }} onPressEnter={handleSearch} placeholder={tr("\u6216\u624B\u52A8\u8F93\u5165\u73A9\u5BB6 KuID\uFF0C\u4F8B\u5982 KU_xxxx")} allowClear status={inputError ? 'error' : undefined} aria-label={tr("\u73A9\u5BB6 KuID")}/>
                        <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>{tr("\u67E5\u8BE2")}</Button>
                    </Space>
                    {inputError ? <div className={styles.fieldError}>{inputError}</div> : null}
                    {onlineError ? (<Typography.Text type="warning">{tr("\u5728\u7EBF\u73A9\u5BB6\u5217\u8868\u52A0\u8F7D\u5931\u8D25\uFF08")}{onlineError}{tr("\uFF09\uFF0C\u4ECD\u53EF\u624B\u52A8\u8F93\u5165 KuID \u67E5\u8BE2\u3002")}</Typography.Text>) : null}
                </div>
            </Card>

            {!submitted ? (<Card>
                    <StateView status="empty" title={tr("\u9009\u62E9\u4E16\u754C\u4E0E\u73A9\u5BB6\u540E\u67E5\u8BE2")} description={tr("\u4ECE\u4E16\u754C\u5217\u8868\u9009\u62E9\u4E16\u754C\uFF0C\u518D\u9009\u62E9\u5728\u7EBF\u73A9\u5BB6\u6216\u624B\u52A8\u8F93\u5165 KuID\uFF0C\u5373\u53EF\u8BFB\u53D6\u8BE5\u73A9\u5BB6\u6700\u8FD1\u5B58\u6863\u4E2D\u7684\u88C5\u5907\u4E0E\u7269\u54C1\u680F\u5FEB\u7167\u3002")} action={<Space wrap>
                                <Button onClick={() => void onlineQuery.refetch()}>{tr("\u5237\u65B0\u5728\u7EBF\u73A9\u5BB6")}</Button>
                                <Link to="/players">
                                    <Button type="link">{tr("\u524D\u5F80\u73A9\u5BB6\u4E2D\u5FC3")}</Button>
                                </Link>
                            </Space>}/>
                </Card>) : inventoryQuery.isLoading && !snapshot ? (<StateView status="loading" rows={6}/>) : inventoryQuery.isError && !snapshot ? (<StateView status="error" title={tr("\u8BFB\u53D6\u5B58\u6863\u80CC\u5305\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                            <span>{errorInfo.message}</span>
                            <Typography.Text type="secondary">{tr("\u8BF7\u786E\u8BA4\u73A9\u5BB6 KuID \u6B63\u786E\u3001\u8BE5\u73A9\u5BB6\u5728\u6240\u9009\u4E16\u754C\u5B58\u5728\u5B58\u6863\uFF0C\u4E14\u4E16\u754C\u5B58\u6863\u5DF2\u751F\u6210\u3002")}</Typography.Text>
                        </Space>} requestId={errorInfo.requestId} onRetry={() => void inventoryQuery.refetch()}/>) : snapshot ? (<>
                    {inventoryQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u5B58\u6863\u5FEB\u7167\u5931\u8D25")} description={errorInfo.message}/>) : null}
                    {snapshot.partial ? (<Alert type="warning" showIcon title={tr("\u5FEB\u7167\u89E3\u6790\u4E0D\u5B8C\u6574")} description={tr("\u90E8\u5206\u7269\u54C1\u6216\u5BB9\u5668\u5185\u5BB9\u672A\u80FD\u5B8C\u6574\u89E3\u6790\uFF0C\u4E0B\u65B9\u6570\u636E\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002")}/>) : null}
                    {snapshot.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u89E3\u6790\u63D0\u793A")} description={<Space orientation="vertical" size={2}>
                                    {snapshot.warnings.map((warning, index) => (<span key={`${warning}-${index}`}>• {warning}</span>))}
                                </Space>}/>) : null}
                    {emptyItems ? (<Alert type="info" showIcon title={tr("\u672A\u89E3\u6790\u5230\u88C5\u5907\u6216\u7269\u54C1\u680F\u6570\u636E")} description={tr("\u53EF\u80FD\u8BE5\u73A9\u5BB6\u5C1A\u672A\u5728\u5B58\u6863\u4E2D\u521B\u5EFA\u89D2\u8272\u3001\u5B58\u6863\u5FEB\u7167\u5C1A\u672A\u751F\u6210\uFF0C\u6216\u6240\u9009\u4E16\u754C\u6CA1\u6709\u8BE5\u73A9\u5BB6\u7684\u5B58\u6863\u6587\u4EF6\u3002\u8BF7\u5C1D\u8BD5\u5207\u6362\u4E16\u754C\u6216\u7A0D\u540E\u91CD\u8BD5\u3002")}/>) : null}

                    <Card size="small" title={tr("\u5FEB\u7167\u4FE1\u606F")} extra={<Tag color="blue">{tr("\u5B58\u6863\u53EA\u8BFB\u5FEB\u7167")}</Tag>}>
                        <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 3 }} items={[
                {
                    key: 'kuId',
                    label: tr("\u73A9\u5BB6 KuID"),
                    children: (<Typography.Text code copyable={{ text: snapshot.kuId || submitted.kuId }}>
                                            {snapshot.kuId || submitted.kuId}
                                        </Typography.Text>),
                },
                {
                    key: 'character',
                    label: tr("\u89D2\u8272"),
                    children: snapshot.character || '—',
                },
                {
                    key: 'world',
                    label: tr("\u4E16\u754C"),
                    children: snapshot.levelName ||
                        snapshot.worldUuid ||
                        submitted.world || tr("\u9ED8\u8BA4\u4E3B\u4E16\u754C"),
                },
                {
                    key: 'capturedAt',
                    label: tr("\u5FEB\u7167\u65F6\u95F4"),
                    children: formatDateTime(snapshot.capturedAt),
                },
                {
                    key: 'sessionId',
                    label: tr("\u5B58\u6863\u4F1A\u8BDD"),
                    children: snapshot.sessionId || '—',
                },
                {
                    key: 'fileName',
                    label: tr("\u5B58\u6863\u6587\u4EF6"),
                    children: snapshot.fileName ? (<Typography.Text className={styles.monoSmall}>{snapshot.fileName}</Typography.Text>) : '—',
                },
                {
                    key: 'source',
                    label: tr("\u6765\u6E90"),
                    children: (<Space size={6} wrap>
                                            <Tag color="blue">{tr("\u5B58\u6863\u53EA\u8BFB\u5FEB\u7167")}</Tag>
                                            {snapshot.source && snapshot.source !== tr("\u5B58\u6863\u53EA\u8BFB\u5FEB\u7167") ? (<Tag>{snapshot.source}</Tag>) : null}
                                            {snapshot.partial ? <Tag color="orange">{tr("\u90E8\u5206\u89E3\u6790")}</Tag> : null}
                                        </Space>),
                },
            ]}/>
                    </Card>

                    {snapshot.activeItem ? (<Card size="small" title={tr("\u5F53\u524D\u9009\u4E2D\u7269\u54C1")}>
                            <div className={styles.inventoryList}>
                                <InventoryItemCard item={snapshot.activeItem}/>
                            </div>
                        </Card>) : null}

                    <Card size="small" title={tr("\u88C5\u5907")} extra={<Tag>{snapshot.equipment.length}{tr("\u4EF6")}</Tag>}>
                        <InventoryItemList items={snapshot.equipment} emptyText={tr("\u672A\u89E3\u6790\u5230\u88C5\u5907\u6570\u636E\u3002")}/>
                    </Card>

                    <Card size="small" title={tr("\u7269\u54C1\u680F")} extra={<Tag>{snapshot.inventory.length}{tr("\u4EF6")}</Tag>}>
                        <InventoryItemList items={snapshot.inventory} emptyText={tr("\u672A\u89E3\u6790\u5230\u7269\u54C1\u680F\u7269\u54C1\u3002")}/>
                    </Card>
                </>) : null}
        </div>);
}
