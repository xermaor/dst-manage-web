import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Dropdown, Input, InputNumber, Select, Space, Tag, Tooltip, Typography } from 'antd';
import {
    CopyOutlined,
    EllipsisOutlined,
    ReloadOutlined,
    SearchOutlined,
    SendOutlined,
    StarFilled,
    StarOutlined,
    ThunderboltOutlined,
} from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { isRecord } from '../../shared/lib/guards';
import { message } from '../../lib/feedback';
import StateView from '../../shared/ui/StateView';
import PrefabIcon from '../../shared/ui/PrefabIcon';
import PrefabTag from '../../shared/ui/PrefabTag';
import StatusPill from '../../shared/ui/StatusPill';
import GameGlyph from '../../shared/ui/GameGlyph';
import DstEmblem from '../../shared/ui/DstEmblem';
import OperationResultView from '../players/OperationResultView';
import { describePlayerError, type PlayerActionErrorInfo } from '../players/errors';
import {
    fetchPlayerActions,
    fetchPlayerOperations,
    playerKeys,
    submitPlayerOperation,
} from '../players/api';
import { playerLink, usePlayerScope, type PlayerScope } from '../players/usePlayerScope';
import { useOnlineTargets } from '../players/useOnlineTargets';
import { useWorkbenchCatalogQuery } from '../../entities/workbench/hooks';
import { prefabTypeLabel } from '../../entities/workbench/helpers';
import type { WorkbenchPrefab } from '../../entities/workbench/schemas';
import {
    actionLabel,
    formatDateTime,
    operationStatusLabel,
    operationStatusTone,
    parseJsonValue,
    summarizeResults,
    type OnlinePlayer,
} from '../../entities/player/helpers';
import type { ActionMeta, OperationHistoryItem, OperationRequest, OperationResponse } from '../../entities/player/schemas';
import { workspaceLinks } from '../../shared/workspace/links';
import styles from './TooManyItemsPage.module.css';
import {
    addCartEntry,
    buildCharacterSupplyParams,
    buildGiveItemParams,
    buildGiveItemsParams,
    isGiveableType,
    isValidPrefab,
    isValidPrefabAmount,
    ITEM_CATEGORIES,
    ITEM_SORTS,
    itemCategoryCounts,
    itemDisplayName,
    MAX_GIVE_ITEMS,
    paginateItems,
    queryItemCatalog,
    readAssistantPrefs,
    rememberRecentId,
    removeCartEntry,
    suppliesForCharacter,
    toggleFavoriteId,
    updateCartAmount,
    writeAssistantPrefs,
    type AssistantPrefs,
    type ItemCategory,
    type ItemSort,
} from './itemAssistantLogic';
import type { CartEntry } from './itemAssistantLogic';

type AssistantTab = 'items' | 'character' | 'records';
type GiveMode = 'direct' | 'batch';

const GIVE_ACTION_IDS = new Set(['give_item', 'give_items', 'give_character_supplies']);

function categoryLabel(category: ItemCategory): string {
    switch (category) {
        case 'item':
            return tr('物品');
        case 'food':
            return tr('食物');
        case 'equipment':
            return tr('装备');
        case 'other':
            return tr('其他');
        default:
            return tr('全部');
    }
}

function sortLabel(sort: ItemSort): string {
    switch (sort) {
        case 'recent':
            return tr('最近使用');
        case 'name':
            return tr('名称排序');
        default:
            return tr('常用优先');
    }
}

function describeParams(raw: string): string {
    const parsed = parseJsonValue(raw);
    if (!isRecord(parsed)) return raw || '—';
    const prefab = typeof parsed.prefab === 'string' ? parsed.prefab : '';
    const amountRaw = parsed.amount ?? parsed.count;
    const amount = typeof amountRaw === 'number' ? amountRaw : typeof amountRaw === 'string' ? Number(amountRaw) : Number.NaN;
    if (Array.isArray(parsed.items)) {
        const parts = parsed.items.flatMap((entry) => {
            if (!isRecord(entry)) return [];
            const id = typeof entry.prefab === 'string' ? entry.prefab : '';
            const count = typeof entry.amount === 'number' ? entry.amount : Number(entry.amount);
            return id ? [`${id} × ${Number.isFinite(count) ? count : 1}`] : [];
        });
        return parts.join('、') || raw;
    }
    if (prefab) {
        return Number.isFinite(amount) && amount > 0 ? `${prefab} × ${amount}` : prefab;
    }
    return raw || '—';
}

interface PlayerOption {
    value: string;
    label: string;
    player: OnlinePlayer;
}

function ToolbarField({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className={styles.targetField}>
            <span className={styles.targetLabel}>{label}</span>
            {children}
        </div>
    );
}

function RunResultPanel({ result, error, targetName, targetKuId }: {
    result: OperationResponse | null;
    error: PlayerActionErrorInfo | null;
    targetName?: string;
    targetKuId?: string;
}) {
    if (!result && !error) return null;
    return (
        <div className={styles.runResult}>
            <div className={styles.resultTitle}>
                <GameGlyph name="moon" size={15} />
                <span>{tr('执行回执')}</span>
            </div>
            {error ? (
                <div className={styles.inlineError}>
                    <strong>{error.message}</strong>
                    {error.errorCode ? <span>{tr('错误码：')}{error.errorCode}</span> : null}
                    {error.requestId ? <span>Request ID: {error.requestId}</span> : null}
                </div>
            ) : null}
            {result ? <OperationResultView response={result} targetNames={targetName && targetKuId ? { [targetKuId]: targetName } : undefined}/> : null}
        </div>
    );
}

