import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Descriptions, Space, Switch, Tag, Typography } from 'antd';
import { CloudDownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { message } from '../../lib/feedback';
import { describeSystemError, formatDateTime, formatUptime, } from '../../entities/system/helpers';
import { fetchDiagnostics, fetchRuntimeStatus, systemKeys, triggerGameUpdate, } from '../../entities/system/api';
import styles from './system.module.css';
const JOB_STATUS_ORDER = ['pending', 'running', 'cancelling', 'succeeded', 'failed', 'cancelled', 'interrupted'] as const;
const JOB_STATUS_LABELS: Record<string, string> = {
    pending: tr("\u7B49\u5F85\u4E2D"),
    running: tr("\u8FD0\u884C\u4E2D"),
    cancelling: tr("\u53D6\u6D88\u4E2D"),
    succeeded: tr("\u6210\u529F"),
    failed: tr("\u5931\u8D25"),
    cancelled: tr("\u5DF2\u53D6\u6D88"),
    interrupted: tr("\u5DF2\u4E2D\u65AD"),
};
const DB_STAT_FIELDS: {
    key: string;
    label: string;
}[] = [
    { key: 'openConnections', label: tr("\u6253\u5F00\u8FDE\u63A5\u6570") },
    { key: 'inUse', label: tr("\u4F7F\u7528\u4E2D") },
    { key: 'idle', label: tr("\u7A7A\u95F2\u8FDE\u63A5") },
    { key: 'maxOpenConnections', label: tr("\u6700\u5927\u8FDE\u63A5\u6570") },
    { key: 'waitCount', label: tr("\u7B49\u5F85\u6B21\u6570") },
    { key: 'waitDurationMs', label: tr("\u7B49\u5F85\u603B\u8017\u65F6 (ms)") },
    { key: 'maxIdleClosed', label: tr("\u56E0\u7A7A\u95F2\u5173\u95ED") },
    { key: 'maxIdleTimeClosed', label: tr("\u56E0\u7A7A\u95F2\u8D85\u65F6\u5173\u95ED") },
    { key: 'maxLifetimeClosed', label: tr("\u56E0\u751F\u547D\u5468\u671F\u5173\u95ED") },
];
export default function SystemDiagnosticsPage() {
    const queryClient = useQueryClient();
    const [autoRefresh, setAutoRefresh] = useState(false);
    const [gameUpdateOpen, setGameUpdateOpen] = useState(false);
    const query = useQuery({
        queryKey: systemKeys.diagnostics,
        queryFn: fetchDiagnostics,
        staleTime: 0,
        retry: false,
        refetchInterval: autoRefresh ? 10000 : false,
    });
    const runtimeQuery = useQuery({
        queryKey: systemKeys.runtimeStatus,
        queryFn: ({ signal }) => fetchRuntimeStatus(signal),
        staleTime: 0,
        retry: false,
    });
    const runtimeStatus = runtimeQuery.data;
    const runtimeError = runtimeQuery.error
        ? describeSystemError(runtimeQuery.error, tr("加载运行目标失败"))
        : null;
    const data = query.data;
    const errorInfo = describeSystemError(query.error, tr("\u52A0\u8F7D\u7CFB\u7EDF\u8BCA\u65AD\u4FE1\u606F\u5931\u8D25"));
    return (<div className={styles.page}>
            <PageHeader title={tr("\u7CFB\u7EDF\u8BCA\u65AD")} description={tr("\u67E5\u770B\u9762\u677F\u8FD0\u884C\u7248\u672C\u3001Go \u8FD0\u884C\u65F6\u3001\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\u3001\u79DF\u7EA6\u4E0E\u4EFB\u52A1\u7EDF\u8BA1\u4FE1\u606F\u3002")} actions={<>
                        <Space size={8}>
                            <Switch checked={autoRefresh} onChange={setAutoRefresh} checkedChildren={tr("\u81EA\u52A8\u5237\u65B0")} unCheckedChildren={tr("\u81EA\u52A8\u5237\u65B0")} aria-label={tr("\u6BCF 10 \u79D2\u81EA\u52A8\u5237\u65B0")}/>
                            <Typography.Text type="secondary">{tr("10 \u79D2")}</Typography.Text>
                        </Space>
                        <Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{tr("\u5237\u65B0")}</Button>
                        <Button icon={<CloudDownloadOutlined />} onClick={() => setGameUpdateOpen(true)}>{tr("更新游戏")}</Button>
                    </>}/>

            {query.isLoading && !data ? (<StateView status="loading" rows={8}/>) : query.isError && !data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u7CFB\u7EDF\u8BCA\u65AD\u4FE1\u606F\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void query.refetch()}/>) : data ? (<>
                    {query.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u8BCA\u65AD\u4FE1\u606F\u5931\u8D25\uFF0C\u5F53\u524D\u663E\u793A\u7684\u662F\u4E0A\u6B21\u6210\u529F\u83B7\u53D6\u7684\u6570\u636E")} description={errorInfo.message}/>) : null}

                    <Alert type={data.ready ? 'success' : 'warning'} showIcon title={data.ready ? tr("\u9762\u677F\u5DF2\u5C31\u7EEA") : tr("\u9762\u677F\u5C1A\u672A\u5C31\u7EEA")} description={data.ready
                ? tr("\u914D\u7F6E\u6821\u9A8C\u901A\u8FC7\uFF0C\u670D\u52A1\u53EF\u6B63\u5E38\u5904\u7406\u8BF7\u6C42\u3002") : data.readyReason || (data.configValid ? tr("\u670D\u52A1\u6B63\u5728\u542F\u52A8\u6216\u4F9D\u8D56\u5C1A\u672A\u5C31\u7EEA\u3002") : tr("\u914D\u7F6E\u6587\u4EF6\u6821\u9A8C\u672A\u901A\u8FC7\uFF0C\u8BF7\u68C0\u67E5 config.yml\u3002"))}/>

                    <div className={styles.statsGrid}>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u9762\u677F\u7248\u672C")}</div>
                            <div className={styles.statValue}>{data.version || '—'}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("Go \u7248\u672C")}</div>
                            <div className={styles.statValueSmall}>{data.goVersion || '—'}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u534F\u7A0B\u6570")}</div>
                            <div className={styles.statValue}>{data.goroutines}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u8FD0\u884C\u65F6\u957F")}</div>
                            <div className={styles.statValueSmall}>
                                {typeof data.uptimeSeconds === 'number' ? formatUptime(data.uptimeSeconds) : '—'}
                            </div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u914D\u7F6E\u6709\u6548")}</div>
                            <div className={styles.statValueSmall}>
                                <StatusPill status={data.configValid ? 'success' : 'error'}>
                                    {data.configValid ? tr("\u6709\u6548") : tr("\u65E0\u6548")}
                                </StatusPill>
                            </div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u5C31\u7EEA\u72B6\u6001")}</div>
                            <div className={styles.statValueSmall}>
                                <StatusPill status={data.ready ? 'success' : 'warning'}>
                                    {data.ready ? tr("\u5DF2\u5C31\u7EEA") : tr("\u672A\u5C31\u7EEA")}
                                </StatusPill>
                            </div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u6D3B\u52A8\u79DF\u7EA6")}</div>
                            <div className={styles.statValue}>{data.activeLeases}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>Hub Epoch</div>
                            <div className={styles.statValueSmall}>{data.hubEpoch || '—'}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("Hub \u4E22\u5F03\u4E8B\u4EF6")}</div>
                            <div className={styles.statValue}>{data.hubDropped}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u521D\u59CB\u5316\u72B6\u6001")}</div>
                            <div className={styles.statValueSmall}>
                                {data.initialized === undefined ? '—' : data.initialized ? tr("\u5DF2\u521D\u59CB\u5316") : tr("\u672A\u521D\u59CB\u5316")}
                            </div>
                        </Card>
                    </div>

                    <Card title={tr("\u8FD0\u884C\u73AF\u5883")} size="small">
                        <Descriptions size="small" column={{ xs: 1, sm: 1, md: 2, lg: 2 }} items={[
                { key: 'dataDir', label: tr("\u6570\u636E\u76EE\u5F55"), children: <Typography.Text className={styles.mono}>{data.dataDir || '—'}</Typography.Text> },
                { key: 'bindAddress', label: tr("\u76D1\u542C\u5730\u5740"), children: data.bindAddress || tr("\u5168\u90E8\u7F51\u5361") },
                { key: 'port', label: tr("\u7AEF\u53E3"), children: data.port || '—' },
                { key: 'checkedAt', label: tr("\u68C0\u67E5\u65F6\u95F4"), children: formatDateTime(data.checkedAt) },
                { key: 'startedAt', label: tr("\u542F\u52A8\u65F6\u95F4"), children: formatDateTime(data.startedAt) },
                { key: 'readyReason', label: tr("\u5C31\u7EEA\u8BF4\u660E"), children: data.readyReason || '—' },
            ]}/>
                    </Card>

                    <Card title={tr("\u6570\u636E\u5E93\u8FDE\u63A5\u6C60")} size="small">
                        {data.db ? (<Descriptions size="small" column={{ xs: 1, sm: 2, md: 3, lg: 3 }} items={DB_STAT_FIELDS.map((field) => ({
                    key: field.key,
                    label: field.label,
                    children: data.db?.[field.key] ?? 0,
                }))}/>) : (<Typography.Text type="secondary">{tr("\u672A\u83B7\u53D6\u5230\u6570\u636E\u5E93\u7EDF\u8BA1\u4FE1\u606F")}</Typography.Text>)}
                    </Card>

                    <Card title={tr("\u4EFB\u52A1\u7EDF\u8BA1")} size="small">
                        <Space wrap size={[8, 8]}>
                            {JOB_STATUS_ORDER.map((status) => (<Tag key={status} color={status === 'failed' ? 'error' : status === 'running' ? 'processing' : undefined}>
                                    {JOB_STATUS_LABELS[status] ?? status}：{data.jobs[status] ?? 0}
                                </Tag>))}
                            {Object.entries(data.jobs)
                .filter(([status]) => !(JOB_STATUS_ORDER as readonly string[]).includes(status))
                .map(([status, count]) => (<Tag key={status}>{status}：{count}</Tag>))}
                        </Space>
                    </Card>

                    <Card title={tr("\u6D3B\u52A8\u79DF\u7EA6\u660E\u7EC6")} size="small">
                        {data.activeLeaseKeys.length === 0 ? (<Typography.Text type="secondary">{tr("\u5F53\u524D\u6CA1\u6709\u6D3B\u52A8\u79DF\u7EA6")}</Typography.Text>) : (<Space wrap size={[6, 6]}>
                                {data.activeLeaseKeys.map((key) => (<Tag key={key} className={styles.mono}>{key}</Tag>))}
                            </Space>)}
                    </Card>

                    <Card title={tr("运行目标与安装")} size="small" extra={<Button size="small" icon={<ReloadOutlined />} loading={runtimeQuery.isFetching} onClick={() => void runtimeQuery.refetch()}>{tr("刷新")}</Button>}>
                        {runtimeQuery.isLoading && !runtimeStatus ? (<StateView status="loading" compact rows={3}/>) : runtimeQuery.isError && !runtimeStatus ? (<StateView status="error" compact title={tr("加载运行目标失败")} description={runtimeError?.message || tr("加载运行目标失败")} requestId={runtimeError?.requestId} onRetry={() => void runtimeQuery.refetch()}/>) : runtimeStatus ? (<div className={styles.stack}>
                                <Descriptions size="small" column={{ xs: 1, sm: 2, md: 3 }} items={[
                    { key: 'cluster', label: tr("集群"), children: runtimeStatus.clusterName || '—' },
                    { key: 'platform', label: tr("运行平台"), children: `${runtimeStatus.os || '—'} / ${runtimeStatus.arch || '—'}` },
                    { key: 'worlds', label: tr("世界数量"), children: runtimeStatus.worlds.length },
                ]}/>
                                {runtimeStatus.targets.length === 0 ? (<Typography.Text type="secondary">{tr("暂无可用的运行目标")}</Typography.Text>) : runtimeStatus.targets.map((target) => (<Card key={target.id} size="small" type="inner" title={<Space wrap size={8}>
                                                    <span>{target.name || target.id}</span>
                                                    <StatusPill status={target.online ? 'success' : 'warning'}>{target.online ? tr("在线") : tr("离线")}</StatusPill>
                                                    <Typography.Text type="secondary">{target.os} / {target.arch}</Typography.Text>
                                                </Space>}>
                                        {target.installations.length === 0 ? (<Typography.Text type="secondary">{tr("未发现 DST 安装")}</Typography.Text>) : (<Space orientation="vertical" size={6} style={{ width: '100%' }}>
                                                {target.installations.map((installation) => (<div key={installation.id} className={styles.listItem}>
                                                        <div className={styles.listMeta}>
                                                            <Typography.Text strong>{installation.name || installation.id}</Typography.Text>
                                                            <Typography.Text type="secondary" className={styles.mono}>{installation.path || '—'}</Typography.Text>
                                                        </div>
                                                        <StatusPill status={installation.supported ? 'success' : 'warning'}>{installation.supported ? tr("支持") : tr("不支持")}</StatusPill>
                                                    </div>))}
                                            </Space>)}
                                    </Card>))}
                            </div>) : null}
                    </Card>

                    <Collapse items={[
                {
                    key: 'json',
                    label: tr("\u67E5\u770B\u539F\u59CB JSON \u8BE6\u60C5"),
                    children: (<pre className={styles.pre}>{JSON.stringify(data, null, 2)}</pre>),
                },
            ]}/>
                </>) : null}

            <ConfirmAction open={gameUpdateOpen} risk="high" confirmText={tr("更新")} title={tr("更新游戏服务端")} description={tr("将调用 SteamCMD 更新当前集群使用的 DST 专用服务器，更新期间请先停止所有世界。")} impact={tr("游戏更新可能覆盖启动入口，LuaJIT 或性能补丁安装后可能需要修复。")} okText={tr("确认更新")} onCancel={() => setGameUpdateOpen(false)} onConfirm={async () => {
            const jobId = await triggerGameUpdate();
            message.success(jobId !== null ? trTpl("已提交游戏更新任务 #{0}", jobId) : tr("已提交游戏更新任务"));
            void queryClient.invalidateQueries({ queryKey: systemKeys.jobs });
        }} onSuccess={() => setGameUpdateOpen(false)}/>
        </div>);
}
