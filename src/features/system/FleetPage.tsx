import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Drawer, Form, Input, Modal, Space, Switch, Tag, Typography, type TableColumnsType, } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import PrefabReferences from '../../shared/ui/PrefabReferences';
import { message } from '../../lib/feedback';
import { agentStatusLabel, agentStatusTone, containsControlChars, describeSystemError, formatBytes, formatDateTime, isValidSafeName, validateFleetAgentInput, type FleetAgent, } from '../../entities/system/helpers';
import { checkAgent, createAgent, createAgentBackup, deleteAgent, fetchAgentBackups, fetchAgentStatus, fetchAgents, restoreAgentBackup, runAgentGameAction, sendAgentConsole, systemKeys, updateAgent, } from '../../entities/system/api';
import styles from './system.module.css';
interface AgentFormValues {
    name: string;
    baseUrl: string;
    token?: string;
    enabled: boolean;
}
type DrawerConfirm = {
    kind: 'game';
    action: 'stop' | 'restart' | 'stopAll';
    levelName: string;
    title: string;
    description: string;
    confirmText: string;
} | {
    kind: 'restore';
    backupName: string;
};
function isFormValidationError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'errorFields' in error;
}
function formatResult(data: unknown): string {
    if (data === null || data === undefined || data === '')
        return tr("\u64CD\u4F5C\u6210\u529F");
    if (typeof data === 'string')
        return data;
    try {
        return JSON.stringify(data, null, 2) ?? tr("\u64CD\u4F5C\u6210\u529F");
    }
    catch {
        return String(data);
    }
}
function formatBackupTime(value: number): string {
    if (!Number.isFinite(value) || value <= 0)
        return '—';
    return formatDateTime(new Date(value).toISOString());
}
function validBackupName(name: string): string | null {
    if (!name)
        return null;
    if (name.length > 255)
        return tr("\u5907\u4EFD\u540D\u79F0\u4E0D\u80FD\u8D85\u8FC7 255 \u4E2A\u5B57\u7B26");
    if (/[\\/:]/.test(name) || name.includes('..') || containsControlChars(name)) {
        return tr("\u5907\u4EFD\u540D\u79F0\u4E0D\u80FD\u5305\u542B /\u3001\\\u3001:\u3001.. \u6216\u6362\u884C");
    }
    return null;
}
function FleetAgentDrawer({ agent, onClose, }: {
    agent: FleetAgent;
    onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const [drawerError, setDrawerError] = useState<string | null>(null);
    const [lastResult, setLastResult] = useState<{
        title: string;
        data: unknown;
    } | null>(null);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [checking, setChecking] = useState(false);
    const [confirmTarget, setConfirmTarget] = useState<DrawerConfirm | null>(null);
    const [consoleLevel, setConsoleLevel] = useState('Master');
    const [consoleCommand, setConsoleCommand] = useState('');
    const [consoleSending, setConsoleSending] = useState(false);
    const [backupName, setBackupName] = useState('');
    const [backupCreating, setBackupCreating] = useState(false);
    const statusQuery = useQuery({
        queryKey: ['v2', 'fleet', 'status', agent.id],
        queryFn: () => fetchAgentStatus(agent.id),
        staleTime: 0,
        retry: false,
    });
    const status = statusQuery.data;
    const statusError = describeSystemError(statusQuery.error, tr("\u83B7\u53D6\u8FDC\u7A0B\u72B6\u6001\u5931\u8D25"));
    const backupsQuery = useQuery({
        queryKey: ['v2', 'fleet', 'backups', agent.id],
        queryFn: () => fetchAgentBackups(agent.id),
        staleTime: 0,
        retry: false,
    });
    const backups = backupsQuery.data ?? [];
    const backupsError = describeSystemError(backupsQuery.error, tr("\u83B7\u53D6\u8FDC\u7A0B\u5907\u4EFD\u5217\u8868\u5931\u8D25"));
    const refreshStatus = () => {
        void queryClient.invalidateQueries({ queryKey: ['v2', 'fleet', 'status', agent.id] });
        void queryClient.invalidateQueries({ queryKey: systemKeys.agents });
    };
    const runCheck = async () => {
        setChecking(true);
        setDrawerError(null);
        try {
            await checkAgent(agent.id);
            message.success(tr("Agent \u68C0\u67E5\u5B8C\u6210"));
            refreshStatus();
            void queryClient.invalidateQueries({ queryKey: ['v2', 'fleet', 'backups', agent.id] });
        }
        catch (error) {
            const text = describeSystemError(error, tr("Agent \u68C0\u67E5\u5931\u8D25")).message;
            setDrawerError(text);
            message.error(text);
        }
        finally {
            setChecking(false);
        }
    };
    const runDirectGameAction = async (action: 'start' | 'startAll', levelName: string) => {
        const actionKey = `${action}:${levelName}`;
        setBusyAction(actionKey);
        setDrawerError(null);
        try {
            const data = await runAgentGameAction(agent.id, action, levelName);
            const label = action === 'startAll' ? tr("\u542F\u52A8\u5168\u90E8\u4E16\u754C") : trTpl("\u542F\u52A8\u4E16\u754C {0}", levelName);
            message.success(trTpl("{0}\uFF1A\u64CD\u4F5C\u5DF2\u63D0\u4EA4", label));
            setLastResult({ title: label, data });
            refreshStatus();
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u8FDC\u7A0B\u6E38\u620F\u64CD\u4F5C\u5931\u8D25")).message;
            setDrawerError(text);
            message.error(text);
        }
        finally {
            setBusyAction(null);
        }
    };
    const handleConfirm = async () => {
        if (!confirmTarget)
            return;
        if (confirmTarget.kind === 'game') {
            const data = await runAgentGameAction(agent.id, confirmTarget.action, confirmTarget.levelName);
            message.success(trTpl("{0}\uFF1A\u64CD\u4F5C\u5DF2\u63D0\u4EA4", confirmTarget.title));
            setLastResult({ title: confirmTarget.title, data });
            refreshStatus();
            return;
        }
        const data = await restoreAgentBackup(agent.id, confirmTarget.backupName);
        message.success(trTpl("\u5DF2\u6062\u590D\u5907\u4EFD\uFF1A{0}", confirmTarget.backupName));
        setLastResult({ title: trTpl("\u6062\u590D\u5907\u4EFD {0}", confirmTarget.backupName), data });
        void queryClient.invalidateQueries({ queryKey: ['v2', 'fleet', 'backups', agent.id] });
        refreshStatus();
    };
    const submitConsole = async () => {
        setDrawerError(null);
        const levelName = consoleLevel.trim();
        const command = consoleCommand.trim();
        if (!isValidSafeName(levelName)) {
            const text = tr("\u4E16\u754C\u540D\u79F0 (levelName) \u4EC5\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\u3001\u70B9\u548C\u8FDE\u5B57\u7B26\uFF0C\u4E14\u4E0D\u80FD\u5305\u542B\u8DEF\u5F84\u5206\u9694\u7B26");
            setDrawerError(text);
            return;
        }
        if (!command) {
            setDrawerError(tr("\u8BF7\u8F93\u5165\u8981\u53D1\u9001\u7684\u63A7\u5236\u53F0\u547D\u4EE4"));
            return;
        }
        if (command.length > 10000) {
            setDrawerError(tr("\u63A7\u5236\u53F0\u547D\u4EE4\u4E0D\u80FD\u8D85\u8FC7 10000 \u5B57\u8282"));
            return;
        }
        setConsoleSending(true);
        try {
            const data = await sendAgentConsole(agent.id, levelName, command);
            message.success(tr("\u63A7\u5236\u53F0\u547D\u4EE4\u5DF2\u53D1\u9001"));
            setLastResult({ title: trTpl("\u63A7\u5236\u53F0\u547D\u4EE4 \u00B7 {0}", levelName), data });
            setConsoleCommand('');
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u8FDC\u7A0B\u63A7\u5236\u53F0\u547D\u4EE4\u5931\u8D25")).message;
            setDrawerError(text);
            message.error(text);
        }
        finally {
            setConsoleSending(false);
        }
    };
    const submitCreateBackup = async () => {
        setDrawerError(null);
        const name = backupName.trim();
        const nameError = validBackupName(name);
        if (nameError) {
            setDrawerError(nameError);
            return;
        }
        setBackupCreating(true);
        try {
            const data = await createAgentBackup(agent.id, name);
            message.success(name ? trTpl("\u5DF2\u521B\u5EFA\u5907\u4EFD\uFF1A{0}", name) : tr("\u5DF2\u521B\u5EFA\u8FDC\u7A0B\u5907\u4EFD"));
            setBackupName('');
            setLastResult({ title: tr("\u521B\u5EFA\u8FDC\u7A0B\u5907\u4EFD"), data });
            void queryClient.invalidateQueries({ queryKey: ['v2', 'fleet', 'backups', agent.id] });
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u521B\u5EFA\u8FDC\u7A0B\u5907\u4EFD\u5931\u8D25")).message;
            setDrawerError(text);
            message.error(text);
        }
        finally {
            setBackupCreating(false);
        }
    };
    const levelColumns: TableColumnsType<{
        uuid: string;
        name: string;
        isMaster: boolean;
        running: boolean;
        error: string;
    }> = [
        {
            title: tr("\u4E16\u754C"),
            key: 'world',
            render: (_value, level) => (<div className={styles.listMeta}>
                    <Typography.Text strong>{level.name || level.uuid}</Typography.Text>
                    <span className={styles.mono}>{level.uuid}</span>
                </div>),
        },
        {
            title: tr("\u7C7B\u578B"),
            dataIndex: 'isMaster',
            key: 'isMaster',
            render: (isMaster: boolean) => (isMaster ? <Tag color="blue">{tr("\u4E3B\u4E16\u754C")}</Tag> : <Tag>{tr("\u9644\u5C5E\u4E16\u754C")}</Tag>),
        },
        {
            title: tr("\u8FD0\u884C\u72B6\u6001"),
            dataIndex: 'running',
            key: 'running',
            render: (running: boolean) => (<StatusPill status={running ? 'running' : 'stopped'}>
                    {running ? tr("\u8FD0\u884C\u4E2D") : tr("\u5DF2\u505C\u6B62")}
                </StatusPill>),
        },
        {
            title: tr("\u9519\u8BEF"),
            dataIndex: 'error',
            key: 'error',
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            render: (_value, level) => {
                const levelName = level.uuid || level.name;
                return (<Space wrap size={4}>
                        <Button size="small" type="primary" ghost loading={busyAction === `start:${levelName}`} disabled={!levelName} onClick={() => void runDirectGameAction('start', levelName)}>{tr("\u542F\u52A8")}</Button>
                        <Button size="small" danger disabled={!levelName} onClick={() => setConfirmTarget({
                        kind: 'game',
                        action: 'stop',
                        levelName,
                        title: trTpl("\u505C\u6B62\u4E16\u754C {0}", levelName),
                        description: trTpl("\u5373\u5C06\u5728\u8FDC\u7A0B\u8282\u70B9 {0} \u4E0A\u505C\u6B62\u4E16\u754C {1}\uFF0C\u73A9\u5BB6\u8FDE\u63A5\u4F1A\u4E2D\u65AD\u3002", agent.name, levelName),
                        confirmText: levelName,
                    })}>{tr("\u505C\u6B62")}</Button>
                        <Button size="small" danger disabled={!levelName} onClick={() => setConfirmTarget({
                        kind: 'game',
                        action: 'restart',
                        levelName,
                        title: trTpl("\u91CD\u542F\u4E16\u754C {0}", levelName),
                        description: trTpl("\u5373\u5C06\u5728\u8FDC\u7A0B\u8282\u70B9 {0} \u4E0A\u91CD\u542F\u4E16\u754C {1}\uFF0C\u73A9\u5BB6\u8FDE\u63A5\u4F1A\u77ED\u6682\u4E2D\u65AD\u3002", agent.name, levelName),
                        confirmText: levelName,
                    })}>{tr("\u91CD\u542F")}</Button>
                    </Space>);
            },
        },
    ];
    const backupColumns: TableColumnsType<{
        fileName: string;
        fileSize: number;
        createTime: number;
    }> = [
        { title: tr("\u5907\u4EFD\u6587\u4EF6"), dataIndex: 'fileName', key: 'fileName', render: (value: string) => <span className={styles.mono}>{value}</span> },
        { title: tr("\u5927\u5C0F"), dataIndex: 'fileSize', key: 'fileSize', render: (value: number) => formatBytes(value) },
        { title: tr("\u521B\u5EFA\u65F6\u95F4"), dataIndex: 'createTime', key: 'createTime', render: (value: number) => formatBackupTime(value) },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            render: (_value, backup) => (<Button size="small" danger onClick={() => setConfirmTarget({ kind: 'restore', backupName: backup.fileName })}>{tr("\u6062\u590D")}</Button>),
        },
    ];
    return (<Drawer title={trTpl("Agent \u7BA1\u7406\uFF1A{0}", agent.name)} open onClose={onClose} width="min(880px, 100vw)" extra={<Button icon={<ReloadOutlined />} loading={checking} onClick={() => void runCheck()}>{tr("\u68C0\u67E5\u72B6\u6001")}</Button>}>
            <div className={styles.page}>
                <Card size="small" title={tr("\u8282\u70B9\u4FE1\u606F")}>
                    <div className={styles.metaRow}>
                        <StatusPill status={agentStatusTone(agent.lastStatus)}>
                            {agentStatusLabel(agent.lastStatus)}
                        </StatusPill>
                        <span>{tr("\u5730\u5740\uFF1A")}<Typography.Text className={styles.mono}>{agent.baseUrl}</Typography.Text></span>
                        <span>Token：{agent.hasToken ? tr("\u5DF2\u914D\u7F6E") : tr("\u672A\u914D\u7F6E")}</span>
                        <span>{tr("\u6700\u8FD1\u68C0\u67E5\uFF1A")}{formatDateTime(agent.lastSeen)}</span>
                    </div>
                    {agent.lastError ? (<Alert type="warning" showIcon title={tr("\u6700\u8FD1\u4E00\u6B21\u68C0\u67E5\u9519\u8BEF")} description={agent.lastError}/>) : null}
                </Card>

                {drawerError ? (<Alert type="error" showIcon closable title={tr("\u8FDC\u7A0B\u64CD\u4F5C\u5931\u8D25")} description={drawerError} onClose={() => setDrawerError(null)}/>) : null}

                <Card size="small" title={tr("\u8FDC\u7A0B\u4E16\u754C\u72B6\u6001")} extra={<Space wrap size={8}>
                            <Button size="small" loading={statusQuery.isFetching} onClick={() => void statusQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                            <Button size="small" type="primary" ghost loading={busyAction === 'startAll:'} onClick={() => void runDirectGameAction('startAll', '')}>{tr("\u542F\u52A8\u5168\u90E8")}</Button>
                            <Button size="small" danger onClick={() => setConfirmTarget({
                kind: 'game',
                action: 'stopAll',
                levelName: '',
                title: tr("\u505C\u6B62\u5168\u90E8\u4E16\u754C"),
                description: trTpl("\u5373\u5C06\u5728\u8FDC\u7A0B\u8282\u70B9 {0} \u4E0A\u505C\u6B62\u5168\u90E8\u4E16\u754C\u3002", agent.name),
                confirmText: tr("\u505C\u6B62\u5168\u90E8"),
            })}>{tr("\u505C\u6B62\u5168\u90E8")}</Button>
                        </Space>}>
                    {statusQuery.isLoading ? (<StateView status="loading" rows={3} compact/>) : statusQuery.isError && !status ? (<StateView status="error" title={tr("\u83B7\u53D6\u8FDC\u7A0B\u72B6\u6001\u5931\u8D25")} description={statusError.message} requestId={statusError.requestId} onRetry={() => void statusQuery.refetch()}/>) : status ? (<div className={styles.stack}>
                            <div className={styles.metaRow}>
                                <span>{tr("\u96C6\u7FA4\uFF1A")}{status.clusterName || '—'}</span>
                                <span>{tr("Agent \u7248\u672C\uFF1A")}{status.version || '—'}</span>
                                <span>{tr("\u534F\u8BAE\uFF1A")}{status.protocolVersion || '—'}</span>
                                <span>{tr("\u65F6\u95F4\uFF1A")}{formatDateTime(status.time)}</span>
                            </div>
                            {status.capabilities.length > 0 ? (<Space wrap size={6}>
                                    <Typography.Text type="secondary">{tr("\u80FD\u529B\uFF1A")}</Typography.Text>
                                    {status.capabilities.map((capability) => (<Tag key={capability}>{capability}</Tag>))}
                                </Space>) : null}
                            {status.levels.length === 0 ? (<StateView status="empty" title={tr("\u8FDC\u7A0B\u8282\u70B9\u6CA1\u6709\u4E16\u754C")}/>) : (<DataTable rowKey={(level) => level.uuid || level.name} columns={levelColumns} dataSource={status.levels} pagination={false} scroll={{ x: 680 }}/>)}
                        </div>) : null}
                </Card>

                <Card size="small" title={tr("\u8FDC\u7A0B\u63A7\u5236\u53F0")}>
                    <div className={styles.stack}>
                        <div>
                            <Typography.Text>{tr("\u76EE\u6807\u4E16\u754C (levelName)")}</Typography.Text>
                            <Input value={consoleLevel} onChange={(event) => setConsoleLevel(event.target.value)} placeholder={tr("\u4F8B\u5982 Master")} style={{ marginTop: 4 }}/>
                        </div>
                        <div>
                            <Typography.Text>{tr("\u63A7\u5236\u53F0\u547D\u4EE4")}</Typography.Text>
                            <Input.TextArea value={consoleCommand} onChange={(event) => setConsoleCommand(event.target.value)} rows={3} placeholder={tr("\u4F8B\u5982 c_save() \u6216 c_announce('\u63D0\u793A')")} style={{ marginTop: 4 }}/>
                            <PrefabReferences text={consoleCommand}/>
                        </div>
                        <Space wrap>
                            <Button type="primary" loading={consoleSending} onClick={() => void submitConsole()}>{tr("\u53D1\u9001\u547D\u4EE4")}</Button>
                            <Button onClick={() => setConsoleCommand('')} disabled={consoleSending}>{tr("\u6E05\u7A7A")}</Button>
                        </Space>
                    </div>
                </Card>

                <Card size="small" title={tr("\u8FDC\u7A0B\u5907\u4EFD")}>
                    <div className={styles.stack}>
                        <Space wrap size={8} className={styles.fullWidth}>
                            <Input value={backupName} onChange={(event) => setBackupName(event.target.value)} placeholder={tr("\u5907\u4EFD\u540D\u79F0\uFF08\u7559\u7A7A\u81EA\u52A8\u751F\u6210\uFF09")} style={{ flex: 1, minWidth: 200 }} disabled={backupCreating}/>
                            <Button type="primary" loading={backupCreating} onClick={() => void submitCreateBackup()}>{tr("\u521B\u5EFA\u5907\u4EFD")}</Button>
                            <Button icon={<ReloadOutlined />} loading={backupsQuery.isFetching} onClick={() => void backupsQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                        </Space>
                        {backupsQuery.isLoading ? (<StateView status="loading" rows={3} compact/>) : backupsQuery.isError && !backups ? (<StateView status="error" title={tr("\u83B7\u53D6\u8FDC\u7A0B\u5907\u4EFD\u5217\u8868\u5931\u8D25")} description={backupsError.message} requestId={backupsError.requestId} onRetry={() => void backupsQuery.refetch()}/>) : backups.length === 0 ? (<StateView status="empty" title={tr("\u8FDC\u7A0B\u8282\u70B9\u6682\u65E0\u5907\u4EFD")} description={tr("\u53EF\u586B\u5199\u540D\u79F0\u540E\u521B\u5EFA\u5907\u4EFD\uFF0C\u6216\u7559\u7A7A\u7531\u8282\u70B9\u81EA\u52A8\u547D\u540D\u3002")}/>) : (<DataTable rowKey={(backup) => backup.fileName} columns={backupColumns} dataSource={backups} pagination={false} scroll={{ x: 600 }} renderMobileCard={(backup) => (<div className={styles.stack}>
                                        <Typography.Text strong className={styles.mono}>{backup.fileName}</Typography.Text>
                                        <div className={styles.metaRow}>
                                            <span>{tr("\u5927\u5C0F\uFF1A")}{formatBytes(backup.fileSize)}</span>
                                            <span>{tr("\u521B\u5EFA\uFF1A")}{formatBackupTime(backup.createTime)}</span>
                                        </div>
                                        <Button size="small" danger onClick={() => setConfirmTarget({ kind: 'restore', backupName: backup.fileName })}>{tr("\u6062\u590D")}</Button>
                                    </div>)}/>)}
                    </div>
                </Card>

                {lastResult ? (<Card size="small" title={trTpl("\u6700\u8FD1\u64CD\u4F5C\u7ED3\u679C\uFF1A{0}", lastResult.title)}>
                        <pre className={styles.pre}>{formatResult(lastResult.data)}</pre>
                    </Card>) : null}

                <ConfirmAction open={Boolean(confirmTarget)} risk="high" title={confirmTarget?.kind === 'restore' ? tr("\u6062\u590D\u8FDC\u7A0B\u5907\u4EFD") : confirmTarget?.title ?? tr("\u8FDC\u7A0B\u64CD\u4F5C")} description={confirmTarget?.kind === 'restore'
            ? trTpl("\u5373\u5C06\u5728\u8282\u70B9 {0} \u4E0A\u6062\u590D\u5907\u4EFD {1}\uFF0C\u5F53\u524D\u5B58\u6863\u5C06\u88AB\u8986\u76D6\u3002", agent.name, confirmTarget.backupName) : confirmTarget?.description} impact={confirmTarget?.kind === 'restore'
            ? tr("\u6062\u590D\u524D\u8BF7\u786E\u8BA4\u5DF2\u505C\u6B62\u5BF9\u5E94\u4E16\u754C\u5E76\u521B\u5EFA\u6700\u65B0\u5907\u4EFD\uFF0C\u6062\u590D\u5B8C\u6210\u540E\u9700\u8981\u91CD\u65B0\u542F\u52A8\u4E16\u754C\u3002") : tr("\u8BE5\u64CD\u4F5C\u4F1A\u4E2D\u65AD\u8FDC\u7A0B\u8282\u70B9\u4E0A\u5BF9\u5E94\u4E16\u754C\u7684\u73A9\u5BB6\u8FDE\u63A5\uFF0C\u8BF7\u786E\u8BA4\u5F53\u524D\u6CA1\u6709\u6B63\u5728\u8FDB\u884C\u7684\u4FDD\u5B58\u64CD\u4F5C\u3002")} confirmText={confirmTarget?.kind === 'restore'
            ? confirmTarget.backupName
            : confirmTarget?.confirmText ?? ''} okText={confirmTarget?.kind === 'restore' ? tr("\u786E\u8BA4\u6062\u590D") : tr("\u786E\u8BA4\u6267\u884C")} onCancel={() => setConfirmTarget(null)} onConfirm={handleConfirm} onSuccess={() => setConfirmTarget(null)}/>
            </div>
        </Drawer>);
}
export default function FleetPage() {
    const queryClient = useQueryClient();
    const [form] = Form.useForm<AgentFormValues>();
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<FleetAgent | null>(null);
    const [saving, setSaving] = useState(false);
    const [checkingId, setCheckingId] = useState<number | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<FleetAgent | null>(null);
    const [activeAgentId, setActiveAgentId] = useState<number | null>(null);
    const [pageError, setPageError] = useState<string | null>(null);
    const agentsQuery = useQuery({
        queryKey: systemKeys.agents,
        queryFn: fetchAgents,
        staleTime: 0,
        retry: false,
    });
    const agents = agentsQuery.data ?? [];
    const errorInfo = describeSystemError(agentsQuery.error, tr("\u52A0\u8F7D Agent \u5217\u8868\u5931\u8D25"));
    const activeAgent = agents.find((agent) => agent.id === activeAgentId) ?? null;
    const refreshAgents = () => {
        void queryClient.invalidateQueries({ queryKey: systemKeys.agents });
    };
    const openCreate = () => {
        setEditing(null);
        setPageError(null);
        form.resetFields();
        form.setFieldsValue({ name: '', baseUrl: '', token: '', enabled: true });
        setFormOpen(true);
    };
    const openEdit = (agent: FleetAgent) => {
        setEditing(agent);
        setPageError(null);
        form.resetFields();
        form.setFieldsValue({
            name: agent.name,
            baseUrl: agent.baseUrl,
            token: '',
            enabled: agent.enabled,
        });
        setFormOpen(true);
    };
    const submitForm = async () => {
        let values: AgentFormValues;
        try {
            values = await form.validateFields();
        }
        catch {
            return;
        }
        const parsed = validateFleetAgentInput({
            name: values.name ?? '',
            baseUrl: values.baseUrl ?? '',
            token: values.token ?? '',
            enabled: Boolean(values.enabled),
        }, !editing);
        if (!parsed.ok) {
            const field = parsed.field === 'baseUrl' || parsed.field === 'token' || parsed.field === 'name'
                ? parsed.field
                : 'name';
            form.setFields([{ name: field, errors: [parsed.message] }]);
            return;
        }
        setSaving(true);
        setPageError(null);
        try {
            if (editing) {
                await updateAgent(editing.id, parsed.value);
                message.success(tr("Agent \u5DF2\u66F4\u65B0"));
            }
            else {
                await createAgent(parsed.value);
                message.success(tr("Agent \u5DF2\u6CE8\u518C"));
            }
            setFormOpen(false);
            refreshAgents();
        }
        catch (error) {
            if (isFormValidationError(error))
                return;
            const text = describeSystemError(error, tr("\u4FDD\u5B58 Agent \u5931\u8D25")).message;
            setPageError(text);
            message.error(text);
        }
        finally {
            setSaving(false);
        }
    };
    const runCheck = async (agent: FleetAgent) => {
        setCheckingId(agent.id);
        setPageError(null);
        try {
            const status = await checkAgent(agent.id);
            message.success(trTpl("Agent {0} \u5728\u7EBF\uFF0C\u68C0\u6D4B\u5230 {1} \u4E2A\u4E16\u754C", agent.name, status.levels.length));
            refreshAgents();
        }
        catch (error) {
            const text = describeSystemError(error, tr("Agent \u68C0\u67E5\u5931\u8D25")).message;
            setPageError(text);
            message.error(text);
        }
        finally {
            setCheckingId(null);
        }
    };
    const handleDelete = async () => {
        if (!deleteTarget)
            return;
        try {
            await deleteAgent(deleteTarget.id);
            message.success(tr("Agent \u5DF2\u5220\u9664"));
            if (activeAgentId === deleteTarget.id)
                setActiveAgentId(null);
            refreshAgents();
        }
        catch (error) {
            throw describeSystemError(error, tr("\u5220\u9664 Agent \u5931\u8D25")).message;
        }
    };
    const columns: TableColumnsType<FleetAgent> = [
        {
            title: tr("\u540D\u79F0"),
            key: 'name',
            render: (_value, agent) => (<div className={styles.listMeta}>
                    <Typography.Text strong>{agent.name}</Typography.Text>
                    <span className={styles.mono}>{agent.baseUrl}</span>
                </div>),
        },
        {
            title: tr("\u542F\u7528"),
            dataIndex: 'enabled',
            key: 'enabled',
            width: 90,
            render: (enabled: boolean) => (<Tag color={enabled ? 'success' : undefined}>{enabled ? tr("\u5DF2\u542F\u7528") : tr("\u5DF2\u505C\u7528")}</Tag>),
        },
        {
            title: tr("\u8FDE\u63A5\u72B6\u6001"),
            key: 'status',
            width: 130,
            render: (_value, agent) => (<Space orientation="vertical" size={2}>
                    <StatusPill status={agentStatusTone(agent.lastStatus)}>
                        {agentStatusLabel(agent.lastStatus)}
                    </StatusPill>
                    <span className={styles.muted}>{formatDateTime(agent.lastSeen)}</span>
                </Space>),
        },
        {
            title: 'Token',
            dataIndex: 'hasToken',
            key: 'hasToken',
            width: 110,
            render: (hasToken: boolean) => (<Tag color={hasToken ? 'processing' : 'warning'}>{hasToken ? tr("\u5DF2\u914D\u7F6E") : tr("\u672A\u914D\u7F6E")}</Tag>),
        },
        {
            title: tr("\u6700\u8FD1\u9519\u8BEF"),
            dataIndex: 'lastError',
            key: 'lastError',
            render: (value: string) => value ? <Typography.Text type="danger">{value}</Typography.Text> : '—',
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            render: (_value, agent) => (<Space wrap size={4}>
                    <Button size="small" type="primary" onClick={() => setActiveAgentId(agent.id)}>{tr("\u7BA1\u7406")}</Button>
                    <Button size="small" loading={checkingId === agent.id} onClick={() => void runCheck(agent)}>{tr("\u68C0\u67E5")}</Button>
                    <Button size="small" onClick={() => openEdit(agent)}>{tr("\u7F16\u8F91")}</Button>
                    <Button size="small" danger onClick={() => setDeleteTarget(agent)}>{tr("\u5220\u9664")}</Button>
                </Space>),
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("Fleet \u8282\u70B9")} description={tr("\u7BA1\u7406\u8FDC\u7A0B DST Agent \u8282\u70B9\uFF1A\u6CE8\u518C\u3001\u68C0\u67E5\u72B6\u6001\u3001\u6267\u884C\u8FDC\u7A0B\u6E38\u620F\u64CD\u4F5C\u3001\u53D1\u9001\u63A7\u5236\u53F0\u547D\u4EE4\u4E0E\u7BA1\u7406\u8FDC\u7A0B\u5907\u4EFD\u3002")} actions={<>
                        <Button icon={<ReloadOutlined />} loading={agentsQuery.isFetching} onClick={() => void agentsQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{tr("\u6CE8\u518C Agent")}</Button>
                    </>}/>

            <Alert type="info" showIcon title={tr("Token \u5B89\u5168\u8BF4\u660E")} description={tr("Agent Token \u4EC5\u5728\u521B\u5EFA\u6216\u66F4\u65B0\u65F6\u63D0\u4EA4\uFF0C\u670D\u52A1\u7AEF\u4E0D\u4F1A\u5728\u5217\u8868\u6216\u8BE6\u60C5\u4E2D\u8FD4\u56DE Token\uFF1B\u7F16\u8F91\u65F6\u7559\u7A7A Token \u8868\u793A\u4FDD\u7559\u539F\u6709 Token\u3002")}/>

            {pageError ? (<Alert type="error" showIcon closable title={tr("\u64CD\u4F5C\u5931\u8D25")} description={pageError} onClose={() => setPageError(null)}/>) : null}

            {agentsQuery.isLoading && !agentsQuery.data ? (<StateView status="loading" rows={6}/>) : agentsQuery.isError && !agentsQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D Agent \u5217\u8868\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void agentsQuery.refetch()}/>) : agents.length === 0 ? (<Card>
                    <StateView status="empty" title={tr("\u5C1A\u672A\u6CE8\u518C Agent")} description={tr("\u6CE8\u518C\u8FDC\u7A0B\u8282\u70B9\u540E\uFF0C\u53EF\u4EE5\u96C6\u4E2D\u67E5\u770B\u8282\u70B9\u72B6\u6001\u3001\u6267\u884C\u8FDC\u7A0B\u64CD\u4F5C\u548C\u5907\u4EFD\u7BA1\u7406\u3002")} action={<Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{tr("\u6CE8\u518C Agent")}</Button>}/>
                </Card>) : (<Card styles={{ body: { padding: 0 } }}>
                    <DataTable<FleetAgent> rowKey={(agent) => agent.id} columns={columns} dataSource={agents} pagination={{ pageSize: 10 }} scroll={{ x: 1050 }} renderMobileCard={(agent) => (<div className={styles.stack}>
                                <div className={styles.cardTitle}>
                                    <Typography.Text strong>{agent.name}</Typography.Text>
                                    <StatusPill status={agentStatusTone(agent.lastStatus)}>
                                        {agentStatusLabel(agent.lastStatus)}
                                    </StatusPill>
                                </div>
                                <span className={styles.mono}>{agent.baseUrl}</span>
                                <div className={styles.metaRow}>
                                    <Tag color={agent.enabled ? 'success' : undefined}>{agent.enabled ? tr("\u5DF2\u542F\u7528") : tr("\u5DF2\u505C\u7528")}</Tag>
                                    <Tag color={agent.hasToken ? 'processing' : 'warning'}>{agent.hasToken ? tr("Token \u5DF2\u914D\u7F6E") : tr("Token \u672A\u914D\u7F6E")}</Tag>
                                    <span>{tr("\u6700\u8FD1\u68C0\u67E5\uFF1A")}{formatDateTime(agent.lastSeen)}</span>
                                </div>
                                {agent.lastError ? (<Typography.Text type="danger">{tr("\u6700\u8FD1\u9519\u8BEF\uFF1A")}{agent.lastError}</Typography.Text>) : null}
                                <Space wrap size={4}>
                                    <Button size="small" type="primary" onClick={() => setActiveAgentId(agent.id)}>{tr("\u7BA1\u7406")}</Button>
                                    <Button size="small" loading={checkingId === agent.id} onClick={() => void runCheck(agent)}>{tr("\u68C0\u67E5")}</Button>
                                    <Button size="small" onClick={() => openEdit(agent)}>{tr("\u7F16\u8F91")}</Button>
                                    <Button size="small" danger onClick={() => setDeleteTarget(agent)}>{tr("\u5220\u9664")}</Button>
                                </Space>
                            </div>)}/>
                </Card>)}

            <Modal open={formOpen} title={editing ? trTpl("\u7F16\u8F91 Agent\uFF1A{0}", editing.name) : tr("\u6CE8\u518C Agent")} onOk={() => void submitForm()} onCancel={() => setFormOpen(false)} confirmLoading={saving} okText={editing ? tr("\u4FDD\u5B58") : tr("\u6CE8\u518C")} cancelText={tr("\u53D6\u6D88")} destroyOnHidden width={560}>
                <Form form={form} layout="vertical" requiredMark>
                    <Form.Item label={tr("\u540D\u79F0")} name="name" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165 Agent \u540D\u79F0") }]}>
                        <Input placeholder={tr("\u4F8B\u5982 \u8FDC\u7A0B\u8282\u70B9-1")} maxLength={64}/>
                    </Form.Item>
                    <Form.Item label={tr("Agent \u5730\u5740 (baseUrl)")} name="baseUrl" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165 Agent \u5730\u5740") }]} extra={tr("\u4EC5\u652F\u6301 http/https \u5730\u5740\uFF0C\u4E0D\u80FD\u5305\u542B\u7528\u6237\u4FE1\u606F\u3001\u67E5\u8BE2\u53C2\u6570\u6216\u951A\u70B9\u3002")}>
                        <Input placeholder="http://10.0.0.2:8082"/>
                    </Form.Item>
                    <Form.Item label="Agent Token" name="token" rules={editing ? [] : [{ required: true, message: tr("\u8BF7\u8F93\u5165 Agent Token") }]} extra={editing ? tr("\u7559\u7A7A\u8868\u793A\u4FDD\u7559\u539F\u6709 Token\uFF0C\u586B\u5199\u540E\u5C06\u8986\u76D6\u3002") : tr("Token \u4E0D\u4F1A\u5728\u754C\u9762\u4E2D\u56DE\u663E\uFF0C\u8BF7\u59A5\u5584\u4FDD\u5B58\u3002")}>
                        <Input.Password placeholder={editing ? tr("\u7559\u7A7A\u5219\u4FDD\u7559\u73B0\u6709 Token") : tr("\u8F93\u5165 Agent \u914D\u7F6E\u7684 Token")} maxLength={512}/>
                    </Form.Item>
                    <Form.Item label={tr("\u542F\u7528\u8282\u70B9")} name="enabled" valuePropName="checked">
                        <Switch checkedChildren={tr("\u542F\u7528")} unCheckedChildren={tr("\u505C\u7528")}/>
                    </Form.Item>
                </Form>
            </Modal>

            <ConfirmAction open={Boolean(deleteTarget)} risk="medium" title={tr("\u5220\u9664 Agent")} description={deleteTarget
            ? trTpl("\u5373\u5C06\u5220\u9664\u8282\u70B9 {0}\uFF08{1}\uFF09\u3002", deleteTarget.name, deleteTarget.baseUrl) : undefined} impact={tr("\u5220\u9664\u540E\u65E0\u6CD5\u518D\u901A\u8FC7\u8BE5\u8282\u70B9\u6267\u884C\u8FDC\u7A0B\u64CD\u4F5C\uFF0C\u5DF2\u4FDD\u5B58\u7684 Agent Token \u4E5F\u4F1A\u88AB\u79FB\u9664\u3002")} okText={tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => setDeleteTarget(null)} onConfirm={handleDelete} onSuccess={() => {
            setDeleteTarget(null);
        }}/>

            {activeAgent ? (<FleetAgentDrawer key={activeAgent.id} agent={activeAgent} onClose={() => setActiveAgentId(null)}/>) : null}
        </div>);
}