function ItemTile({ item, selected, favorite, onSelect, onToggleFavorite, onAddBatch, onCopy }: {
    item: WorkbenchPrefab;
    selected: boolean;
    favorite: boolean;
    onSelect: () => void;
    onToggleFavorite: () => void;
    onAddBatch: () => void;
    onCopy: () => void;
}) {
    const displayName = itemDisplayName(item);
    const typeLabel = prefabTypeLabel(item.type);
    return (
        <div className={`${styles.itemTile} ${selected ? styles.itemTileSelected : ''}`} data-prefab={item.id}>
            <button type="button" className={styles.itemSelect} aria-pressed={selected} onClick={onSelect}>
                <span className={styles.itemArt}><PrefabIcon prefab={item.id} size={44} /></span>
                <span className={styles.itemCopy}>
                    <strong className={styles.itemName}>{displayName}</strong>
                    {item.nameEn && item.nameEn.toLowerCase() !== displayName.toLowerCase() ? (
                        <span className={styles.itemEn}>{item.nameEn}</span>
                    ) : null}
                    <span className={styles.itemFooterLine}>
                        <code className={styles.itemCode}>{item.id}</code>
                        {typeLabel ? <span className={styles.itemType}>{typeLabel}</span> : null}
                    </span>
                </span>
                {favorite ? <StarFilled className={styles.itemFavorite} /> : null}
            </button>
            <Dropdown
                trigger={['click']}
                menu={{
                    items: [
                        {
                            key: 'favorite',
                            icon: favorite ? <StarFilled /> : <StarOutlined />,
                            label: favorite ? tr('取消收藏') : tr('收藏'),
                            onClick: onToggleFavorite,
                        },
                        {
                            key: 'batch',
                            icon: <ThunderboltOutlined />,
                            label: tr('加入批量清单'),
                            onClick: onAddBatch,
                        },
                        {
                            key: 'copy',
                            icon: <CopyOutlined />,
                            label: tr('复制 prefab'),
                            onClick: onCopy,
                        },
                    ],
                }}
            >
                <Button
                    type="text"
                    size="small"
                    className={styles.itemMore}
                    icon={<EllipsisOutlined />}
                    aria-label={trTpl('查看 {0} 的更多操作', displayName)}
                />
            </Dropdown>
        </div>
    );
}

function TargetToolbar({ scope, target, playerOptions, onlineFetching, worldOptions, onRefresh, onSelectWorld, onSelectPlayer, clusterName, currentWorldName, onlineError, targetMissing, }: {
    scope: PlayerScope;
    target: PlayerOption | undefined;
    playerOptions: PlayerOption[];
    onlineFetching: boolean;
    worldOptions: Array<{ value: string; label: string }>;
    onRefresh: () => void;
    onSelectWorld: (value: string) => void;
    onSelectPlayer: (value: string | undefined) => void;
    clusterName: string;
    currentWorldName: string;
    onlineError?: PlayerActionErrorInfo | null;
    targetMissing?: boolean;
}) {
    return (
        <section className={styles.targetBar} aria-label={tr('物品助手目标')}>
            <div className={styles.targetRoom}>
                <span className={styles.roomGlyph}><DstEmblem size={20} /></span>
                <div className={styles.roomCopy}>
                    <span className={styles.targetLabel}>{tr('当前房间')}</span>
                    <strong>{clusterName || tr('未命名房间')}</strong>
                </div>
            </div>
            <ToolbarField label={tr('世界')}>
                <Select
                    className={styles.targetSelect}
                    value={scope.worldFilter || undefined}
                    loading={scope.loading}
                    options={worldOptions}
                    placeholder={tr('选择世界')}
                    aria-label={tr('选择世界')}
                    onChange={onSelectWorld}
                />
            </ToolbarField>
            <ToolbarField label={tr('在线玩家')}>
                <Tooltip title={onlineError ? onlineError.message : targetMissing ? tr('无法确认该玩家在当前世界在线，请重新选择在线玩家。') : undefined}>
                    <Select
                        className={styles.targetSelect}
                        value={target?.value || undefined}
                        showSearch
                        allowClear
                        optionFilterProp="label"
                        loading={onlineFetching}
                        options={playerOptions}
                        status={onlineError || targetMissing ? 'warning' : undefined}
                        placeholder={onlineError ? tr('在线玩家加载失败') : targetMissing ? tr('玩家不在线') : playerOptions.length === 0 && !onlineFetching ? tr('当前世界暂无在线玩家') : tr('选择在线玩家')}
                        aria-label={tr('选择在线玩家')}
                        onChange={onSelectPlayer}
                    />
                </Tooltip>
            </ToolbarField>
            <ToolbarField label={tr('目标')}>
                <div className={styles.targetSummary}>
                    {target?.player ? (
                        <Space size={6} wrap>
                            <PrefabTag prefab={target.player.prefab} label={target.player.name || target.player.kuId} color="gold" />
                            <Typography.Text type="secondary" className={styles.mono}>{target.player.kuId}</Typography.Text>
                        </Space>
                    ) : (
                        <Typography.Text type="secondary">{tr('请选择在线幸存者')}</Typography.Text>
                    )}
                </div>
            </ToolbarField>
            <Button
                className={styles.refreshTarget}
                icon={<ReloadOutlined />}
                loading={onlineFetching}
                onClick={onRefresh}
                aria-label={tr('刷新目标')}
            >{tr('刷新')}</Button>
            {currentWorldName ? <span className={styles.currentWorldHint}>{currentWorldName}</span> : null}
        </section>
    );
}

