import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, InputNumber, Select, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import { ReloadOutlined, SendOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import DataTable from '../../shared/ui/DataTable';
import { message } from '../../lib/feedback';
import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import { formatDateTime, operationStatusLabel, operationStatusTone, parseJsonValue, summarizeResults, } from '../../entities/player/helpers';
import { operationResponseSchema, type OperationHistoryItem, type OperationResponse, } from '../../entities/player/schemas';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import { fetchOnlinePlayers, fetchPlayerActions, fetchPlayerOperations, playerKeys, } from '../players/api';
import { describePlayerError } from '../players/errors';
import OperationResultView from '../players/OperationResultView';
import styles from './tools.module.css';
interface GiveItemFormValues {
    kuId?: string;
    prefab?: string;
    amount?: number;
}
const PREFAB_PATTERN = /^[a-z0-9_]{1,64}$/;
function describeGiveParams(raw: string): string {
    const parsed = parseJsonValue(raw);
    if (isRecord(parsed)) {
        const prefab = typeof parsed.prefab === 'string' ? parsed.prefab : '';
        const amountRaw = parsed.amount;
        const amount = typeof amountRaw === 'number'
            ? amountRaw
            : typeof amountRaw === 'string'
                ? Number(amountRaw)
                : Number.NaN;
        if (prefab) {
            return Number.isFinite(amount) && amount > 0 ? `${prefab} × ${amount}` : prefab;
        }
    }
    return raw || '—';
}
function parseGiveItemRequest(raw: unknown): OperationResponse {
    return operationResponseSchema.parse(raw);
}
export default function TooManyItemsPage() {
    const queryClient = useQueryClient();
    const [form] = Form.useForm<GiveItemFormValues>();
    const [worldFilter, setWorldFilter] = useState('all');
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<OperationResponse | null>(null);
    const [submitError, setSubmitError] = useState<{
        message: string;
        requestId?: string;
        status?: number;
    } | null>(null);
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 30000,
        retry: false,
    });
    const onlineQuery = useQuery({
        queryKey: playerKeys.online(worldFilter),
        queryFn: ({ signal }) => fetchOnlinePlayers(worldFilter, signal),
        staleTime: 2000,
        retry: false,
    });
    const actionsQuery = useQuery({
        queryKey: playerKeys.actions,
        queryFn: ({ signal }) => fetchPlayerActions(signal),
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const historyFilter = useMemo(() => ({ action: 'give_item', page: 1, pageSize: 10 }), []);
    const historyQuery = useQuery({
        queryKey: playerKeys.operations(historyFilter),
        queryFn: ({ signal }) => fetchPlayerOperations(historyFilter, signal),
        staleTime: 5000,
        retry: false,
    });
    const onlinePlayers = useMemo(() => {
        const worlds = onlineQuery.data?.worlds ?? [];
        const players = [];
        for (const world of worlds) {
            for (const player of world.players) {
                players.push({
                    ...player,
                    worldUuid: player.worldUuid || world.worldUuid,
                });
            }
        }
        return players;
    }, [onlineQuery.data]);
    const worldOptions = useMemo(() => {
        const map = new Map<string, string>();
        for (const world of worldsQuery.data ?? []) {
            map.set(world.uuid, world.name ? `${world.name} (${world.uuid})` : world.uuid);
        }
        for (const world of onlineQuery.data?.worlds ?? []) {
            if (world.worldUuid && !map.has(world.worldUuid)) {
                map.set(world.worldUuid, world.worldUuid);
            }
        }
        const options = [
            { value: 'all', label: tr("\u5168\u90E8\u4E16\u754C\uFF08\u6309\u73A9\u5BB6\u6240\u5728\u4E16\u754C\u6267\u884C\uFF09") },
            ...Array.from(map, ([value, label]) => ({ value, label })),
        ];
        if (worldFilter !== 'all' && !map.has(worldFilter)) {
            options.push({ value: worldFilter, label: worldFilter });
        }
        return options;
    }, [worldsQuery.data, onlineQuery.data, worldFilter]);
    const playerOptions = useMemo(() => onlinePlayers
        .filter((player) => player.kuId)
        .map((player) => ({
        value: player.kuId,
        label: `${player.name || tr("\u672A\u77E5\u73A9\u5BB6")} (${player.kuId})${player.worldUuid ? ` · ${player.worldUuid}` : ''}`,
    })), [onlinePlayers]);
    const selectedKuId = Form.useWatch('kuId', form);
    const selectedPlayer = onlinePlayers.find((player) => player.kuId === selectedKuId);
    const selectedActions = actionsQuery.data ?? [];
    const giveItemMeta = selectedActions.find((meta) => meta.id === 'give_item');
    const giveItemsMeta = selectedActions.find((meta) => meta.id === 'give_items');
    const giveMeta = giveItemMeta ?? giveItemsMeta;
    const useGiveItemsFallback = !giveItemMeta && Boolean(giveItemsMeta);
    const actionUnavailable = actionsQuery.isSuccess && (!giveMeta || !giveMeta.enabled);
    const verificationNote = (giveItemMeta ?? giveMeta)?.verificationNote?.trim() ?? '';
    const actionsError = actionsQuery.isError
        ? describePlayerError(actionsQuery.error, tr("\u52A0\u8F7D\u52A8\u4F5C\u76EE\u5F55\u5931\u8D25"))
        : null;
    const onlineError = onlineQuery.isError
        ? describePlayerError(onlineQuery.error, tr("\u52A0\u8F7D\u5728\u7EBF\u73A9\u5BB6\u5931\u8D25"))
        : null;
    const historyError = historyQuery.isError
        ? describePlayerError(historyQuery.error, tr("\u52A0\u8F7D\u6700\u8FD1\u64CD\u4F5C\u5386\u53F2\u5931\u8D25"))
        : null;
    const submitDisabled = submitting ||
        actionsQuery.isLoading ||
        actionsQuery.isError ||
        actionUnavailable ||
        onlinePlayers.length === 0;
    const handleWorldChange = (value: string) => {
        setWorldFilter(value);
        form.setFieldValue('kuId', undefined);
        setSubmitError(null);
    };
    const handleSubmit = async () => {
        let values: GiveItemFormValues;
        try {
            values = await form.validateFields();
        }
        catch {
            return;
        }
        if (actionUnavailable || actionsQuery.isError) {
            message.error(tr("\u7ED9\u4E88\u7269\u54C1\u52A8\u4F5C\u4E0D\u53EF\u7528\uFF0C\u8BF7\u68C0\u67E5\u52A8\u4F5C\u76EE\u5F55\u72B6\u6001"));
            return;
        }
        const kuId = (values.kuId ?? '').trim();
        const prefab = (values.prefab ?? '').trim();
        const amount = Math.trunc(Number(values.amount ?? 1));
        if (!kuId) {
            message.error(tr("\u8BF7\u9009\u62E9\u5728\u7EBF\u73A9\u5BB6"));
            return;
        }
        if (!prefab || !PREFAB_PATTERN.test(prefab)) {
            message.error(tr("prefab \u4EC5\u5141\u8BB8\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u548C\u4E0B\u5212\u7EBF\uFF0C\u957F\u5EA6 1-64"));
            return;
        }
        if (!Number.isInteger(amount) || amount < 1 || amount > 100) {
            message.error(tr("\u6570\u91CF\u5FC5\u987B\u662F 1-100 \u7684\u6574\u6570"));
            return;
        }
        const player = onlinePlayers.find((item) => item.kuId === kuId);
        const worldUuid = worldFilter !== 'all'
            ? worldFilter
            : player?.worldUuid ?? '';
        if (!worldUuid) {
            setSubmitError({
                message: tr("\u65E0\u6CD5\u786E\u5B9A\u73A9\u5BB6\u6240\u5728\u4E16\u754C\uFF0C\u8BF7\u9009\u62E9\u5177\u4F53\u4E16\u754C\u540E\u91CD\u8BD5\uFF0C\u6216\u5728\u73A9\u5BB6\u4E2D\u5FC3\u786E\u8BA4\u8BE5\u73A9\u5BB6\u5728\u7EBF\u4E8E\u54EA\u4E2A\u4E16\u754C"),
            });
            return;
        }
        const requestBody = useGiveItemsFallback
            ? {
                worldUuid,
                playerIds: [kuId],
                action: 'give_items',
                params: { items: [{ prefab, amount }] },
                confirm: true,
            }
            : {
                worldUuid,
                playerIds: [kuId],
                action: 'give_item',
                params: { prefab, amount },
                confirm: true,
            };
        setSubmitting(true);
        setSubmitError(null);
        setResult(null);
        try {
            const raw = await api.post<unknown>('/api/v2/players/operations', requestBody);
            const response = parseGiveItemRequest(raw);
            setResult(response);
            const summary = summarizeResults(response.results);
            if (response.jobId !== null) {
                message.success(trTpl("\u5DF2\u63D0\u4EA4\u540E\u53F0\u4EFB\u52A1 #{0}", response.jobId));
            }
            else if (summary.failed > 0 || summary.other > 0) {
                message.warning(tr("\u64CD\u4F5C\u5DF2\u63D0\u4EA4\uFF0C\u4F46\u5B58\u5728\u672A\u786E\u8BA4\u6216\u5931\u8D25\u7684\u7ED3\u679C\uFF0C\u8BF7\u67E5\u770B\u4E0B\u65B9\u660E\u7EC6"));
            }
            else {
                message.success(trTpl("\u5DF2\u5411 {0} \u63D0\u4EA4\u7ED9\u4E88\u7269\u54C1\u64CD\u4F5C", player?.name || kuId));
            }
            await queryClient.invalidateQueries({ queryKey: playerKeys.operationsAll });
        }
        catch (error) {
            const info = describePlayerError(error, tr("\u7ED9\u4E88\u7269\u54C1\u5931\u8D25"));
            setSubmitError({
                message: info.message,
                requestId: info.requestId,
                status: info.status,
            });
            message.error(info.message);
        }
        finally {
            setSubmitting(false);
        }
    };
    const historyColumns: TableColumnsType<OperationHistoryItem> = [
        {
            title: tr("\u65F6\u95F4"),
            dataIndex: 'createdAt',
            key: 'createdAt',
            width: 170,
            render: (value: string) => formatDateTime(value),
        },
        {
            title: tr("\u73A9\u5BB6"),
            key: 'player',
            render: (_value, row) => (<div className={styles.stack}>
                    <Typography.Text strong>{row.name || tr("\u672A\u77E5\u73A9\u5BB6")}</Typography.Text>
                    {row.kuId ? (<Typography.Text code copyable={{ text: row.kuId }} className={styles.mono}>
                            {row.kuId}
                        </Typography.Text>) : null}
                </div>),
        },
        {
            title: tr("\u53C2\u6570"),
            dataIndex: 'params',
            key: 'params',
            render: (value: string) => <span className={styles.mono}>{describeGiveParams(value)}</span>,
        },
        {
            title: tr("\u72B6\u6001"),
            dataIndex: 'status',
            key: 'status',
            width: 110,
            render: (status: string) => (<StatusPill status={operationStatusTone(status)}>
                    {operationStatusLabel(status)}
                </StatusPill>),
        },
        {
            title: tr("\u7ED3\u679C"),
            key: 'result',
            render: (_value, row) => (<div className={styles.stack}>
                    <Typography.Text>{row.message || '—'}</Typography.Text>
                    {row.errorCode ? (<Typography.Text type="danger" className={styles.mono}>{tr("\u9519\u8BEF\u7801\uFF1A")}{row.errorCode}
                        </Typography.Text>) : null}
                </div>),
        },
        {
            title: tr("\u4E16\u754C"),
            dataIndex: 'worldUuid',
            key: 'worldUuid',
            width: 130,
            render: (value: string) => value || '—',
        },
    ];
    const historyItems = historyQuery.data?.items ?? [];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u7269\u54C1\u7ED9\u4E88\uFF08TooManyItems\uFF09")} description={tr("\u4F7F\u7528\u670D\u52A1\u7AEF\u7C7B\u578B\u5316\u52A8\u4F5C give_item \u5411\u5728\u7EBF\u73A9\u5BB6\u7ED9\u4E88\u6307\u5B9A prefab \u7684\u7269\u54C1\uFF0C\u64CD\u4F5C\u4F1A\u8BB0\u5F55\u5BA1\u8BA1\u4E0E\u5386\u53F2\u3002")} actions={<Space wrap size={8}>
                        <Button icon={<ReloadOutlined />} loading={onlineQuery.isFetching} onClick={() => void onlineQuery.refetch()}>{tr("\u5237\u65B0\u5728\u7EBF\u73A9\u5BB6")}</Button>
                        <Link to="/players">
                            <Button type="primary">{tr("\u524D\u5F80\u73A9\u5BB6\u4E2D\u5FC3")}</Button>
                        </Link>
                    </Space>}/>

            <Alert type="info" showIcon title={tr("\u670D\u52A1\u7AEF\u7C7B\u578B\u5316\u52A8\u4F5C")} description={tr("\u672C\u5DE5\u5177\u901A\u8FC7 /api/v2/players/operations \u63D0\u4EA4 give_item \u52A8\u4F5C\uFF0C\u7531\u670D\u52A1\u7AEF\u6821\u9A8C\u73A9\u5BB6\u5728\u7EBF\u72B6\u6001\u3001prefab \u683C\u5F0F\u4E0E\u6570\u91CF\u8303\u56F4\uFF0C\u5E76\u5728\u6267\u884C\u540E\u5C1D\u8BD5\u6838\u5B9E\u7ED3\u679C\u3002\u65E7\u7248\u524D\u7AEF\u62FC\u63A5 Lua \u7684 TooManyItemsPlus \u5DF2\u8FC1\u79FB\u4E3A\u670D\u52A1\u7AEF\u52A8\u4F5C\u3002")}/>

            <Card size="small" title={tr("\u52A8\u4F5C\u76EE\u5F55\u72B6\u6001")}>
                <div className={styles.stack}>
                    {actionsQuery.isLoading ? (<Typography.Text type="secondary">{tr("\u6B63\u5728\u52A0\u8F7D\u670D\u52A1\u7AEF\u52A8\u4F5C\u76EE\u5F55\u2026")}</Typography.Text>) : actionsError ? (<Alert type="error" showIcon title={tr("\u52A0\u8F7D\u52A8\u4F5C\u76EE\u5F55\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                                    <span>{actionsError.message}</span>
                                    {actionsError.requestId ? (<Typography.Text type="secondary">
                                            Request ID: <Typography.Text code copyable={{ text: actionsError.requestId }}>{actionsError.requestId}</Typography.Text>
                                        </Typography.Text>) : null}
                                </Space>} action={<Button size="small" onClick={() => void actionsQuery.refetch()}>{tr("\u91CD\u8BD5")}</Button>}/>) : actionUnavailable ? (<Alert type="warning" showIcon title={tr("\u7ED9\u4E88\u7269\u54C1\u52A8\u4F5C\u5F53\u524D\u4E0D\u53EF\u7528")} description={verificationNote || tr("\u670D\u52A1\u7AEF\u52A8\u4F5C\u76EE\u5F55\u672A\u542F\u7528 give_item / give_items\uFF0C\u8BF7\u68C0\u67E5\u670D\u52A1\u7AEF\u7248\u672C\u3001FL \u6027\u80FD\u8865\u4E01\u6216\u76F8\u5173\u914D\u7F6E\u540E\u518D\u8BD5\u3002")}/>) : (<Space wrap size={8}>
                            <Tag color="green">{tr("\u52A8\u4F5C\u76EE\u5F55\u53EF\u7528\uFF1A")}{giveItemMeta ? actionLabelText(giveItemMeta.id) : tr("give_items\uFF08\u517C\u5BB9\uFF09")}
                            </Tag>
                            {giveMeta?.risk ? <Tag color={giveMeta.risk === 'high' ? 'red' : 'orange'}>{tr("\u98CE\u9669\uFF1A")}{giveMeta.risk}</Tag> : null}
                            {giveMeta?.verify ? <Tag>{tr("\u6821\u9A8C\uFF1A")}{giveMeta.verify}</Tag> : null}
                            {useGiveItemsFallback ? <Tag color="orange">{tr("give_item \u672A\u627E\u5230\uFF0C\u5C06\u4F7F\u7528 give_items \u517C\u5BB9\u63D0\u4EA4")}</Tag> : null}
                        </Space>)}
                    {verificationNote && !actionUnavailable ? (<Alert type="warning" showIcon title={tr("\u52A8\u4F5C\u9A8C\u8BC1\u8BF4\u660E")} description={verificationNote}/>) : null}
                </div>
            </Card>

            <Card size="small" title={tr("\u7ED9\u4E88\u7269\u54C1")}>
                <Form<GiveItemFormValues> form={form} layout="vertical" initialValues={{ amount: 1 }} onFinish={() => void handleSubmit()} disabled={actionUnavailable || actionsQuery.isError}>
                    <div className={styles.formGrid}>
                        <Form.Item label={tr("\u4E16\u754C")}>
                            <Select value={worldFilter} loading={worldsQuery.isLoading} options={worldOptions} onChange={handleWorldChange} aria-label={tr("\u9009\u62E9\u4E16\u754C")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u5728\u7EBF\u73A9\u5BB6")} name="kuId" rules={[{ required: true, message: tr("\u8BF7\u9009\u62E9\u4E00\u540D\u5728\u7EBF\u73A9\u5BB6") }]} extra={onlineError
            ? trTpl("\u5728\u7EBF\u73A9\u5BB6\u52A0\u8F7D\u5931\u8D25\uFF1A{0}", onlineError.message) : tr("\u4EC5\u5217\u51FA\u5F53\u524D\u4E16\u754C\u7B5B\u9009\u8303\u56F4\u5185\u7684\u5728\u7EBF\u73A9\u5BB6\uFF1B\u8BE5\u52A8\u4F5C\u8981\u6C42\u73A9\u5BB6\u5728\u7EBF\u3002")}>
                            <Select showSearch optionFilterProp="label" allowClear loading={onlineQuery.isFetching} options={playerOptions} placeholder={onlineQuery.isFetching
            ? tr("\u52A0\u8F7D\u5728\u7EBF\u73A9\u5BB6\u2026") : onlinePlayers.length === 0
            ? tr("\u5F53\u524D\u4E16\u754C\u6682\u65E0\u5728\u7EBF\u73A9\u5BB6") : tr("\u9009\u62E9\u5728\u7EBF\u73A9\u5BB6\uFF08\u652F\u6301\u641C\u7D22\u540D\u79F0\u6216 KuID\uFF09")} notFoundContent={onlineError?.message ?? tr("\u5F53\u524D\u4E16\u754C\u6682\u65E0\u5728\u7EBF\u73A9\u5BB6\uFF0C\u8BF7\u5207\u6362\u4E16\u754C\u6216\u5237\u65B0\u540E\u91CD\u8BD5")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u7269\u54C1 Prefab")} name="prefab" rules={[
            { required: true, message: tr("\u8BF7\u8F93\u5165\u7269\u54C1 prefab") },
            {
                pattern: PREFAB_PATTERN,
                message: tr("prefab \u4EC5\u5141\u8BB8\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u548C\u4E0B\u5212\u7EBF\uFF0C\u957F\u5EA6 1-64"),
            },
        ]} extra={tr("\u683C\u5F0F\uFF1A^[a-z0-9_]+$\uFF0C\u4F8B\u5982 berries\u3001log\u3001goldnugget\uFF08\u6700\u957F 64 \u4E2A\u5B57\u7B26\uFF09")}>
                            <Input placeholder={tr("\u4F8B\u5982 berries")} maxLength={64} allowClear autoComplete="off"/>
                        </Form.Item>
                        <Form.Item label={tr("\u6570\u91CF")} name="amount" rules={[
            { required: true, message: tr("\u8BF7\u8F93\u5165\u6570\u91CF") },
            {
                type: 'integer',
                min: 1,
                max: 100,
                message: tr("\u6570\u91CF\u5FC5\u987B\u662F 1-100 \u7684\u6574\u6570"),
            },
        ]} extra={tr("\u53EF\u7ED9\u4E88\u6570\u91CF\u8303\u56F4 1-100\uFF0C\u9ED8\u8BA4 1")}>
                            <InputNumber min={1} max={100} precision={0} step={1} style={{ width: '100%' }}/>
                        </Form.Item>
                    </div>

                    <div className={styles.toolbar}>
                        <Space wrap size={8}>
                            {selectedPlayer ? (<Tag color="blue">{tr("\u76EE\u6807\uFF1A")}{selectedPlayer.name || selectedPlayer.kuId}（{selectedPlayer.worldUuid || tr("\u672A\u77E5\u4E16\u754C")}）
                                </Tag>) : (<Typography.Text type="secondary">{tr("\u8BF7\u9009\u62E9\u5728\u7EBF\u73A9\u5BB6\u5E76\u586B\u5199 prefab \u4E0E\u6570\u91CF")}</Typography.Text>)}
                        </Space>
                        <Button type="primary" htmlType="submit" icon={<SendOutlined />} loading={submitting} disabled={submitDisabled}>{tr("\u786E\u8BA4\u7ED9\u4E88\u7269\u54C1")}</Button>
                    </div>
                </Form>
            </Card>

            {submitError ? (<Alert type="error" showIcon closable title={tr("\u7ED9\u4E88\u7269\u54C1\u5931\u8D25")} onClose={() => setSubmitError(null)} description={<Space orientation="vertical" size={4}>
                            <span>{submitError.message}</span>
                            {submitError.status ? (<Typography.Text type="secondary">{tr("\u72B6\u6001\u7801\uFF1A")}{submitError.status}
                                    {submitError.requestId ? ` · Request ID: ${submitError.requestId}` : ''}
                                </Typography.Text>) : submitError.requestId ? (<Typography.Text type="secondary">
                                    Request ID: <Typography.Text code copyable={{ text: submitError.requestId }}>{submitError.requestId}</Typography.Text>
                                </Typography.Text>) : null}
                        </Space>}/>) : null}

            {result ? (<Card size="small" title={tr("\u6267\u884C\u7ED3\u679C")} extra={<Link to="/players">
                            <Button type="link" size="small">{tr("\u524D\u5F80\u73A9\u5BB6\u4E2D\u5FC3\u67E5\u770B\u8BE6\u60C5")}</Button>
                        </Link>}>
                    <OperationResultView response={result} targetNames={selectedPlayer
                ? { [selectedPlayer.kuId]: selectedPlayer.name || selectedPlayer.kuId }
                : undefined}/>
                </Card>) : null}

            <Card size="small" title={tr("\u6700\u8FD1\u7ED9\u4E88\u8BB0\u5F55\uFF08give_item\uFF09")} extra={<Space wrap size={8}>
                        <Button size="small" icon={<ReloadOutlined />} loading={historyQuery.isFetching} onClick={() => void historyQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                        <Link to="/players">
                            <Button type="link" size="small">{tr("\u5728\u73A9\u5BB6\u4E2D\u5FC3\u67E5\u770B\u5B8C\u6574\u5386\u53F2")}</Button>
                        </Link>
                    </Space>}>
                {historyQuery.isLoading && !historyQuery.data ? (<StateView status="loading" rows={4}/>) : historyError && !historyQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u6700\u8FD1\u64CD\u4F5C\u5386\u53F2\u5931\u8D25")} description={historyError.message} requestId={historyError.requestId} onRetry={() => void historyQuery.refetch()}/>) : historyItems.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u7ED9\u4E88\u7269\u54C1\u8BB0\u5F55")} description={tr("\u6210\u529F\u63D0\u4EA4 give_item \u64CD\u4F5C\u540E\uFF0C\u6700\u8FD1 10 \u6761\u8BB0\u5F55\u4F1A\u663E\u793A\u5728\u8FD9\u91CC\uFF1B\u5B8C\u6574\u5386\u53F2\u53EF\u5728\u73A9\u5BB6\u4E2D\u5FC3\u7684\u64CD\u4F5C\u5386\u53F2\u6807\u7B7E\u4E2D\u67E5\u770B\u3002")}/>) : (<>
                        {historyError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u6700\u8FD1\u8BB0\u5F55\u5931\u8D25")} description={historyError.message} style={{ marginBottom: 12 }}/>) : null}
                        <DataTable<OperationHistoryItem> rowKey={(row, index) => `${row.id}-${row.createdAt}-${index ?? 0}`} columns={historyColumns} dataSource={historyItems} pagination={false} scroll={{ x: 860 }} renderMobileCard={(row) => (<div className={styles.stack}>
                                    <div className={styles.cardTitle}>
                                        <Typography.Text strong>{row.name || row.kuId || tr("\u672A\u77E5\u73A9\u5BB6")}</Typography.Text>
                                        <StatusPill status={operationStatusTone(row.status)}>
                                            {operationStatusLabel(row.status)}
                                        </StatusPill>
                                    </div>
                                    <span className={styles.muted}>{formatDateTime(row.createdAt)}</span>
                                    <span className={styles.mono}>{describeGiveParams(row.params)}</span>
                                    {row.message ? <Typography.Text>{row.message}</Typography.Text> : null}
                                    {row.errorCode ? (<Typography.Text type="danger" className={styles.mono}>{tr("\u9519\u8BEF\u7801\uFF1A")}{row.errorCode}
                                        </Typography.Text>) : null}
                                </div>)}/>
                    </>)}
            </Card>
        </div>);
}
function actionLabelText(id: string): string {
    return id === 'give_item' ? tr("\u7ED9\u4E88\u7269\u54C1\uFF08give_item\uFF09") : tr("\u6279\u91CF\u7ED9\u4E88\u7269\u54C1\uFF08give_items\uFF09");
}
