import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Descriptions, Input, Select, Space, Tag, Typography, } from 'antd';
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import PrefabIcon from '../../shared/ui/PrefabIcon';
import PrefabTag from '../../shared/ui/PrefabTag';
import { workspaceLinks } from '../../shared/workspace/links';
import { playerLink, usePlayerScope, type PlayerScope } from './usePlayerScope';
import { useOnlineTargets } from './useOnlineTargets';
import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import { formatDateTime, formatJson } from '../../entities/player/helpers';
import { playerKeys } from './api';
import { describePlayerError } from './errors';
import styles from './PlayersPage.module.css';
interface InventoryItemView {
    nodeId: string;
    slot: string;
    prefab: string;
    name: string;
    nameSource: string;
    count: number | null;
    metrics: Record<string, unknown>;
    contents: InventoryItemView[];
    containerKind: string;
    slotCount: number | null;
    warnings: string[];
}
interface InventoryCandidateView {
    sourceId: string;
    worldId: string;
    worldName: string;
    sessionId: string;
    fileModifiedAt: string;
}
interface InventorySnapshotView {
    kuId: string;
    worldUuid: string;
    sourceId: string;
    capturedAt: string;
    fileModifiedAt: string;
    timeSource: string;
    levelName: string;
    sessionId: string;
    fileName: string;
    character: string;
    status: string;
    coverage: string;
    empty: boolean;
    slotCount: number | null;
    equipment: InventoryItemView[];
    inventory: InventoryItemView[];
    activeItem: InventoryItemView | null;
    warnings: string[];
    limitsReached: string[];
    candidates: InventoryCandidateView[];
    partial: boolean;
    source: string;
}
function nullableNumberValue(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed))
            return parsed;
    }
    return null;
}
function stringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.map((entry) => stringValue(entry)).filter(Boolean) : [];
}
function extractInventoryCandidates(details: unknown): InventoryCandidateView[] {
    if (!isRecord(details) || !Array.isArray(details.candidates))
        return [];
    const out: InventoryCandidateView[] = [];
    for (const entry of details.candidates) {
        if (!isRecord(entry))
            continue;
        const sourceId = stringValue(entry.sourceId);
        if (!sourceId)
            continue;
        out.push({
            sourceId,
            worldId: stringValue(entry.worldId),
            worldName: stringValue(entry.worldName),
            sessionId: stringValue(entry.sessionId),
            fileModifiedAt: stringValue(entry.fileModifiedAt),
        });
    }
    return out;
}
function metricLine(name: string, raw: unknown): string {
    if (!isRecord(raw))
        return `${name}: ${formatJson(raw)}`;
    const format = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? String(Math.round(value * 100) / 100) : '—';
    const value = format(raw.value);
    const maximum = typeof raw.maximum === 'number' ? ` / ${format(raw.maximum)}` : '';
    const unit = typeof raw.unit === 'string' && raw.unit ? ` ${raw.unit}` : '';
    const ratio = typeof raw.ratio === 'number' ? `（${Math.round(raw.ratio * 100)}%）` : '';
    const availability = typeof raw.availability === 'string' ? raw.availability : 'unknown';
    const reason = typeof raw.reason === 'string' && raw.reason ? ` · ${raw.reason}` : '';
    return `${name}: ${value}${maximum}${unit}${ratio} · ${availability}${reason}`;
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
    const countSource = raw.count ?? raw.amount ?? raw.stack;
    return {
        nodeId: stringValue(raw.nodeId),
        slot,
        prefab,
        name: stringValue(raw.name ?? raw.displayName),
        nameSource: stringValue(raw.nameSource),
        count: countSource === null || countSource === undefined ? null : nullableNumberValue(countSource),
        metrics: isRecord(raw.metrics) ? raw.metrics : {},
        contents,
        containerKind: stringValue(raw.containerKind),
        slotCount: nullableNumberValue(raw.slotCount),
        warnings: stringArray(raw.warnings),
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
    const candidateSource = sourceRecord.candidates;
    const candidates: InventoryCandidateView[] = Array.isArray(candidateSource)
        ? candidateSource.flatMap((entry) => {
            if (!isRecord(entry))
                return [];
            const sourceId = stringValue(entry.sourceId);
            return sourceId ? [{
                sourceId,
                worldId: stringValue(entry.worldId),
                worldName: stringValue(entry.worldName),
                sessionId: stringValue(entry.sessionId),
                fileModifiedAt: stringValue(entry.fileModifiedAt),
            }] : [];
        })
        : [];
    return {
        kuId: stringValue(sourceRecord.kuId ?? sourceRecord.playerId ?? sourceRecord.player_id),
        worldUuid: stringValue(sourceRecord.worldUuid ?? sourceRecord.world_uuid),
        sourceId: stringValue(sourceRecord.sourceId),
        capturedAt: stringValue(sourceRecord.capturedAt ?? sourceRecord.captured_at ?? sourceRecord.time ?? sourceRecord.timestamp),
        fileModifiedAt: stringValue(sourceRecord.fileModifiedAt),
        timeSource: stringValue(sourceRecord.timeSource),
        levelName: stringValue(sourceRecord.levelName ?? sourceRecord.level_name),
        sessionId: stringValue(sourceRecord.sessionId ?? sourceRecord.session_id),
        fileName: stringValue(sourceRecord.fileName ?? sourceRecord.file_name),
        character: stringValue(sourceRecord.character),
        status: stringValue(sourceRecord.status, 'complete'),
        coverage: stringValue(sourceRecord.coverage),
        empty: booleanValue(sourceRecord.empty),
        slotCount: nullableNumberValue(sourceRecord.slotCount),
        equipment: normalizeItemList(sourceRecord.equipment ?? sourceRecord.equip),
        inventory: normalizeItemList(sourceRecord.inventory ?? sourceRecord.items),
        activeItem: normalizeInventoryItem(sourceRecord.activeItem ?? sourceRecord.active_item ?? sourceRecord.active),
        warnings,
        limitsReached: stringArray(sourceRecord.limitsReached),
        candidates,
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
                <Space size={6} wrap align="center">
                    {item.slot ? <Tag>{item.slot}</Tag> : null}
                    <PrefabIcon prefab={item.prefab} size={28}/>
                    <Typography.Text strong>{item.prefab || tr("\u672A\u77E5\u7269\u54C1")}</Typography.Text>
                    {item.name && item.name !== item.prefab ? (<Typography.Text type="secondary">{item.name}</Typography.Text>) : null}
                    {typeof item.count === 'number' ? <Tag color="blue">×{item.count}</Tag> : <Tag color="orange">{tr("\u6570\u91CF\u672A\u77E5")}</Tag>}
                    {item.containerKind ? <Tag>{item.containerKind}{typeof item.slotCount === 'number' ? ` ${item.slotCount}` : ''}</Tag> : null}
                    {item.warnings.map((warning) => (<Tag key={warning} color="orange">{warning}</Tag>))}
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
export default function InventoryPage() {
    const scope = usePlayerScope();
    if (scope.pending)
        return <StateView status="loading" rows={6}/>;
    return <InventorySnapshot key={`${scope.worldFilter}:${scope.kuId}`} scope={scope}/>;
}
function InventorySnapshot({ scope }: { scope: PlayerScope }) {
    const { worldFilter, kuId, worlds, loading, setTarget } = scope;
    const [kuIdInput, setKuIdInput] = useState(kuId);
    const [inputError, setInputError] = useState<string | null>(null);
    const [source, setSource] = useState<'auto' | 'live' | 'save'>('auto');
    const [sourceId, setSourceId] = useState('');
    const [session, setSession] = useState('');
    const { onlineQuery, playerOptions, target } = useOnlineTargets(worldFilter, kuIdInput.trim());
    const submitted = kuId && kuIdInput.trim() === kuId
        ? { kuId, world: worldFilter === 'all' ? undefined : worldFilter }
        : null;
    const worldOptions = useMemo(() => {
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
    }, [worlds, worldFilter]);
    const inventoryQuery = useQuery({
        // This view normalizes nested items recursively; the detail drawer keeps raw contents.
        queryKey: [...playerKeys.inventory(submitted?.kuId ?? '', submitted?.world ?? ''), 'snapshot', source, sourceId.trim(), session.trim()],
        queryFn: async ({ signal }) => {
            if (!submitted)
                throw new Error(tr("\u7F3A\u5C11\u67E5\u8BE2\u53C2\u6570"));
            const query: Record<string, string> = {};
            if (submitted.world) query.world = submitted.world;
            if (source !== 'auto') query.source = source;
            if (sourceId.trim()) query.sourceId = sourceId.trim();
            if (session.trim()) query.session = session.trim();
            const raw = await api.get<unknown>(`/api/v2/players/${encodeURIComponent(submitted.kuId)}/inventory`, {
                query: Object.keys(query).length > 0 ? query : undefined,
                signal,
            });
            return normalizeInventorySnapshot(raw);
        },
        enabled: Boolean(submitted?.kuId),
        staleTime: 5000,
        retry: false,
    });
    const errorInfo = describePlayerError(inventoryQuery.error, tr("\u8BFB\u53D6\u73A9\u5BB6\u80CC\u5305\u5931\u8D25"));
    const errorCandidates = errorInfo ? extractInventoryCandidates(errorInfo.details) : [];
    const snapshot = inventoryQuery.data;
    const playerCenter = playerLink(workspaceLinks.players(undefined, submitted?.kuId), submitted?.world || snapshot?.worldUuid || worldFilter);
    const handleSearch = () => {
        const kuId = kuIdInput.trim();
        if (!kuId) {
            setInputError(tr("\u8BF7\u8F93\u5165\u6216\u9009\u62E9\u73A9\u5BB6 KuID"));
            return;
        }
        setInputError(null);
        setTarget(target?.player.worldUuid || worldFilter, kuId, 'player');
    };
    const handleSelectPlayer = (value: string | undefined) => {
        const player = playerOptions.find((option) => option.value === value)?.player;
        setKuIdInput(player?.kuId ?? '');
        setInputError(null);
        setTarget(player?.worldUuid || worldFilter, player?.kuId, 'player');
    };
    const onlineError = onlineQuery.isError
        ? describePlayerError(onlineQuery.error, tr("\u52A0\u8F7D\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25")).message
        : null;
    const emptyItems = snapshot
        ? snapshot.empty || (snapshot.equipment.length === 0 && snapshot.inventory.length === 0 && !snapshot.activeItem)
        : false;
    return (<div className={styles.page}>
            <PageHeader title={tr("\u88C5\u5907\u4E0E\u80CC\u5305\u5FEB\u7167")} description={tr("\u53EA\u8BFB\u83B7\u53D6\u73A9\u5BB6\u5728\u7EBF\u5B9E\u65F6\u6216\u6700\u8FD1\u5B58\u6863\u4E2D\u7684\u88C5\u5907\u3001\u7269\u54C1\u680F\u4E0E\u5BB9\u5668\u5185\u5BB9\uFF0C\u4E0D\u4F1A\u4FEE\u6539\u4EFB\u4F55\u5B58\u6863\u6587\u4EF6\u3002")} actions={<Space wrap size={8}>
                        <Button icon={<ReloadOutlined />} loading={inventoryQuery.isFetching} disabled={!submitted} onClick={() => void inventoryQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                        {submitted && target && (!snapshot?.worldUuid || snapshot.worldUuid === target.player.worldUuid) ? (
                            <Link to={workspaceLinks.tooManyItems(target.player.worldUuid, submitted.kuId)}><Button>{tr('物品助手')}</Button></Link>
                        ) : null}
                        <Link to={playerCenter}>
                            <Button type="primary">{tr("\u524D\u5F80\u73A9\u5BB6\u4E2D\u5FC3")}</Button>
                        </Link>
                    </Space>}/>

            <Alert type="info" showIcon title={tr("\u53EA\u8BFB\u80CC\u5305\u67E5\u8BE2")} description={tr("\u9ED8\u8BA4\u81EA\u52A8\uFF1A\u73A9\u5BB6\u5728\u7EBF\u65F6\u901A\u8FC7\u539F\u751F\u63A7\u5236\u53F0\u8BFB\u53D6\u5B9E\u65F6\u80CC\u5305\uFF0C\u79BB\u7EBF\u65F6\u56DE\u9000\u5230\u6700\u8FD1\u5B58\u6863\u5FEB\u7167\uFF1B\u4E5F\u53EF\u6307\u5B9A\u4EC5\u5728\u7EBF\u6216\u4EC5\u5B58\u6863\u3002")}/>

            <Card size="small">
                <div className={styles.tabStack}>
                    <Space wrap size={8} className={styles.fullWidth}>
                        <Select className={styles.worldSelect} value={worldFilter} loading={loading} onChange={(value) => setTarget(value)} options={worldOptions} placeholder={tr("\u9009\u62E9\u4E16\u754C")} aria-label={tr("\u9009\u62E9\u4E16\u754C")}/>
                        <Select className={styles.worldSelect} value={source} onChange={(value: 'auto' | 'live' | 'save') => {
            setSource(value);
            if (value !== 'save')
                setSourceId('');
        }} options={[
            { value: 'auto', label: tr("\u81EA\u52A8\uFF08\u5728\u7EBF\u4F18\u5148\uFF09") },
            { value: 'live', label: tr("\u4EC5\u5728\u7EBF\u5B9E\u65F6") },
            { value: 'save', label: tr("\u4EC5\u5B58\u6863\u5FEB\u7167") },
        ]} aria-label={tr("\u80CC\u5305\u6765\u6E90")}/>
                        <Input className={styles.worldSelect} value={session} onChange={(event) => setSession(event.target.value)} placeholder={tr("\u5B58\u6863\u4F1A\u8BDD ID\uFF08\u53EF\u9009\uFF09")} aria-label={tr("\u5B58\u6863\u4F1A\u8BDD ID")}/>
                        <Input className={styles.worldSelect} value={sourceId} onChange={(event) => setSourceId(event.target.value)} placeholder={tr("\u5B58\u6863\u6765\u6E90 ID\uFF08\u53EF\u9009\uFF09")} aria-label={tr("\u5B58\u6863\u6765\u6E90 ID")}/>
                        <Select className={styles.worldSelect} value={target?.value} allowClear showSearch optionFilterProp="label" loading={onlineQuery.isFetching} onChange={handleSelectPlayer} options={playerOptions} placeholder={onlineQuery.isFetching ? tr("\u52A0\u8F7D\u5728\u7EBF\u73A9\u5BB6\u2026") : tr("\u4ECE\u5F53\u524D\u5728\u7EBF\u73A9\u5BB6\u9009\u62E9\uFF08\u53EF\u9009\uFF09")} notFoundContent={onlineError ?? tr("\u5F53\u524D\u4E16\u754C\u6682\u65E0\u5728\u7EBF\u73A9\u5BB6\uFF0C\u53EF\u624B\u52A8\u8F93\u5165 KuID")} aria-label={tr("\u9009\u62E9\u5728\u7EBF\u73A9\u5BB6")}/>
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
                                <Link to={playerCenter}>
                                    <Button type="link">{tr("\u524D\u5F80\u73A9\u5BB6\u4E2D\u5FC3")}</Button>
                                </Link>
                            </Space>}/>
                </Card>) : inventoryQuery.isLoading && !snapshot ? (<StateView status="loading" rows={6}/>) : inventoryQuery.isError && !snapshot ? (<StateView status="error" title={tr("\u8BFB\u53D6\u80CC\u5305\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                            <span>{errorInfo.message}</span>
                            {errorCandidates.map((candidate) => (<Button key={candidate.sourceId} size="small" onClick={() => {
                setSource('save');
                setSourceId(candidate.sourceId);
            }}>{[candidate.worldName || candidate.worldId || candidate.sessionId, candidate.sessionId, candidate.fileModifiedAt ? formatDateTime(candidate.fileModifiedAt) : ''].filter(Boolean).join(' · ')}</Button>))}
                            <Typography.Text type="secondary">{tr("\u8BF7\u786E\u8BA4\u73A9\u5BB6 KuID \u6B63\u786E\u3001\u8BE5\u73A9\u5BB6\u5728\u6240\u9009\u4E16\u754C\u5B58\u5728\u5B58\u6863\u6216\u5728\u7EBF\uFF0C\u4E14\u4E16\u754C\u5B58\u6863\u5DF2\u751F\u6210\u3002")}</Typography.Text>
                        </Space>} requestId={errorInfo.requestId} onRetry={() => void inventoryQuery.refetch()}/>) : snapshot ? (<>
                    {inventoryQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u80CC\u5305\u5FEB\u7167\u5931\u8D25")} description={errorInfo.message}/>) : null}
                    {snapshot.partial ? (<Alert type="warning" showIcon title={tr("\u5FEB\u7167\u89E3\u6790\u4E0D\u5B8C\u6574")} description={tr("\u90E8\u5206\u7269\u54C1\u6216\u5BB9\u5668\u5185\u5BB9\u672A\u80FD\u5B8C\u6574\u89E3\u6790\uFF0C\u4E0B\u65B9\u6570\u636E\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002")}/>) : null}
                    {snapshot.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u89E3\u6790\u63D0\u793A")} description={<Space orientation="vertical" size={2}>
                                    {snapshot.warnings.map((warning, index) => (<span key={`${warning}-${index}`}>• {warning}</span>))}
                                </Space>}/>) : null}
                    {snapshot.limitsReached.length > 0 ? (<Alert type="warning" showIcon title={tr("\u89E3\u6790\u9650\u5236")} description={snapshot.limitsReached.join('、')}/>) : null}
                    {snapshot.candidates.length > 0 && source === 'save' ? (<Space size={6} wrap>
                            {snapshot.candidates.map((candidate) => (<Button key={candidate.sourceId} size="small" type={candidate.sourceId === snapshot.sourceId ? 'primary' : 'default'} onClick={() => setSourceId(candidate.sourceId)}>
                                    {[candidate.worldName || candidate.worldId, candidate.sessionId, candidate.fileModifiedAt ? formatDateTime(candidate.fileModifiedAt) : ''].filter(Boolean).join(' · ')}
                                </Button>))}
                        </Space>) : null}
                    {emptyItems ? (<Alert type="info" showIcon title={tr("\u80CC\u5305\u4E3A\u7A7A")} description={tr("\u5F53\u524D\u6765\u6E90\u672A\u8BFB\u53D6\u5230\u88C5\u5907\u3001\u7269\u54C1\u680F\u6216\u624B\u6301\u7269\u54C1\u3002\u53EF\u5207\u6362\u6765\u6E90\u6216\u7A0D\u540E\u91CD\u8BD5\u3002")}/>) : null}

                    <Card size="small" title={tr("\u5FEB\u7167\u4FE1\u606F")} extra={<Tag color="blue">{tr("\u53EA\u8BFB\u5FEB\u7167")}</Tag>}>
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
                    children: snapshot.character ? <PrefabTag prefab={snapshot.character} color="blue"/> : '—',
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
                                            <Tag color="blue">{snapshot.source === 'live' ? tr("\u5728\u7EBF\u5B9E\u65F6") : snapshot.source === 'save' ? tr("\u5B58\u6863\u5FEB\u7167") : (snapshot.source || '\u2014')}</Tag>
                                            {snapshot.sourceId ? (<Typography.Text code copyable={{ text: snapshot.sourceId }}>{snapshot.sourceId}</Typography.Text>) : null}
                                            {snapshot.status ? <Tag color={snapshot.status === 'partial' ? 'orange' : 'green'}>{snapshot.status}</Tag> : null}
                                            {snapshot.coverage ? <Tag>{snapshot.coverage}</Tag> : null}
                                            {typeof snapshot.slotCount === 'number' ? <Tag>{tr("\u69FD\u4F4D\uFF1A")}{snapshot.slotCount}</Tag> : null}
                                            {snapshot.partial ? <Tag color="orange">{tr("\u90E8\u5206\u89E3\u6790")}</Tag> : null}
                                        </Space>),
                },
                {
                    key: 'timeSource',
                    label: tr("\u65F6\u95F4\u6765\u6E90"),
                    children: snapshot.timeSource || '\u2014',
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
