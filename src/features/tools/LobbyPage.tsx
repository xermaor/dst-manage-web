import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Descriptions, Drawer, Input, Select, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import DataTable from '../../shared/ui/DataTable';
import PrefabTag from '../../shared/ui/PrefabTag';
import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import { describeSystemError, formatDateTime } from '../../entities/system/helpers';
import { formatJson } from '../../entities/player/helpers';
import styles from './tools.module.css';
interface LobbyServer {
    key: string;
    rowId: string;
    name: string;
    address: string;
    port: number | null;
    connected: number | null;
    maxConnections: number | null;
    mods: string;
    version: string;
    mode: string;
    season: string;
    password: string;
    pvp: string;
    region: string;
    platform: string;
    host: string;
    dedicated: boolean | null;
    labels: string[];
    raw: Record<string, unknown>;
}
interface LobbyListResult {
    items: LobbyServer[];
    total: number;
    page: number;
    pageSize: number;
    allCount: number | null;
    maxPage: number | null;
    lastUpdate: string;
    dateTime: string;
}
interface LobbyDetailPlayer {
    name: string;
    prefab: string;
    color: string;
    netId: string;
}
interface LobbyDetailMod {
    id: string;
    name: string;
    currentVersion: string;
    newVersion: string;
    clientDownload: boolean;
}
interface LobbyDetailView {
    players: LobbyDetailPlayer[];
    mods: LobbyDetailMod[];
    days: {
        day: number;
        elapsed: number;
        left: number;
        total: number;
    } | null;
    raw: unknown;
}
function textOf(record: Record<string, unknown>, keys: readonly string[]): string {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'string' && value.trim() !== '')
            return value.trim();
        if (typeof value === 'number' && Number.isFinite(value))
            return String(value);
    }
    return '';
}
function numberOf(record: Record<string, unknown>, keys: readonly string[]): number | null {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'number' && Number.isFinite(value))
            return value;
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            if (Number.isFinite(parsed))
                return parsed;
        }
    }
    return null;
}
function booleanOrNumberLabel(value: unknown): string {
    if (typeof value === 'boolean')
        return value ? tr("\u662F") : tr("\u5426");
    if (typeof value === 'number' && Number.isFinite(value)) {
        if (value === 1)
            return tr("\u662F");
        if (value === 0)
            return tr("\u5426");
        return String(value);
    }
    if (typeof value === 'string' && value.trim() !== '')
        return value.trim();
    return '';
}
function labelsOf(record: Record<string, unknown>): string[] {
    const sources = [record.Tags, record.tags, record.Labels, record.labels];
    const labels: string[] = [];
    for (const source of sources) {
        if (Array.isArray(source)) {
            for (const item of source) {
                if (typeof item === 'string' && item.trim())
                    labels.push(item.trim());
                else if (typeof item === 'number' && Number.isFinite(item))
                    labels.push(String(item));
            }
        }
        else if (typeof source === 'string' && source.trim()) {
            for (const part of source.split(/[,;，；]/)) {
                if (part.trim())
                    labels.push(part.trim());
            }
        }
    }
    return Array.from(new Set(labels));
}
function rowsFromUnknown(raw: unknown): Record<string, unknown>[] {
    if (!Array.isArray(raw))
        return [];
    const result: Record<string, unknown>[] = [];
    for (const item of raw) {
        if (isRecord(item))
            result.push(item);
    }
    return result;
}
function rowsFromLegacy(fieldsRaw: unknown, dataRaw: unknown): Record<string, unknown>[] {
    if (!Array.isArray(fieldsRaw) || !Array.isArray(dataRaw))
        return [];
    const fields = fieldsRaw.map((field) => (typeof field === 'string' ? field : ''));
    const rows: Record<string, unknown>[] = [];
    for (const row of dataRaw) {
        if (!Array.isArray(row))
            continue;
        const record: Record<string, unknown> = {};
        fields.forEach((field, index) => {
            if (field)
                record[field] = row[index];
        });
        rows.push(record);
    }
    return rows;
}
function extractRows(root: Record<string, unknown>): Record<string, unknown>[] {
    const legacy = isRecord(root.successinfo) ? root.successinfo : null;
    if (legacy) {
        const legacyRows = rowsFromLegacy(legacy.fields, legacy.data);
        if (legacyRows.length > 0 || Array.isArray(legacy.data))
            return legacyRows;
    }
    const direct = [
        root.List,
        root.list,
        root.items,
        root.records,
        root.data,
        isRecord(root.data) ? root.data.List : undefined,
        isRecord(root.data) ? root.data.list : undefined,
        isRecord(root.data) ? root.data.items : undefined,
        isRecord(root.data) ? root.data.records : undefined,
        isRecord(root.result) ? root.result.List : undefined,
        isRecord(root.result) ? root.result.list : undefined,
    ];
    for (const candidate of direct) {
        if (Array.isArray(candidate))
            return rowsFromUnknown(candidate);
    }
    return [];
}
function normalizeServer(record: Record<string, unknown>, index: number): LobbyServer {
    const address = textOf(record, ['Address', 'address', 'ip', 'IP', 'Ip', 'hostIp', 'HostIp']);
    const port = numberOf(record, ['Port', 'port']);
    const rowId = textOf(record, ['RowId', 'rowId', 'RowID', '__rowId', 'id', 'Id']);
    const name = textOf(record, ['Name', 'name', 'title', 'serverName']) || tr("\u672A\u547D\u540D\u670D\u52A1\u5668");
    const connected = numberOf(record, ['Connected', 'connected', 'players', 'Players', 'playerCount']);
    const maxConnections = numberOf(record, [
        'MaxConnections',
        'maxConnections',
        'maxconnections',
        'maxPlayers',
        'MaxPlayers',
        'capacity',
    ]);
    const modsRaw = record.Mods ?? record.mods ?? record.modCount;
    const mods = typeof modsRaw === 'boolean'
        ? (modsRaw ? tr("\u6709\u6A21\u7EC4") : tr("\u65E0\u6A21\u7EC4"))
        : typeof modsRaw === 'number' && Number.isFinite(modsRaw)
            ? modsRaw > 0 ? trTpl("{0} \u4E2A\u6A21\u7EC4", modsRaw) : tr("\u65E0\u6A21\u7EC4")
            : typeof modsRaw === 'string' && modsRaw.trim()
                ? modsRaw.trim()
                : '';
    return {
        key: rowId || `${address}:${port ?? ''}:${index}`,
        rowId,
        name,
        address,
        port,
        connected,
        maxConnections,
        mods,
        version: textOf(record, ['Version', 'version', 'v', 'gameVersion']),
        mode: textOf(record, ['Mode', 'mode', 'Intent', 'intent', 'gameMode']),
        season: textOf(record, ['Season', 'season']),
        password: booleanOrNumberLabel(record.Password ?? record.password),
        pvp: booleanOrNumberLabel(record.PVP ?? record.pvp ?? record.Pvp),
        region: textOf(record, ['Country', 'country', 'Region', 'region']),
        platform: textOf(record, ['Platform', 'platform']),
        host: textOf(record, ['Host', 'host', 'HostId', 'hostId']),
        dedicated: typeof (record.Dedicated ?? record.dedicated) === 'boolean'
            ? (record.Dedicated ?? record.dedicated) as boolean
            : null,
        labels: labelsOf(record),
        raw: record,
    };
}
function parseLobbyList(raw: unknown, requestedPage: number, requestedPageSize: number): LobbyListResult {
    const root: Record<string, unknown> = isRecord(raw) ? raw : {};
    const rows = extractRows(root);
    const items = rows.map((record, index) => normalizeServer(record, index));
    const legacy: Record<string, unknown> = isRecord(root.successinfo) ? root.successinfo : {};
    const nested: Record<string, unknown> = isRecord(root.data) ? root.data : {};
    const allCount = numberOf(root, ['AllCount', 'allCount', 'total', 'Total', 'total_count', 'TotalCount'])
        ?? numberOf(legacy, ['total', 'total_count', 'Total', 'allCount'])
        ?? numberOf(nested, ['AllCount', 'allCount', 'total', 'Total', 'total_count']);
    const maxPage = numberOf(root, ['MaxPage', 'maxPage', 'last_page', 'lastPage'])
        ?? numberOf(legacy, ['last_page', 'maxPage'])
        ?? numberOf(nested, ['MaxPage', 'maxPage', 'last_page']);
    const page = numberOf(root, ['Page', 'page', 'current_page'])
        ?? numberOf(legacy, ['current_page', 'page'])
        ?? requestedPage;
    const pageSize = requestedPageSize;
    const total = allCount !== null
        ? allCount
        : maxPage !== null && pageSize > 0
            ? maxPage * pageSize
            : items.length > 0
                ? Math.max(0, page - 1) * pageSize + items.length
                : 0;
    return {
        items,
        total,
        page,
        pageSize,
        allCount,
        maxPage,
        lastUpdate: textOf(root, ['LastUpdate', 'lastUpdate', 'updateTime'])
            || textOf(nested, ['LastUpdate', 'lastUpdate']),
        dateTime: textOf(root, ['DateTime', 'dateTime'])
            || textOf(nested, ['DateTime', 'dateTime']),
    };
}
function parseLobbyDetail(raw: unknown): LobbyDetailView {
    let source: unknown = raw;
    if (typeof source === 'string') {
        try {
            source = JSON.parse(source);
        }
        catch {
            source = {};
        }
    }
    if (isRecord(source) && isRecord(source.data) && !Array.isArray(source.Players) && !Array.isArray(source.ModsInfo)) {
        // Only unwrap `data` when the top-level object does not already carry detail fields.
        if (Array.isArray(source.data.Players) ||
            Array.isArray(source.data.ModsInfo) ||
            isRecord(source.data.DaysInfo)) {
            source = source.data;
        }
    }
    const record = isRecord(source) ? source : {};
    const playersRaw = record.Players ?? record.players;
    const players: LobbyDetailPlayer[] = Array.isArray(playersRaw)
        ? playersRaw
            .filter((item): item is Record<string, unknown> => isRecord(item))
            .map((item) => ({
            name: textOf(item, ['Name', 'name', 'nickname']) || tr("\u672A\u77E5\u73A9\u5BB6"),
            prefab: textOf(item, ['Prefab', 'prefab', 'character']),
            color: textOf(item, ['Color', 'color']),
            netId: textOf(item, ['NetId', 'netId', 'steamId', 'SteamId']),
        }))
        : [];
    const modsRaw = record.ModsInfo ?? record.modsInfo ?? record.Mods;
    const mods: LobbyDetailMod[] = Array.isArray(modsRaw)
        ? modsRaw
            .filter((item): item is Record<string, unknown> => isRecord(item))
            .map((item) => ({
            id: textOf(item, ['Id', 'id', 'WorkshopId', 'workshopId']),
            name: textOf(item, ['Name', 'name', 'title']) || tr("\u672A\u547D\u540D\u6A21\u7EC4"),
            currentVersion: textOf(item, ['CurrentVersion', 'currentVersion', 'version']),
            newVersion: textOf(item, ['NewVersion', 'newVersion']),
            clientDownload: item.IsClientDownload === true || item.isClientDownload === true,
        }))
        : [];
    const daysRaw = record.DaysInfo ?? record.daysInfo ?? record.days;
    let days: LobbyDetailView['days'] = null;
    if (isRecord(daysRaw)) {
        days = {
            day: numberOf(daysRaw, ['Day', 'day']) ?? 0,
            elapsed: numberOf(daysRaw, ['DaysElapsedInSeason', 'daysElapsedInSeason', 'elapsed']) ?? 0,
            left: numberOf(daysRaw, ['DaysLeftInSeason', 'daysLeftInSeason', 'left']) ?? 0,
            total: numberOf(daysRaw, ['TotalDaysSeason', 'totalDaysSeason', 'total']) ?? 0,
        };
    }
    return { players, mods, days, raw: source };
}
const PAGE_SIZE_OPTIONS = [
    { value: 10, label: tr("\u6BCF\u9875 10 \u6761") },
    { value: 20, label: tr("\u6BCF\u9875 20 \u6761") },
    { value: 50, label: tr("\u6BCF\u9875 50 \u6761") },
];
export default function LobbyPage() {
    const [nameInput, setNameInput] = useState('');
    const [pageSize, setPageSize] = useState(10);
    const [filter, setFilter] = useState({ name: '', current: 1, pageSize: 10 });
    const [detailTarget, setDetailTarget] = useState<LobbyServer | null>(null);
    const listQuery = useQuery({
        queryKey: ['v2', 'lobby', 'servers2', filter],
        queryFn: async ({ signal }) => {
            const raw = await api.get<unknown>('/api/v2/lobby/servers2', {
                query: {
                    current: filter.current,
                    pageSize: filter.pageSize,
                    name: filter.name || undefined,
                },
                signal,
            });
            return parseLobbyList(raw, filter.current, filter.pageSize);
        },
        staleTime: 10000,
        retry: false,
    });
    const detailQuery = useQuery({
        queryKey: ['v2', 'lobby', 'detail2', detailTarget?.rowId ?? ''],
        queryFn: async ({ signal }) => {
            if (!detailTarget?.rowId)
                throw new Error(tr("\u7F3A\u5C11\u670D\u52A1\u5668 RowId"));
            const raw = await api.get<unknown>('/api/v2/lobby/servers/detail2', {
                query: { rowId: detailTarget.rowId },
                signal,
            });
            if (isRecord(raw) && raw.success === false) {
                const message = textOf(raw, ['msg', 'message', 'error']) || tr("\u5927\u5385\u670D\u52A1\u8FD4\u56DE\u5931\u8D25");
                throw new Error(message);
            }
            return parseLobbyDetail(raw);
        },
        enabled: Boolean(detailTarget?.rowId),
        staleTime: 10000,
        retry: false,
    });
    const listError = describeSystemError(listQuery.error, tr("\u52A0\u8F7D\u5927\u5385\u670D\u52A1\u5668\u5217\u8868\u5931\u8D25"));
    const detailError = describeSystemError(detailQuery.error, tr("\u52A0\u8F7D\u670D\u52A1\u5668\u8BE6\u60C5\u5931\u8D25"));
    const result = listQuery.data;
    const servers = result?.items ?? [];
    const total = result?.total ?? 0;
    const runSearch = () => {
        const nextName = nameInput.trim();
        const nextFilter = { name: nextName, current: 1, pageSize };
        if (nextFilter.name === filter.name &&
            nextFilter.current === filter.current &&
            nextFilter.pageSize === filter.pageSize) {
            void listQuery.refetch();
            return;
        }
        setFilter(nextFilter);
    };
    const resetSearch = () => {
        setNameInput('');
        setPageSize(10);
        setFilter({ name: '', current: 1, pageSize: 10 });
    };
    const handlePageChange = (page: number, nextPageSize: number) => {
        setFilter((current) => ({
            ...current,
            current: nextPageSize !== current.pageSize ? 1 : page,
            pageSize: nextPageSize,
        }));
        if (nextPageSize !== pageSize)
            setPageSize(nextPageSize);
    };
    const handlePageSizeChange = (value: number) => {
        setPageSize(value);
        setFilter((current) => ({ ...current, current: 1, pageSize: value }));
    };
    const columns: TableColumnsType<LobbyServer> = [
        {
            title: tr("\u670D\u52A1\u5668\u540D\u79F0"),
            key: 'name',
            width: 280,
            render: (_value, server) => (<div className={styles.stack}>
                    <Typography.Text strong>{server.name}</Typography.Text>
                    <Space size={6} wrap>
                        {server.mode ? <Tag color="blue">{server.mode}</Tag> : null}
                        {server.season ? <Tag>{server.season}</Tag> : null}
                        {server.password === tr("\u662F") ? <Tag color="orange">{tr("\u5BC6\u7801\u623F")}</Tag> : null}
                        {server.pvp === tr("\u662F") ? <Tag color="red">PVP</Tag> : null}
                        {server.dedicated === false ? <Tag>{tr("\u975E\u4E13\u7528")}</Tag> : null}
                    </Space>
                </div>),
        },
        {
            title: tr("\u5730\u5740"),
            key: 'address',
            width: 210,
            render: (_value, server) => {
                const endpoint = server.address
                    ? `${server.address}${server.port !== null ? `:${server.port}` : ''}`
                    : '—';
                return server.address ? (<Typography.Text code copyable={{ text: endpoint }}>{endpoint}</Typography.Text>) : ('—');
            },
        },
        {
            title: tr("\u73A9\u5BB6"),
            key: 'players',
            width: 110,
            render: (_value, server) => {
                if (server.connected === null && server.maxConnections === null)
                    return '—';
                const connected = server.connected ?? 0;
                const max = server.maxConnections;
                return (<Typography.Text>
                        {connected}
                        {max !== null ? ` / ${max}` : ''}
                    </Typography.Text>);
            },
        },
        {
            title: tr("\u6A21\u7EC4"),
            dataIndex: 'mods',
            key: 'mods',
            width: 110,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u7248\u672C"),
            dataIndex: 'version',
            key: 'version',
            width: 120,
            render: (value: string) => <span className={styles.mono}>{value || '—'}</span>,
        },
        {
            title: tr("\u5730\u533A / \u5E73\u53F0"),
            key: 'region',
            width: 140,
            render: (_value, server) => (<Space size={4} wrap>
                    {server.region ? <Tag>{server.region}</Tag> : null}
                    {server.platform ? <Tag>{server.platform}</Tag> : null}
                    {!server.region && !server.platform ? '—' : null}
                </Space>),
        },
        {
            title: tr("\u6807\u7B7E"),
            key: 'labels',
            render: (_value, server) => (<Space size={4} wrap>
                    {server.labels.slice(0, 4).map((label) => (<Tag key={label}>{label}</Tag>))}
                    {server.labels.length > 4 ? <Tag>+{server.labels.length - 4}</Tag> : null}
                    {server.labels.length === 0 ? <Typography.Text type="secondary">—</Typography.Text> : null}
                </Space>),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 110,
            fixed: 'right',
            render: (_value, server) => (<Button size="small" disabled={!server.rowId} onClick={() => setDetailTarget(server)}>{tr("\u67E5\u770B\u8BE6\u60C5")}</Button>),
        },
    ];
    const detailPlayers = detailQuery.data?.players ?? [];
    const detailMods = detailQuery.data?.mods ?? [];
    const detailDays = detailQuery.data?.days ?? null;
    const detailPlayerColumns: TableColumnsType<LobbyDetailPlayer> = [
        {
            title: tr("\u73A9\u5BB6"),
            dataIndex: 'name',
            key: 'name',
        },
        {
            title: tr("\u89D2\u8272"),
            dataIndex: 'prefab',
            key: 'prefab',
            render: (value: string) => (value ? <PrefabTag prefab={value}/> : '—'),
        },
        {
            title: 'NetId',
            dataIndex: 'netId',
            key: 'netId',
            render: (value: string) => value ? (<Typography.Text code copyable={{ text: value }}>{value}</Typography.Text>) : '—',
        },
        {
            title: tr("\u989C\u8272"),
            dataIndex: 'color',
            key: 'color',
            render: (value: string) => value || '—',
        },
    ];
    const detailModColumns: TableColumnsType<LobbyDetailMod> = [
        {
            title: tr("\u6A21\u7EC4"),
            key: 'mod',
            render: (_value, mod) => (<Space orientation="vertical" size={2}>
                    <Typography.Text strong>{mod.name}</Typography.Text>
                    {mod.id ? <Typography.Text type="secondary" className={styles.mono}>{mod.id}</Typography.Text> : null}
                </Space>),
        },
        {
            title: tr("\u7248\u672C"),
            key: 'version',
            render: (_value, mod) => (<Space size={4} wrap>
                    <Tag>{tr("\u5F53\u524D")}{mod.currentVersion || '—'}</Tag>
                    {mod.newVersion && mod.newVersion !== mod.currentVersion ? (<Tag color="orange">{tr("\u6700\u65B0")}{mod.newVersion}</Tag>) : null}
                    {mod.clientDownload ? <Tag color="blue">{tr("\u5BA2\u6237\u7AEF\u4E0B\u8F7D")}</Tag> : null}
                </Space>),
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5927\u5385\u670D\u52A1\u5668\u5217\u8868")} description={tr("\u641C\u7D22\u516C\u5F00\u7684 Don't Starve Together \u670D\u52A1\u5668\uFF0C\u67E5\u770B\u5728\u7EBF\u4EBA\u6570\u3001\u6A21\u7EC4\u3001\u7248\u672C\u4E0E\u8BE6\u7EC6\u73A9\u5BB6\u4FE1\u606F\u3002")} actions={<Button icon={<ReloadOutlined />} loading={listQuery.isFetching} onClick={() => void listQuery.refetch()}>{tr("\u5237\u65B0")}</Button>}/>

            <Alert type="info" showIcon title={tr("\u6570\u636E\u6765\u6E90\uFF1A\u5927\u5385\u4EE3\u7406")} description={tr("\u5217\u8868\u4E0E\u8BE6\u60C5\u6765\u81EA\u9762\u677F\u540E\u7AEF\u4EE3\u7406\u7684\u5927\u5385/Klei \u5927\u5385\u955C\u50CF\u670D\u52A1\uFF08\u4F8B\u5982 dstserverlist\uFF09\u3002\u6570\u636E\u7531\u7B2C\u4E09\u65B9\u5927\u5385\u7F13\u5B58\u63D0\u4F9B\uFF0C\u53EF\u80FD\u5B58\u5728\u5EF6\u8FDF\u6216\u7F3A\u5931\uFF0C\u8BF7\u4EE5\u6E38\u620F\u5185\u5B9E\u9645\u670D\u52A1\u5668\u4FE1\u606F\u4E3A\u51C6\u3002")}/>

            <Card size="small">
                <Space wrap size={8} className={styles.fullWidth}>
                    <Input className={styles.filterInput} value={nameInput} onChange={(event) => setNameInput(event.target.value)} onPressEnter={runSearch} placeholder={tr("\u6309\u670D\u52A1\u5668\u540D\u79F0\u641C\u7D22")} allowClear maxLength={128} aria-label={tr("\u670D\u52A1\u5668\u540D\u79F0")}/>
                    <Select className={styles.filterSelect} value={pageSize} options={PAGE_SIZE_OPTIONS} onChange={handlePageSizeChange} aria-label={tr("\u6BCF\u9875\u6570\u91CF")}/>
                    <Button type="primary" icon={<SearchOutlined />} loading={listQuery.isFetching} onClick={runSearch}>{tr("\u641C\u7D22")}</Button>
                    <Button onClick={resetSearch}>{tr("\u91CD\u7F6E")}</Button>
                    {filter.name ? <Tag color="blue">{tr("\u7B5B\u9009\uFF1A")}{filter.name}</Tag> : null}
                </Space>
            </Card>

            {listQuery.isLoading && !result ? (<StateView status="loading" rows={6}/>) : listQuery.isError && !result ? (<StateView status="error" title={tr("\u52A0\u8F7D\u5927\u5385\u670D\u52A1\u5668\u5217\u8868\u5931\u8D25")} description={listError.message} requestId={listError.requestId} onRetry={() => void listQuery.refetch()}/>) : servers.length === 0 ? (<Card>
                    <StateView status="empty" title={filter.name ? tr("\u672A\u627E\u5230\u5339\u914D\u7684\u670D\u52A1\u5668") : tr("\u6682\u65E0\u5927\u5385\u670D\u52A1\u5668\u6570\u636E")} description={filter.name
                ? trTpl("\u6CA1\u6709\u540D\u79F0\u5305\u542B\u201C{0}\u201D\u7684\u670D\u52A1\u5668\uFF0C\u8BF7\u5C1D\u8BD5\u66F4\u6362\u5173\u952E\u8BCD\u6216\u6E05\u7A7A\u7B5B\u9009\u6761\u4EF6\u3002", filter.name) : tr("\u5927\u5385\u4EE3\u7406\u5F53\u524D\u672A\u8FD4\u56DE\u670D\u52A1\u5668\u6570\u636E\uFF0C\u53EF\u80FD\u662F\u7F51\u7EDC\u8D85\u65F6\u6216\u4E0A\u6E38\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002")} action={<Space wrap>
                                <Button onClick={resetSearch}>{tr("\u6E05\u7A7A\u7B5B\u9009")}</Button>
                                <Button onClick={() => void listQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                            </Space>}/>
                </Card>) : (<>
                    {listQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u670D\u52A1\u5668\u5217\u8868\u5931\u8D25")} description={listError.message}/>) : null}
                    <Card styles={{ body: { padding: 0 } }}>
                        <DataTable<LobbyServer> rowKey={(server) => server.key} columns={columns} dataSource={servers} loading={listQuery.isFetching} pagination={{
                current: result?.page ?? filter.current,
                pageSize: filter.pageSize,
                total,
                showSizeChanger: false,
                onChange: handlePageChange,
                showTotal: (value) => trTpl("\u5171 {0} \u53F0\u670D\u52A1\u5668", value),
            }} scroll={{ x: 1120 }} renderMobileCard={(server) => (<div className={styles.stack}>
                                    <div className={styles.cardTitle}>
                                        <Typography.Text strong>{server.name}</Typography.Text>
                                        <Button size="small" disabled={!server.rowId} onClick={() => setDetailTarget(server)}>{tr("\u67E5\u770B\u8BE6\u60C5")}</Button>
                                    </div>
                                    <span className={styles.mono}>
                                        {server.address ? `${server.address}${server.port !== null ? `:${server.port}` : ''}` : '—'}
                                    </span>
                                    <Space size={6} wrap>
                                        <Tag>{tr("\u73A9\u5BB6")}{server.connected ?? 0}
                                            {server.maxConnections !== null ? ` / ${server.maxConnections}` : ''}
                                        </Tag>
                                        {server.mode ? <Tag color="blue">{server.mode}</Tag> : null}
                                        {server.season ? <Tag>{server.season}</Tag> : null}
                                        {server.mods ? <Tag>{server.mods}</Tag> : null}
                                        {server.version ? <Tag>{tr("\u7248\u672C")}{server.version}</Tag> : null}
                                        {server.labels.slice(0, 3).map((label) => (<Tag key={label}>{label}</Tag>))}
                                    </Space>
                                </div>)}/>
                    </Card>
                    {result?.lastUpdate ? (<Typography.Text type="secondary">{tr("\u4E0A\u6B21\u66F4\u65B0\u65F6\u95F4\uFF1A")}{formatDateTime(result.lastUpdate)}
                        </Typography.Text>) : null}
                </>)}

            <Drawer open={Boolean(detailTarget)} onClose={() => setDetailTarget(null)} title={detailTarget ? trTpl("\u670D\u52A1\u5668\u8BE6\u60C5\uFF1A{0}", detailTarget.name) : tr("\u670D\u52A1\u5668\u8BE6\u60C5")} width={760} destroyOnHidden>
                {detailTarget ? (<div className={styles.stack}>
                        <Descriptions size="small" column={{ xs: 1, sm: 2 }} items={[
                { key: 'name', label: tr("\u540D\u79F0"), children: detailTarget.name },
                {
                    key: 'address',
                    label: tr("\u5730\u5740"),
                    children: detailTarget.address
                        ? `${detailTarget.address}${detailTarget.port !== null ? `:${detailTarget.port}` : ''}`
                        : '—',
                },
                {
                    key: 'players',
                    label: tr("\u73A9\u5BB6"),
                    children: `${detailTarget.connected ?? 0}${detailTarget.maxConnections !== null ? ` / ${detailTarget.maxConnections}` : ''}`,
                },
                { key: 'mode', label: tr("\u6A21\u5F0F / \u503E\u5411"), children: detailTarget.mode || '—' },
                { key: 'season', label: tr("\u5B63\u8282"), children: detailTarget.season || '—' },
                { key: 'version', label: tr("\u7248\u672C"), children: detailTarget.version || '—' },
                { key: 'mods', label: tr("\u6A21\u7EC4"), children: detailTarget.mods || '—' },
                { key: 'host', label: tr("\u4E3B\u673A ID"), children: detailTarget.host || '—' },
                {
                    key: 'flags',
                    label: tr("\u72B6\u6001"),
                    children: (<Space size={6} wrap>
                                            <Tag>{tr("\u5BC6\u7801\uFF1A")}{detailTarget.password || '—'}</Tag>
                                            <Tag>PVP：{detailTarget.pvp || '—'}</Tag>
                                            {detailTarget.region ? <Tag>{detailTarget.region}</Tag> : null}
                                            {detailTarget.platform ? <Tag>{detailTarget.platform}</Tag> : null}
                                        </Space>),
                },
                {
                    key: 'labels',
                    label: tr("\u6807\u7B7E"),
                    children: detailTarget.labels.length > 0 ? (<Space size={4} wrap>
                                            {detailTarget.labels.map((label) => (<Tag key={label}>{label}</Tag>))}
                                        </Space>) : '—',
                },
                {
                    key: 'rowId',
                    label: 'RowId',
                    children: detailTarget.rowId ? (<Typography.Text code copyable={{ text: detailTarget.rowId }}>
                                            {detailTarget.rowId}
                                        </Typography.Text>) : '—',
                },
            ]}/>

                        {detailQuery.isLoading && !detailQuery.data ? (<StateView status="loading" rows={5} compact/>) : detailQuery.isError && !detailQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u670D\u52A1\u5668\u8BE6\u60C5\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                                        <span>{detailError.message}</span>
                                        <Typography.Text type="secondary">{tr("\u5927\u5385\u4EE3\u7406\u53EF\u80FD\u8D85\u65F6\u6216\u8BE5\u670D\u52A1\u5668\u8BE6\u60C5\u6682\u4E0D\u53EF\u7528\uFF0C\u4ECD\u53EF\u53C2\u8003\u4E0A\u65B9\u7684\u5217\u8868\u4FE1\u606F\u3002")}</Typography.Text>
                                    </Space>} requestId={detailError.requestId} compact onRetry={() => void detailQuery.refetch()}/>) : detailQuery.data ? (<>
                                {detailQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u670D\u52A1\u5668\u8BE6\u60C5\u5931\u8D25")} description={detailError.message}/>) : null}
                                {detailDays ? (<Card size="small" title={tr("\u4E16\u754C\u5929\u6570")}>
                                        <Space size={8} wrap>
                                            <Tag color="blue">{tr("\u7B2C")}{detailDays.day}{tr("\u5929")}</Tag>
                                            <Tag>{tr("\u672C\u5B63\u8282\u5DF2\u8FC7")}{detailDays.elapsed}{tr("\u5929")}</Tag>
                                            <Tag>{tr("\u5269\u4F59")}{detailDays.left}{tr("\u5929")}</Tag>
                                            <Tag>{tr("\u5B63\u8282\u603B\u957F")}{detailDays.total}{tr("\u5929")}</Tag>
                                        </Space>
                                    </Card>) : null}
                                <Card size="small" title={trTpl("\u5728\u7EBF\u73A9\u5BB6\uFF08{0}\uFF09", detailPlayers.length)}>
                                    {detailPlayers.length === 0 ? (<Typography.Text type="secondary">{tr("\u8BE6\u60C5\u4E2D\u672A\u8FD4\u56DE\u73A9\u5BB6\u5217\u8868\u3002")}</Typography.Text>) : (<DataTable<LobbyDetailPlayer> rowKey={(player, index) => `${player.netId}-${player.name}-${index ?? 0}`} columns={detailPlayerColumns} dataSource={detailPlayers} pagination={false} size="small" scroll={{ x: 520 }}/>)}
                                </Card>
                                <Card size="small" title={trTpl("\u6A21\u7EC4\u4FE1\u606F\uFF08{0}\uFF09", detailMods.length)}>
                                    {detailMods.length === 0 ? (<Typography.Text type="secondary">{tr("\u8BE6\u60C5\u4E2D\u672A\u8FD4\u56DE\u6A21\u7EC4\u5217\u8868\u3002")}</Typography.Text>) : (<DataTable<LobbyDetailMod> rowKey={(mod, index) => `${mod.id}-${mod.name}-${index ?? 0}`} columns={detailModColumns} dataSource={detailMods} pagination={{ pageSize: 10, showSizeChanger: false }} size="small" scroll={{ x: 520 }}/>)}
                                </Card>
                                <Collapse size="small" items={[
                    {
                        key: 'raw',
                        label: tr("\u539F\u59CB\u8BE6\u60C5 JSON"),
                        children: (<pre className={styles.rawPreview}>
                                                    {formatJson(detailQuery.data.raw)}
                                                </pre>),
                    },
                ]}/>
                            </>) : null}
                    </div>) : null}
            </Drawer>
        </div>);
}