function HistoryTab({ scope }: { scope: PlayerScope }) {
    const { worldFilter, kuId } = scope;
    const query = useQuery({
        queryKey: playerKeys.operations({ page: 1, pageSize: 20, world: worldFilter === 'all' ? undefined : worldFilter, kuId }),
        queryFn: ({ signal }) => fetchPlayerOperations({ page: 1, pageSize: 20, world: worldFilter === 'all' ? undefined : worldFilter, kuId }, signal),
        staleTime: 5000,
    });
    const error = query.error ? describePlayerError(query.error, tr('加载最近记录失败')) : null;
    const items = useMemo(() => (query.data?.items ?? []).filter((item) => GIVE_ACTION_IDS.has(item.action)).slice(0, 12), [query.data?.items]);
    return (
        <div className={styles.historyTab}>
            <div className={styles.historyToolbar}>
                <Space size={8} wrap>
                    <GameGlyph name="moon" size={16} />
                    <Typography.Text strong>{tr('最近发放记录')}</Typography.Text>
                    <Tag>{items.length}</Tag>
                </Space>
                <Space size={8} wrap>
                    <Button size="small" icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{tr('刷新')}</Button>
                    <Link to={`${playerLink(workspaceLinks.players(undefined, kuId), worldFilter)}&tab=operations`}>
                        <Button size="small" type="link">{tr('玩家中心完整历史')}</Button>
                    </Link>
                </Space>
            </div>
            {query.isLoading && !query.data ? <StateView status="loading" rows={4} compact /> : error && !query.data ? (
                <StateView status="error" title={tr('加载最近记录失败')} description={error.message} requestId={error.requestId} onRetry={() => void query.refetch()} />
            ) : items.length === 0 ? (
                <StateView status="empty" title={tr('暂无发放记录')} description={tr('提交发放操作后，最近记录会显示在这里。')} />
            ) : (
                <div className={styles.historyList}>
                    {items.map((item: OperationHistoryItem) => (
                        <div key={`${item.id}-${item.createdAt}`} className={styles.historyCard}>
                            <div className={styles.historyHead}>
                                <Space size={6} wrap>
                                    <Tag color="gold">{actionLabel(item.action)}</Tag>
                                    <Typography.Text strong>{item.name || item.kuId || tr('未知玩家')}</Typography.Text>
                                    {item.kuId ? <Typography.Text code copyable={{ text: item.kuId }}>{item.kuId}</Typography.Text> : null}
                                    {item.worldUuid ? <Tag>{item.worldUuid}</Tag> : null}
                                </Space>
                                <Space size={6}>
                                    <span className={styles.timeText}>{formatDateTime(item.createdAt)}</span>
                                    <StatusPill status={operationStatusTone(item.status)}>{operationStatusLabel(item.status)}</StatusPill>
                                </Space>
                            </div>
                            <div className={styles.historyParams}>{describeParams(item.params)}</div>
                            {item.message ? <Typography.Text type={item.errorCode ? 'danger' : undefined}>{item.message}</Typography.Text> : null}
                            {item.errorCode ? <code className={styles.historyError}>{item.errorCode}</code> : null}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function CharacterSuppliesPanel({ selectedPlayer, catalogById, actionMeta, actionsError, actionsLoading, onRecordRecent }: {
    selectedPlayer: OnlinePlayer | null;
    catalogById: Map<string, WorkbenchPrefab>;
    actionMeta: ActionMeta | undefined;
    actionsError: PlayerActionErrorInfo | null;
    actionsLoading: boolean;
    onRecordRecent: (prefabs: string[]) => void;
}) {
    const queryClient = useQueryClient();
    const [selectedSupply, setSelectedSupply] = useState('');
    const [count, setCount] = useState(1);
    const [confirmInput, setConfirmInput] = useState('');
    const [armedKey, setArmedKey] = useState<string | null>(null);
    const armTimer = useRef<number | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<OperationResponse | null>(null);
    const [submitError, setSubmitError] = useState<PlayerActionErrorInfo | null>(null);

    const disarm = useCallback(() => {
        setArmedKey(null);
        if (armTimer.current !== null) {
            window.clearTimeout(armTimer.current);
            armTimer.current = null;
        }
    }, []);
    useEffect(() => () => {
        if (armTimer.current !== null) window.clearTimeout(armTimer.current);
    }, []);

    const character = selectedPlayer?.prefab || '';
    const supplyPrefabs = useMemo(() => suppliesForCharacter(character), [character]);
    const actionAvailable = Boolean(actionMeta?.enabled);
    const requiresConfirmText = Boolean(actionMeta?.requiresConfirmText);
    const expectedConfirmText = actionMeta?.confirmText || '';
    const confirmSatisfied = !requiresConfirmText || confirmInput === expectedConfirmText;
    const operationKey = `character:${character}:${selectedSupply}:${count}:${selectedPlayer?.kuId}:${selectedPlayer?.worldUuid}`;

    if (!selectedPlayer) {
        return <StateView status="empty" title={tr('请先选择在线玩家')} description={tr('角色用品只能发给在线且角色匹配的幸存者。')} />;
    }
    if (actionsLoading && !actionMeta) {
        return <StateView status="loading" rows={4} compact title={tr('加载动作目录')} />;
    }
    if (supplyPrefabs.length === 0) {
        return (
            <StateView
                status="empty"
                title={tr('当前角色暂无可发放用品')}
                description={trTpl('角色 {0} 不在角色用品清单中。', character || tr('未知角色'))}
            />
        );
    }
    if (actionsError && !actionMeta) {
        return <StateView status="error" title={tr('加载动作目录失败')} description={actionsError.message} requestId={actionsError.requestId} />;
    }

    const submit = async () => {
        if (!actionAvailable || !selectedPlayer || !confirmSatisfied || !buildCharacterSupplyParams(character, selectedSupply, count)) return;
        const params = buildCharacterSupplyParams(character, selectedSupply, count);
        if (!params) return;
        setSubmitting(true);
        setSubmitError(null);
        setResult(null);
        try {
            const response = await submitPlayerOperation({
                worldUuid: selectedPlayer.worldUuid,
                playerIds: [selectedPlayer.kuId],
                action: 'give_character_supplies',
                params,
                confirm: true,
                confirmText: requiresConfirmText ? confirmInput : '',
            });
            setResult(response);
            const summary = summarizeResults(response.results);
            if (summary.failed > 0 || summary.other > 0) {
                message.warning(tr('操作已提交，但存在未确认或失败的结果，请查看下方明细'));
            } else {
                message.success(trTpl('已向 {0} 提交角色用品操作', selectedPlayer.name || selectedPlayer.kuId));
            }
            onRecordRecent([selectedSupply]);
            await queryClient.invalidateQueries({ queryKey: playerKeys.operationsAll });
        } catch (error) {
            const info = describePlayerError(error, tr('发放角色用品失败'));
            setSubmitError(info);
            message.error(info.message);
        } finally {
            setSubmitting(false);
            disarm();
        }
    };

    const handleSubmitClick = () => {
        if (!actionAvailable || !selectedSupply || !selectedPlayer || !confirmSatisfied) return;
        if (armedKey === operationKey) {
            disarm();
            void submit();
            return;
        }
        disarm();
        setArmedKey(operationKey);
        armTimer.current = window.setTimeout(() => {
            setArmedKey(null);
            armTimer.current = null;
        }, 8000);
    };

    const armed = armedKey === operationKey && Boolean(selectedSupply);
    const chosen = selectedSupply ? catalogById.get(selectedSupply) : undefined;

    return (
        <div className={styles.characterLayout}>
            <div className={styles.characterCard}>
                <div className={styles.characterArt}><PrefabIcon prefab={character} size={72} /></div>
                <div className={styles.characterCopy}>
                    <span className={styles.targetLabel}>{tr('目标角色')}</span>
                    <strong>{selectedPlayer.name || selectedPlayer.kuId}</strong>
                    <PrefabTag prefab={character} prefix={tr('角色：')} />
                    <Typography.Text code copyable={{ text: selectedPlayer.kuId }}>{selectedPlayer.kuId}</Typography.Text>
                </div>
            </div>
            <div className={styles.supplyPanel}>
                <div className={styles.catalogHeader}>
                    <div className={styles.catalogTitle}>
                        <GameGlyph name="heart" size={17} />
                        <strong>{tr('角色用品')}</strong>
                        <Tag color="gold">{supplyPrefabs.length}</Tag>
                    </div>
                    {actionAvailable ? <Tag color="green">{tr('动作可用')}</Tag> : <Tag color="orange">{tr('动作不可用')}</Tag>}
                </div>
                {actionsError ? <div className={styles.inlineWarning}>{tr('加载动作目录失败')}：{actionsError.message}</div> : null}
                {!actionAvailable && !actionsError ? <div className={styles.inlineWarning}>{actionMeta?.verificationNote || tr('服务端未启用 give_character_supplies')}</div> : null}
                <div className={styles.supplyGrid}>
                    {supplyPrefabs.map((prefab) => {
                        const item = catalogById.get(prefab);
                        const label = item ? itemDisplayName(item) : prefab;
                        const active = selectedSupply === prefab;
                        return (
                            <button
                                key={prefab}
                                type="button"
                                className={`${styles.supplyTile} ${active ? styles.supplyTileSelected : ''}`}
                                aria-pressed={active}
                                onClick={() => {
                                    disarm();
                                    setSelectedSupply(prefab);
                                    setConfirmInput('');
                                }}
                            >
                                <PrefabIcon prefab={prefab} size={38} />
                                <span className={styles.supplyCopy}>
                                    <strong>{label}</strong>
                                    <code>{prefab}</code>
                                </span>
                            </button>
                        );
                    })}
                </div>
                <div className={styles.operationFooter}>
                    <div className={styles.selectedSummary}>
                        <span className={styles.selectedArt}><PrefabIcon prefab={selectedSupply || undefined} size={42} /></span>
                        <div className={styles.selectedCopy}>
                            <span className={styles.fieldLabel}>{tr('已选择用品')}</span>
                            {selectedSupply ? (
                                <>
                                    <strong>{chosen ? itemDisplayName(chosen) : selectedSupply}</strong>
                                    <code>{selectedSupply}</code>
                                </>
                            ) : <Typography.Text type="secondary">{tr('从上方选择角色用品')}</Typography.Text>}
                        </div>
                    </div>
                    <div className={styles.operationFields}>
                         <div className={styles.targetField}>
                            <span className={styles.fieldLabel}>{tr('数量')}</span>
                            <InputNumber
                                min={1}
                                max={40}
                                precision={0}
                                value={count}
                                onChange={(value) => {
                                    setCount(value ?? 1);
                                    setConfirmInput('');
                                    disarm();
                                }}
                                aria-label={tr('数量')}
                                className={styles.amountInput}
                            />
                            <span className={styles.fieldHint}>{tr('范围 1–40 个')}</span>
                        </div>
                        {requiresConfirmText ? (
                            <div className={styles.targetField}>
                                <span className={styles.fieldLabel}>{tr('确认词')}</span>
                                <Typography.Text type="secondary" className={styles.fieldHint}>
                                    {tr('请输入')}<Typography.Text code copyable={{ text: expectedConfirmText }}>{expectedConfirmText}</Typography.Text>{tr('以确认执行该高风险操作。')}
                                </Typography.Text>
                                <Input
                                    value={confirmInput}
                                    autoComplete="off"
                                    placeholder={expectedConfirmText}
                                    status={confirmInput.length > 0 && !confirmSatisfied ? 'error' : undefined}
                                    aria-label={tr('确认词')}
                                    onChange={(event) => {
                                        setConfirmInput(event.target.value);
                                        disarm();
                                    }}
                                />
                                {confirmInput.length > 0 && !confirmSatisfied ? (
                                    <span className={styles.fieldError}>{tr('确认词必须与要求完全一致')}</span>
                                ) : null}
                            </div>
                        ) : null}
                    </div>
                    <div className={styles.operationAction}>
                        <div className={styles.targetLine}>
                            {tr('目标：')}{selectedPlayer.name || selectedPlayer.kuId}（{selectedPlayer.worldUuid}）
                        </div>
                        <Button
                            type="primary"
                            danger={armed}
                            size="large"
                            icon={armed ? <ThunderboltOutlined /> : <SendOutlined />}
                            loading={submitting}
                            disabled={!actionAvailable || !selectedSupply || !confirmSatisfied || submitting}
                            onClick={handleSubmitClick}
                        >
                            {submitting ? tr('提交中...') : armed ? tr('再次点击确认发放') : tr('发放角色用品')}
                        </Button>
                    </div>
                </div>
                <RunResultPanel result={result} error={submitError} targetName={selectedPlayer.name || selectedPlayer.kuId} targetKuId={selectedPlayer.kuId} />
            </div>
        </div>
    );
}

function ItemAssistant({ scope }: { scope: PlayerScope }) {
    const queryClient = useQueryClient();
    const { worldFilter, kuId, worlds, setTarget } = scope;
    const { clusterName, currentWorld } = useWorkspace();
    const { onlineQuery, playerOptions, target } = useOnlineTargets(worldFilter, kuId);
    const selectedPlayer = target?.player ?? null;

    const catalogQuery = useWorkbenchCatalogQuery();
    const actionsQuery = useQuery({
        queryKey: playerKeys.actions,
        queryFn: ({ signal }) => fetchPlayerActions(signal),
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const actionsError = actionsQuery.isError
        ? describePlayerError(actionsQuery.error, tr('加载动作目录失败'))
        : null;
    const actionMetas = actionsQuery.data ?? [];
    const giveItemMeta = actionMetas.find((meta) => meta.id === 'give_item');
    const giveItemsMeta = actionMetas.find((meta) => meta.id === 'give_items');
    const supplyMeta = actionMetas.find((meta) => meta.id === 'give_character_supplies');

    const [tab, setTab] = useState<AssistantTab>('items');
    const [giveMode, setGiveMode] = useState<GiveMode>('direct');
    const [prefs, setPrefs] = useState<AssistantPrefs>(() => readAssistantPrefs());
    const [search, setSearch] = useState('');
    const [settledQuery, setSettledQuery] = useState('');
    const [category, setCategory] = useState<ItemCategory>('all');
    const [sort, setSort] = useState<ItemSort>('smart');
    const [page, setPage] = useState(1);
    const [selectedItem, setSelectedItem] = useState<WorkbenchPrefab | null>(null);
    const [amount, setAmount] = useState(1);
    const [cart, setCart] = useState<CartEntry[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<OperationResponse | null>(null);
    const [submitError, setSubmitError] = useState<PlayerActionErrorInfo | null>(null);
    const [armedKey, setArmedKey] = useState<string | null>(null);
    const armTimer = useRef<number | null>(null);

    const disarm = useCallback(() => {
        setArmedKey(null);
        if (armTimer.current !== null) {
            window.clearTimeout(armTimer.current);
            armTimer.current = null;
        }
    }, []);
    const resetOperation = useCallback(() => {
        disarm();
        setResult(null);
        setSubmitError(null);
    }, [disarm]);
    useEffect(() => () => {
        if (armTimer.current !== null) window.clearTimeout(armTimer.current);
    }, []);
    useEffect(() => {
        const timer = window.setTimeout(() => {
            setSettledQuery(search);
            setPage(1);
        }, 160);
        return () => window.clearTimeout(timer);
    }, [search]);

    const savePrefs = useCallback((next: AssistantPrefs) => {
        setPrefs(next);
        writeAssistantPrefs(next);
    }, []);
    const rememberPrefabs = useCallback((prefabs: string[]) => {
        setPrefs((previous) => {
            let next = previous;
            for (const prefab of prefabs) next = rememberRecentId(next, prefab);
            writeAssistantPrefs(next);
            return next;
        });
    }, []);

    const allItems = useMemo(() => catalogQuery.data?.items ?? [], [catalogQuery.data]);
    const giveableItems = useMemo(() => allItems.filter((item) => isGiveableType(item.type)), [allItems]);
    const catalogById = useMemo(() => new Map(allItems.map((item) => [item.id, item])), [allItems]);
    const categoryCounts = useMemo(() => itemCategoryCounts(allItems), [allItems]);
    const filteredItems = useMemo(() => queryItemCatalog(giveableItems, {
        query: settledQuery,
        category,
        sort,
        favorites: prefs.favorites,
        recent: prefs.recent,
    }), [giveableItems, settledQuery, category, sort, prefs.favorites, prefs.recent]);
    const paged = useMemo(() => paginateItems(filteredItems, page), [filteredItems, page]);

    const manualPrefab = useMemo(() => {
        const term = search.trim();
        if (!isValidPrefab(term)) return null;
        if (giveableItems.some((item) => item.id === term)) return null;
        if (allItems.some((item) => item.id === term)) return null;
        return { id: term, nameZhCN: '', nameEn: '', type: 'other', imageUrl: '' } as WorkbenchPrefab;
    }, [search, giveableItems, allItems]);

    const favoriteItems = useMemo(() => prefs.favorites.flatMap((id) => {
        const item = catalogById.get(id);
        return item ? [item] : [];
    }).slice(0, 12), [prefs.favorites, catalogById]);

    const worldOptions = useMemo(() => {
        const map = new Map<string, string>();
        for (const world of worlds) {
            map.set(world.uuid, world.name && world.name !== world.uuid ? `${world.name} (${world.uuid})` : world.uuid);
        }
        for (const snapshot of onlineQuery.data?.worlds ?? []) {
            if (snapshot.worldUuid && !map.has(snapshot.worldUuid)) map.set(snapshot.worldUuid, snapshot.worldUuid);
        }
        for (const option of playerOptions) {
            const uuid = option.player.worldUuid;
            if (uuid && !map.has(uuid)) map.set(uuid, uuid);
        }
        const options = [{ value: 'all', label: tr('全部世界') }, ...Array.from(map, ([value, label]) => ({ value, label }))];
        if (worldFilter && worldFilter !== 'all' && !options.some((option) => option.value === worldFilter)) {
            options.push({ value: worldFilter, label: worldFilter });
        }
        return options;
    }, [worlds, onlineQuery.data, playerOptions, worldFilter]);

    const changeTab = (next: AssistantTab) => {
        resetOperation();
        setTab(next);
    };
    const changeGiveMode = (next: GiveMode) => {
        resetOperation();
        setGiveMode(next);
    };
    const handleSelectWorld = (value: string) => {
        resetOperation();
        setTarget(value);
    };
    const handleSelectPlayer = (value: string | undefined) => {
        resetOperation();
        if (!value) {
            setTarget(worldFilter);
            return;
        }
        const option = playerOptions.find((item) => item.value === value);
        if (!option) return;
        setTarget(option.player.worldUuid || worldFilter, option.player.kuId);
    };

    const selectItem = (item: WorkbenchPrefab) => {
        resetOperation();
        setSelectedItem(item);
        setAmount(1);
    };
    const toggleFavorite = (item: WorkbenchPrefab) => {
        savePrefs(toggleFavoriteId(prefs, item.id));
    };
    const copyPrefab = async (prefab: string) => {
        try {
            await navigator.clipboard?.writeText(prefab);
            message.success(trTpl('已复制 {0}', prefab));
        } catch {
            message.error(tr('复制失败'));
        }
    };
    const addToCart = (prefab: string, quantity: number, notify = true) => {
        const next = addCartEntry(cart, prefab, quantity);
        if (!next) {
            message.warning(cart.length >= MAX_GIVE_ITEMS ? tr('批量清单最多 10 项') : tr('数量或 prefab 不合法'));
            return;
        }
        setCart(next);
        if (notify) message.success(trTpl('已加入批量清单：{0}', selectedItem ? itemDisplayName(selectedItem) : prefab));
    };

    const directActionId = giveItemMeta?.enabled ? 'give_item' : giveItemsMeta?.enabled ? 'give_items' : null;
    const batchActionAvailable = Boolean(giveItemsMeta?.enabled);
    const catalogLoading = catalogQuery.isLoading && !catalogQuery.data;
    const catalogError = catalogQuery.isError ? describePlayerError(catalogQuery.error, tr('加载物品目录失败')) : null;
    const onlineError = onlineQuery.isError ? describePlayerError(onlineQuery.error, tr('加载在线玩家失败')) : null;
    const targetMissing = Boolean(kuId) && !selectedPlayer && onlineQuery.isSuccess && !onlineQuery.isFetching;

    const cartKey = cart.map((entry) => `${entry.prefab}:${entry.amount}`).join(',');
    const directKey = `direct:${selectedItem?.id || ''}:${amount}:${directActionId || ''}:${selectedPlayer?.kuId || ''}:${selectedPlayer?.worldUuid || ''}`;
    const batchKey = `batch:${cartKey}:${selectedPlayer?.kuId || ''}:${selectedPlayer?.worldUuid || ''}`;

    const runOperation = async (request: OperationRequest, recentPrefabs: string[], action: 'direct' | 'batch' | 'character' = 'direct') => {
        if (!selectedPlayer) return;
        setSubmitting(true);
        setSubmitError(null);
        setResult(null);
        try {
            const response = await submitPlayerOperation(request);
            setResult(response);
            const summary = summarizeResults(response.results);
            if (summary.failed > 0 || summary.other > 0) {
                message.warning(tr('操作已提交，但存在未确认或失败的结果，请查看下方明细'));
            } else if (response.jobId !== null) {
                message.success(trTpl('已提交后台任务 #{0}', response.jobId));
            } else {
                message.success(trTpl('已向 {0} 提交给予物品操作', selectedPlayer.name || selectedPlayer.kuId));
            }
            rememberPrefabs(recentPrefabs);
            if (action === 'batch' && summary.failed === 0 && summary.other === 0) setCart([]);
            await queryClient.invalidateQueries({ queryKey: playerKeys.operationsAll });
        } catch (error) {
            const info = describePlayerError(error, tr('执行发放失败'));
            setSubmitError(info);
            message.error(info.message);
        } finally {
            setSubmitting(false);
            disarm();
        }
    };

    const submitDirect = () => {
        if (!selectedPlayer || !selectedItem || !directActionId) return;
        const prefab = selectedItem.id;
        const params = directActionId === 'give_item'
            ? buildGiveItemParams(prefab, amount)
            : buildGiveItemsParams([{ prefab, amount }]);
        if (!params) return;
        void runOperation({
            worldUuid: selectedPlayer.worldUuid,
            playerIds: [selectedPlayer.kuId],
            action: directActionId,
            params,
            confirm: true,
        }, [prefab], 'direct');
    };
    const submitBatch = () => {
        if (!selectedPlayer || !batchActionAvailable) return;
        const params = buildGiveItemsParams(cart);
        if (!params) return;
        void runOperation({
            worldUuid: selectedPlayer.worldUuid,
            playerIds: [selectedPlayer.kuId],
            action: 'give_items',
            params,
            confirm: true,
        }, cart.map((entry) => entry.prefab), 'batch');
    };
    const handleDirectClick = () => {
        if (submitting || !selectedPlayer || !selectedItem || !directActionId || !isValidPrefabAmount(amount)) return;
        if (armedKey === directKey) {
            disarm();
            submitDirect();
            return;
        }
        disarm();
        setArmedKey(directKey);
        armTimer.current = window.setTimeout(() => {
            setArmedKey(null);
            armTimer.current = null;
        }, 8000);
    };
    const handleBatchClick = () => {
        if (submitting || !selectedPlayer || !batchActionAvailable || !buildGiveItemsParams(cart)) return;
        if (armedKey === batchKey) {
            disarm();
            submitBatch();
            return;
        }
        disarm();
        setArmedKey(batchKey);
        armTimer.current = window.setTimeout(() => {
            setArmedKey(null);
            armTimer.current = null;
        }, 8000);
    };

    const directArmed = armedKey === directKey && Boolean(selectedItem);
    const batchArmed = armedKey === batchKey && cart.length > 0;
    const selectedName = selectedItem ? itemDisplayName(selectedItem) : '';
    const packInfo = catalogQuery.data
        ? trTpl('资源包 v{0} · {1} 实体 · {2} 有图', catalogQuery.data.gameVersion || '—', catalogQuery.data.entities, catalogQuery.data.illustrated)
        : tr('资源包加载中');
    const sourceCount = giveableItems.length;
    const categoryItems = ITEM_CATEGORIES.map((key) => ({
        key,
        label: categoryLabel(key),
        count: categoryCounts[key],
    }));
    const onlineWorldName = selectedPlayer?.worldUuid
        ? (worldOptions.find((option) => option.value === selectedPlayer.worldUuid)?.label || selectedPlayer.worldUuid)
        : '';
    const targetLabel = selectedPlayer
        ? `${selectedPlayer.name || selectedPlayer.kuId} · ${selectedPlayer.kuId}`
        : tr('未选择在线玩家');

    const resetFilters = () => {
        setSearch('');
        setSettledQuery('');
        setCategory('all');
        setSort('smart');
        setPage(1);
    };

    return (
        <div className={styles.page}>
            <header className={styles.hero}>
                <div className={styles.heroBrand}>
                    <span className={styles.emblem}><DstEmblem size={38} /></span>
                    <div className={styles.heroCopy}>
                        <h1>{tr('物品助手')}</h1>
                        <p>{tr('从游戏资源包中挑选物品，向在线幸存者发放物资；所有发放操作都会经过服务端校验并留下回执。')}</p>
                    </div>
                </div>
                <div className={styles.heroActions}>
                    <Tag color="gold" icon={<GameGlyph name="world" size={13} />}>{packInfo}</Tag>
                    {selectedPlayer ? (
                        <Link to={workspaceLinks.inventory(selectedPlayer.worldUuid, selectedPlayer.kuId)}>
                            <Button size="small">{tr('背包快照')}</Button>
                        </Link>
                    ) : null}
                    <Link to={playerLink(workspaceLinks.players(undefined, kuId), worldFilter)}>
                        <Button size="small" type="primary">{tr('前往玩家中心')}</Button>
                    </Link>
                </div>
            </header>

            <TargetToolbar
                scope={scope}
                target={target}
                playerOptions={playerOptions}
                onlineFetching={onlineQuery.isFetching}
                worldOptions={worldOptions}
                onRefresh={() => void onlineQuery.refetch()}
                onSelectWorld={handleSelectWorld}
                onSelectPlayer={handleSelectPlayer}
                clusterName={clusterName}
                currentWorldName={currentWorld?.name || ''}
                onlineError={onlineError}
                targetMissing={targetMissing}
            />

            {actionsError ? (
                <div className={styles.inlineNotice}>
                    <span>{tr('加载动作目录失败')}：{actionsError.message}</span>
                    <Button type="link" size="small" onClick={() => void actionsQuery.refetch()}>{tr('重试')}</Button>
                </div>
            ) : null}

            <nav className={styles.sectionTabs} role="tablist" aria-label={tr('物品助手分区')}>
                <button type="button" role="tab" aria-selected={tab === 'items'} className={`${styles.sectionTab} ${tab === 'items' ? styles.sectionTabActive : ''}`} onClick={() => changeTab('items')}>
                    <GameGlyph name="forest" size={17} />
                    <span>{tr('物品目录')}</span>
                </button>
                <button type="button" role="tab" aria-selected={tab === 'character'} className={`${styles.sectionTab} ${tab === 'character' ? styles.sectionTabActive : ''}`} onClick={() => changeTab('character')}>
                    <GameGlyph name="survivors" size={17} />
                    <span>{tr('角色用品')}</span>
                    {selectedPlayer ? <Tag color="gold">{selectedPlayer.prefab || tr('未知角色')}</Tag> : null}
                </button>
                <button type="button" role="tab" aria-selected={tab === 'records'} className={`${styles.sectionTab} ${tab === 'records' ? styles.sectionTabActive : ''}`} onClick={() => changeTab('records')}>
                    <GameGlyph name="moon" size={17} />
                    <span>{tr('最近记录')}</span>
                </button>
            </nav>

            {tab === 'items' ? (
                <section className={styles.catalogCard} aria-label={tr('物品目录')}>
                    <div className={styles.catalogHeader}>
                        <div className={styles.catalogTitle}>
                            <GameGlyph name="forest" size={18} />
                            <strong>{tr('物品目录')}</strong>
                            <Tag>{sourceCount}</Tag>
                        </div>
                        <div className={styles.modeSwitch} role="group" aria-label={tr('给予方式')}>
                            <button type="button" className={`${styles.modeButton} ${giveMode === 'direct' ? styles.modeButtonActive : ''}`} aria-pressed={giveMode === 'direct'} onClick={() => changeGiveMode('direct')}>
                                {tr('直接给予')}
                            </button>
                            <button type="button" className={`${styles.modeButton} ${giveMode === 'batch' ? styles.modeButtonActive : ''}`} aria-pressed={giveMode === 'batch'} onClick={() => changeGiveMode('batch')}>
                                {tr('批量清单')}
                                {cart.length > 0 ? <Tag color="gold">{cart.length}</Tag> : null}
                            </button>
                        </div>
                    </div>

                    <div className={styles.pickerArea}>
                        <div className={styles.pickerToolbar}>
                            <Input
                                className={styles.searchInput}
                                prefix={<SearchOutlined />}
                                allowClear
                                value={search}
                                placeholder={tr('搜索中文名、英文名、Prefab 或输入 prefab')}
                                aria-label={tr('搜索物品')}
                                onChange={(event) => setSearch(event.target.value)}
                            />
                            <Select
                                className={styles.sortSelect}
                                value={sort}
                                aria-label={tr('排序方式')}
                                options={ITEM_SORTS.map((key) => ({ value: key, label: sortLabel(key) }))}
                                onChange={(value: ItemSort) => { setSort(value); setPage(1); }}
                            />
                        </div>

                        <div className={styles.categoryRow} role="group" aria-label={tr('物品分类')}>
                            {categoryItems.map((entry) => (
                                <button
                                    key={entry.key}
                                    type="button"
                                    className={`${styles.categoryChip} ${category === entry.key ? styles.categoryChipActive : ''}`}
                                    aria-pressed={category === entry.key}
                                    onClick={() => { setCategory(entry.key); setPage(1); }}
                                >
                                    <span>{entry.label}</span>
                                    <span className={styles.categoryCount}>{entry.count}</span>
                                </button>
                            ))}
                        </div>

                        {favoriteItems.length > 0 ? (
                            <div className={styles.favoritesRow}>
                                <span className={styles.fieldLabel}><StarFilled /> {tr('收藏')}</span>
                                {favoriteItems.map((item) => (
                                    <button key={item.id} type="button" className={styles.favChip} onClick={() => selectItem(item)}>
                                        <PrefabIcon prefab={item.id} size={18} />
                                        <span>{itemDisplayName(item)}</span>
                                    </button>
                                ))}
                            </div>
                        ) : null}

                        <div className={styles.pickerMeta}>
                            <span>{trTpl('共 {0} 个物品，当前第 {1}/{2} 页', paged.total, paged.page, paged.pageCount)}</span>
                            <Space size={8} wrap>
                                <span className={styles.packInfo}>{packInfo}</span>
                                <Button size="small" icon={<ReloadOutlined />} loading={catalogQuery.isFetching} onClick={() => void catalogQuery.refetch()}>{tr('刷新目录')}</Button>
                            </Space>
                        </div>

                        {catalogLoading ? <StateView status="loading" rows={4} compact /> : catalogError && !catalogQuery.data ? (
                            <StateView status="error" title={tr('加载物品目录失败')} description={catalogError.message} requestId={catalogError.requestId} onRetry={() => void catalogQuery.refetch()} />
                        ) : paged.items.length === 0 ? (
                            <StateView
                                status="empty"
                                title={tr('没有找到符合条件的物品')}
                                description={manualPrefab ? trTpl('目录中未找到 {0}，可使用下方手动 prefab。', manualPrefab.id) : tr('请调整搜索关键词或分类。')}
                                action={<Button size="small" onClick={resetFilters}>{tr('重置筛选')}</Button>}
                            />
                        ) : (
                            <div className={styles.grid} data-item-grid>
                                {paged.items.map((item) => (
                                    <ItemTile
                                        key={item.id}
                                        item={item}
                                        selected={selectedItem?.id === item.id}
                                        favorite={prefs.favorites.includes(item.id)}
                                        onSelect={() => selectItem(item)}
                                        onToggleFavorite={() => toggleFavorite(item)}
                                        onAddBatch={() => addToCart(item.id, 1, true)}
                                        onCopy={() => void copyPrefab(item.id)}
                                    />
                                ))}
                            </div>
                        )}

                        {manualPrefab ? (
                            <div className={styles.manualRow}>
                                <span>{tr('目录中没有该 prefab，可直接使用手动 prefab：')}<code>{manualPrefab.id}</code></span>
                                <Button size="small" onClick={() => selectItem(manualPrefab)}>{trTpl('使用 {0}', manualPrefab.id)}</Button>
                            </div>
                        ) : null}

                        <div className={styles.pager}>
                            <span>{trTpl('第 {0} / {1} 页', paged.page, paged.pageCount)}</span>
                            <Space size={6}>
                                <Button size="small" disabled={paged.page <= 1} onClick={() => setPage(paged.page - 1)}>{tr('上一页')}</Button>
                                <Button size="small" disabled={paged.page >= paged.pageCount} onClick={() => setPage(paged.page + 1)}>{tr('下一页')}</Button>
                            </Space>
                        </div>
                    </div>

                    <div className={styles.operationFooter}>
                        <div className={styles.selectedSummary}>
                            <span className={styles.selectedArt}>
                                <PrefabIcon prefab={selectedItem?.id} size={44} />
                            </span>
                            <div className={styles.selectedCopy}>
                                <span className={styles.fieldLabel}>{tr('已选择物品')}</span>
                                {selectedItem ? (
                                    <>
                                        <strong>{selectedName}</strong>
                                        <span className={styles.selectedMeta}>
                                            <code>{selectedItem.id}</code>
                                            {prefabTypeLabel(selectedItem.type) ? <Tag>{prefabTypeLabel(selectedItem.type)}</Tag> : null}
                                            <Button
                                                type="text"
                                                size="small"
                                                className={styles.favInline}
                                                icon={prefs.favorites.includes(selectedItem.id) ? <StarFilled /> : <StarOutlined />}
                                                aria-label={prefs.favorites.includes(selectedItem.id) ? tr('取消收藏') : tr('收藏')}
                                                onClick={() => toggleFavorite(selectedItem)}
                                            />
                                        </span>
                                    </>
                                ) : (
                                    <Typography.Text type="secondary">{tr('从上方目录选择物品，或使用手动 prefab')}</Typography.Text>
                                )}
                            </div>
                        </div>

                        <div className={styles.operationFields}>
                            {giveMode === 'direct' ? (
                                <div className={styles.targetField}>
                                    <span className={styles.fieldLabel}>{tr('数量')}</span>
                                    <InputNumber
                                        min={1}
                                        max={100}
                                        precision={0}
                                        value={amount}
                                        onChange={(value) => setAmount(value ?? 1)}
                                        aria-label={tr('数量')}
                                        className={styles.amountInput}
                                    />
                                    <span className={styles.fieldHint}>{tr('范围 1–100 个')}</span>
                                </div>
                            ) : (
                                <div className={styles.batchPanel}>
                                    <div className={styles.batchControls}>
                                        <span className={styles.fieldLabel}>{tr('加入清单')}</span>
                                        <InputNumber
                                            min={1}
                                            max={100}
                                            precision={0}
                                            value={amount}
                                            onChange={(value) => setAmount(value ?? 1)}
                                            aria-label={tr('加入数量')}
                                            className={styles.amountInput}
                                        />
                                        <Button
                                            disabled={!selectedItem || !isValidPrefabAmount(amount)}
                                            onClick={() => {
                                                if (!selectedItem) return;
                                                addToCart(selectedItem.id, amount, true);
                                            }}
                                        >{tr('加入批量清单')}</Button>
                                        <span className={styles.fieldHint}>{trTpl('最多 {0} 项，单次每项 1–100 个', MAX_GIVE_ITEMS)}</span>
                                    </div>
                                    {cart.length > 0 ? (
                                        <div className={styles.cartList}>
                                            {cart.map((entry) => {
                                                const entryItem = catalogById.get(entry.prefab);
                                                return (
                                                    <div key={entry.prefab} className={styles.cartRow}>
                                                        <PrefabIcon prefab={entry.prefab} size={28} />
                                                        <span className={styles.cartCopy}>
                                                            <strong>{entryItem ? itemDisplayName(entryItem) : entry.prefab}</strong>
                                                            <code>{entry.prefab}</code>
                                                        </span>
                                                        <InputNumber
                                                            min={1}
                                                            max={100}
                                                            precision={0}
                                                            value={entry.amount}
                                                            aria-label={trTpl('{0} 数量', entryItem ? itemDisplayName(entryItem) : entry.prefab)}
                                                            onChange={(value) => setCart(updateCartAmount(cart, entry.prefab, value ?? entry.amount))}
                                                            className={styles.cartAmount}
                                                        />
                                                        <Button type="text" danger size="small" onClick={() => setCart(removeCartEntry(cart, entry.prefab))} aria-label={trTpl('移除 {0}', entry.prefab)}>×</Button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <Typography.Text type="secondary">{tr('批量清单为空。选择物品后设置数量并点击“加入批量清单”。')}</Typography.Text>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className={styles.operationAction}>
                            <div className={styles.targetLine}>
                                <GameGlyph name="survivors" size={15} />
                                <span>{tr('目标：')}{targetLabel}</span>
                            </div>
                            {giveMode === 'direct' ? (
                                <Button
                                    type="primary"
                                    danger={directArmed}
                                    size="large"
                                    icon={directArmed ? <ThunderboltOutlined /> : <SendOutlined />}
                                    loading={submitting}
                                    disabled={!selectedPlayer || !selectedItem || !directActionId || !isValidPrefabAmount(amount) || submitting}
                                    onClick={handleDirectClick}
                                >
                                    {submitting ? tr('提交中...') : directArmed ? tr('再次点击确认给予') : tr('给予物品')}
                                </Button>
                            ) : (
                                <Button
                                    type="primary"
                                    danger={batchArmed}
                                    size="large"
                                    icon={batchArmed ? <ThunderboltOutlined /> : <SendOutlined />}
                                    loading={submitting}
                                    disabled={!selectedPlayer || !batchActionAvailable || cart.length === 0 || submitting}
                                    onClick={handleBatchClick}
                                >
                                    {submitting ? tr('提交中...') : batchArmed ? tr('再次点击确认发放') : trTpl('发放批量清单（{0} 项）', cart.length)}
                                </Button>
                            )}
                            <span className={styles.fieldHint}>
                                {directArmed || batchArmed ? tr('再次点击按钮执行；修改参数或 8 秒后自动取消确认') : tr('需要连续点击两次确认，操作会记录审计与回执')}
                            </span>
                        </div>
                    </div>
                    <RunResultPanel result={result} error={submitError} targetName={selectedPlayer?.name || selectedPlayer?.kuId} targetKuId={selectedPlayer?.kuId} />
                </section>
            ) : null}

            {tab === 'character' ? (
                <section className={styles.catalogCard}>
                    <CharacterSuppliesPanel
                        key={`${selectedPlayer?.worldUuid || ''}:${selectedPlayer?.kuId || ''}`}
                        selectedPlayer={selectedPlayer}
                        catalogById={catalogById}
                        actionMeta={supplyMeta}
                        actionsError={actionsError}
                        actionsLoading={actionsQuery.isLoading}
                        onRecordRecent={rememberPrefabs}
                    />
                </section>
            ) : null}

            {tab === 'records' ? (
                <section className={styles.catalogCard}>
                    <HistoryTab scope={scope} />
                </section>
            ) : null}

            <footer className={styles.pageFooter}>
                <span>{tr('当前目标：')}{targetLabel}{onlineWorldName ? ` · ${onlineWorldName}` : ''}</span>
                <span>{tr('物品助手的发放由服务端白名单动作执行，并记录操作审计。')}</span>
            </footer>
        </div>
    );
}

export default function TooManyItemsPage() {
    const scope = usePlayerScope();
    if (scope.pending) return <StateView status="loading" rows={6} />;
    return <ItemAssistant scope={scope} />;
}
