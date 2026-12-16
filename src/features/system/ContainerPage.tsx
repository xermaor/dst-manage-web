import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Drawer, InputNumber, Space, Tag, Typography, type TableColumnsType, } from 'antd';
import { FileTextOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import { message } from '../../lib/feedback';
import { containerStateLabel, containerStateTone, describeContainerError, type ContainerInfo, } from '../../entities/system/helpers';
import { fetchContainerLogs, fetchContainerStatus, runContainerAction, systemKeys, } from '../../entities/system/api';
import styles from './system.module.css';
interface LogTarget {
    levelName: string;
    name: string;
}
interface ConfirmTarget {
    action: 'stop' | 'restart';
    levelName: string;
    name: string;
}
function containerKey(row: ContainerInfo): string {
    return `${row.cluster}-${row.name}-${row.level}`;
}
export default function ContainerPage() {
    const queryClient = useQueryClient();
    const [actionError, setActionError] = useState<string | null>(null);
    const [starting, setStarting] = useState<string | null>(null);
    const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
    const [logTarget, setLogTarget] = useState<LogTarget | null>(null);
    const [logTail, setLogTail] = useState(200);
    const statusQuery = useQuery({
        queryKey: systemKeys.containerStatus,
        queryFn: fetchContainerStatus,
        staleTime: 0,
        retry: false,
    });
    const status = statusQuery.data;
    const statusError = describeContainerError(statusQuery.error, tr("\u83B7\u53D6\u5BB9\u5668\u72B6\u6001\u5931\u8D25"));
    const logsQuery = useQuery({
        queryKey: ['v2', 'container', 'logs', logTarget?.levelName ?? '', logTail],
        queryFn: () => fetchContainerLogs(logTarget?.levelName ?? '', logTail),
        enabled: Boolean(logTarget),
        staleTime: 0,
        retry: false,
    });
    const logsError = describeContainerError(logsQuery.error, tr("\u83B7\u53D6\u5BB9\u5668\u65E5\u5FD7\u5931\u8D25"));
    const refreshStatus = () => {
        void queryClient.invalidateQueries({ queryKey: systemKeys.containerStatus });
    };
    const startContainer = async (levelName: string) => {
        setActionError(null);
        setStarting(levelName);
        try {
            await runContainerAction('start', levelName);
            message.success(trTpl("\u5DF2\u542F\u52A8\u5BB9\u5668\uFF1A{0}", levelName));
            refreshStatus();
        }
        catch (error) {
            const info = describeContainerError(error, tr("\u542F\u52A8\u5BB9\u5668\u5931\u8D25"));
            setActionError(info.message);
            message.error(info.message);
        }
        finally {
            setStarting(null);
        }
    };
    const confirmAndRun = async () => {
        if (!confirmTarget)
            return;
        try {
            await runContainerAction(confirmTarget.action, confirmTarget.levelName);
            const label = confirmTarget.action === 'stop' ? tr("\u505C\u6B62") : tr("\u91CD\u542F");
            message.success(trTpl("\u5DF2{0}\u5BB9\u5668\uFF1A{1}", label, confirmTarget.levelName));
            refreshStatus();
        }
        catch (error) {
            const info = describeContainerError(error, tr("\u5BB9\u5668\u64CD\u4F5C\u5931\u8D25"));
            setActionError(info.message);
            throw info.message;
        }
    };
    const openLogs = (row: ContainerInfo) => {
        setLogTarget({ levelName: row.level.trim() || row.name.trim(), name: row.name || row.level });
        setLogTail(200);
    };
    const columns: TableColumnsType<ContainerInfo> = [
        {
            title: tr("\u5BB9\u5668\u540D\u79F0"),
            key: 'name',
            render: (_value, row) => (<div className={styles.listMeta}>
                    <Typography.Text strong>{row.name || '—'}</Typography.Text>
                    {row.cluster ? <span className={styles.muted}>{tr("\u96C6\u7FA4\uFF1A")}{row.cluster}</span> : null}
                </div>),
        },
        {
            title: tr("\u4E16\u754C"),
            dataIndex: 'level',
            key: 'level',
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u72B6\u6001"),
            dataIndex: 'state',
            key: 'state',
            render: (state: string, row) => (<Space orientation="vertical" size={2}>
                    <StatusPill status={containerStateTone(state)}>{containerStateLabel(state)}</StatusPill>
                    {row.status ? <span className={styles.muted}>{row.status}</span> : null}
                </Space>),
        },
        {
            title: tr("\u955C\u50CF"),
            dataIndex: 'image',
            key: 'image',
            ellipsis: true,
            render: (value: string) => <span className={styles.mono}>{value || '—'}</span>,
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            render: (_value, row) => {
                const levelName = row.level.trim() || row.name.trim();
                const disabled = !levelName;
                return (<Space wrap size={4}>
                        <Button size="small" type="primary" ghost disabled={disabled} loading={starting === levelName} onClick={() => void startContainer(levelName)}>{tr("\u542F\u52A8")}</Button>
                        <Button size="small" danger disabled={disabled} onClick={() => setConfirmTarget({ action: 'stop', levelName, name: row.name || levelName })}>{tr("\u505C\u6B62")}</Button>
                        <Button size="small" danger disabled={disabled} onClick={() => setConfirmTarget({ action: 'restart', levelName, name: row.name || levelName })}>{tr("\u91CD\u542F")}</Button>
                        <Button size="small" icon={<FileTextOutlined />} disabled={disabled} onClick={() => openLogs(row)}>{tr("\u65E5\u5FD7")}</Button>
                    </Space>);
            },
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5BB9\u5668\u8FD0\u884C\u65F6")} description={tr("\u67E5\u770B\u5F53\u524D\u96C6\u7FA4\u7684 Docker \u5BB9\u5668\u72B6\u6001\uFF0C\u6267\u884C\u542F\u52A8\u3001\u505C\u6B62\u3001\u91CD\u542F\u5E76\u67E5\u770B\u5BB9\u5668\u65E5\u5FD7\u3002")} actions={<Button icon={<ReloadOutlined />} loading={statusQuery.isFetching} onClick={() => void statusQuery.refetch()}>{tr("\u5237\u65B0")}</Button>}/>

            {actionError ? (<Alert type="error" showIcon closable title={tr("\u5BB9\u5668\u64CD\u4F5C\u5931\u8D25")} description={actionError} onClose={() => setActionError(null)}/>) : null}

            {statusQuery.isLoading && !status ? (<StateView status="loading" rows={6}/>) : statusQuery.isError && !status ? (<StateView status="error" title={tr("\u52A0\u8F7D\u5BB9\u5668\u72B6\u6001\u5931\u8D25")} description={statusError.message} requestId={statusError.requestId} onRetry={() => void statusQuery.refetch()}/>) : status ? (<>
                    {statusQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u5BB9\u5668\u72B6\u6001\u5931\u8D25")} description={statusError.message}/>) : null}

                    {!status.available ? (<Alert type="warning" showIcon title={tr("Docker \u4E0D\u53EF\u7528")} description={status.reason
                    ? describeContainerError({ message: status.reason }).message
                    : tr("\u672A\u68C0\u6D4B\u5230\u53EF\u7528\u7684 Docker \u8FD0\u884C\u65F6\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u5B89\u88C5 Docker \u4E14\u5B88\u62A4\u8FDB\u7A0B\u6B63\u5728\u8FD0\u884C\u3002")}/>) : null}

                    <Card size="small">
                        <div className={styles.toolbar}>
                            <Space wrap size={8}>
                                <StatusPill status={status.available ? 'success' : 'warning'}>
                                    {status.available ? tr("Docker \u53EF\u7528") : tr("Docker \u4E0D\u53EF\u7528")}
                                </StatusPill>
                                {status.engineVersion ? (<Typography.Text type="secondary">{tr("Docker \u5F15\u64CE\u7248\u672C\uFF1A")}{status.engineVersion}
                                    </Typography.Text>) : null}
                                <Tag>{status.containers.length}{tr("\u4E2A\u5BB9\u5668")}</Tag>
                            </Space>
                        </div>
                    </Card>

                    <Card styles={{ body: { padding: 0 } }}>
                        {status.containers.length === 0 ? (<StateView status="empty" title={tr("\u5F53\u524D\u96C6\u7FA4\u6CA1\u6709\u5BB9\u5668")} description={tr("\u672A\u53D1\u73B0\u5E26\u5F53\u524D\u96C6\u7FA4\u6807\u7B7E\u7684\u5BB9\u5668\uFF0C\u53EF\u80FD\u662F\u4E16\u754C\u5C1A\u672A\u542F\u52A8\u6216\u672A\u4F7F\u7528\u5BB9\u5668\u6A21\u5F0F\u8FD0\u884C\u3002")} action={<Button onClick={() => void statusQuery.refetch()}>{tr("\u5237\u65B0")}</Button>}/>) : (<DataTable<ContainerInfo> rowKey={containerKey} columns={columns} dataSource={status.containers} pagination={false} scroll={{ x: 900 }} renderMobileCard={(row) => {
                    const levelName = row.level.trim() || row.name.trim();
                    return (<div className={styles.stack}>
                                            <div className={styles.cardTitle}>
                                                <Typography.Text strong>{row.name || levelName || tr("\u672A\u547D\u540D\u5BB9\u5668")}</Typography.Text>
                                                <StatusPill status={containerStateTone(row.state)}>
                                                    {containerStateLabel(row.state)}
                                                </StatusPill>
                                            </div>
                                            <div className={styles.metaRow}>
                                                <span>{tr("\u4E16\u754C\uFF1A")}{row.level || '—'}</span>
                                                <span>{tr("\u955C\u50CF\uFF1A")}{row.image || '—'}</span>
                                            </div>
                                            <Space wrap size={4}>
                                                <Button size="small" type="primary" ghost loading={starting === levelName} onClick={() => void startContainer(levelName)}>{tr("\u542F\u52A8")}</Button>
                                                <Button size="small" danger onClick={() => setConfirmTarget({ action: 'stop', levelName, name: row.name || levelName })}>{tr("\u505C\u6B62")}</Button>
                                                <Button size="small" danger onClick={() => setConfirmTarget({ action: 'restart', levelName, name: row.name || levelName })}>{tr("\u91CD\u542F")}</Button>
                                                <Button size="small" onClick={() => openLogs(row)}>{tr("\u65E5\u5FD7")}</Button>
                                            </Space>
                                        </div>);
                }}/>)}
                    </Card>
                </>) : null}

            <ConfirmAction open={Boolean(confirmTarget)} risk="high" title={confirmTarget?.action === 'stop' ? tr("\u505C\u6B62\u5BB9\u5668") : tr("\u91CD\u542F\u5BB9\u5668")} description={confirmTarget
            ? trTpl("\u5373\u5C06\u5BF9\u4E16\u754C {0}\uFF08\u5BB9\u5668 {1}\uFF09\u6267\u884C{2}\u64CD\u4F5C\uFF0C\u6E38\u620F\u5185\u7684\u73A9\u5BB6\u8FDE\u63A5\u4F1A\u4E2D\u65AD\u3002", confirmTarget.levelName, confirmTarget.name, confirmTarget.action === 'stop' ? tr("\u505C\u6B62") : tr("\u91CD\u542F")) : undefined} impact={tr("\u8BF7\u786E\u8BA4\u5F53\u524D\u6CA1\u6709\u6B63\u5728\u8FDB\u884C\u7684\u4FDD\u5B58\u6216\u66F4\u65B0\u64CD\u4F5C\uFF0C\u64CD\u4F5C\u5B8C\u6210\u540E\u53EF\u5728\u72B6\u6001\u5217\u8868\u4E2D\u67E5\u770B\u7ED3\u679C\u3002")} confirmText={confirmTarget?.levelName ?? ''} okText={confirmTarget?.action === 'stop' ? tr("\u786E\u8BA4\u505C\u6B62") : tr("\u786E\u8BA4\u91CD\u542F")} onCancel={() => setConfirmTarget(null)} onConfirm={confirmAndRun} onSuccess={() => setConfirmTarget(null)}/>

            <Drawer title={logTarget ? trTpl("\u5BB9\u5668\u65E5\u5FD7\uFF1A{0}", logTarget.name) : tr("\u5BB9\u5668\u65E5\u5FD7")} open={Boolean(logTarget)} onClose={() => setLogTarget(null)} width="min(860px, 100vw)" extra={<Space size={8} wrap>
                        <InputNumber min={1} max={1000} value={logTail} onChange={(value) => setLogTail(typeof value === 'number' ? value : 100)} addonBefore={tr("\u6700\u8FD1\u884C\u6570")} style={{ width: 150 }}/>
                        <Button icon={<ReloadOutlined />} loading={logsQuery.isFetching} onClick={() => void logsQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                    </Space>}>
                {logsQuery.isLoading ? (<StateView status="loading" rows={8}/>) : logsQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u5BB9\u5668\u65E5\u5FD7\u5931\u8D25")} description={logsError.message} requestId={logsError.requestId} onRetry={() => void logsQuery.refetch()}/>) : logsQuery.data?.logs ? (<pre className={styles.logPre}>{logsQuery.data.logs}</pre>) : (<StateView status="empty" title={tr("\u6682\u65E0\u65E5\u5FD7")} description={tr("\u5BB9\u5668\u5F53\u524D\u6CA1\u6709\u8F93\u51FA\u65E5\u5FD7\uFF0C\u6216\u65E5\u5FD7\u5DF2\u88AB\u6E05\u7A7A\u3002")}/>)}
            </Drawer>
        </div>);
}
