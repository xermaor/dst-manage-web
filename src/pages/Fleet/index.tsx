import { useEffect, useState } from 'react';
import {
    Alert,
    Button,
    Card,
    Descriptions,
    Divider,
    Form,
    Input,
    Modal,
    Popconfirm,
    Space,
    Switch,
    Table,
    Tag,
    Typography,
    type FormInstance,
    type TableColumnsType,
} from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import StatusBadge, { type StatusKind } from '../../components/ui/StatusBadge';
import { ErrorState, LoadingState } from '../../components/ui/StateView';
import { message } from '../../lib/feedback';
import { getErrorText } from '../../lib/http';
import { useQuery } from '../../lib/query';
import type { BackupItem } from '../../lib/schemas';
import type { FleetAgent, FleetAgentInput, FleetClusterStatus, FleetGameAction } from '../../lib/schemas/fleet';
import {
    checkFleetAgent,
    createFleetAgent,
    createFleetBackup,
    deleteFleetAgent,
    fleetConsole,
    fleetGameAction,
    getFleetAgents,
    getFleetAgentStatus,
    listFleetBackups,
    restoreFleetBackup,
    updateFleetAgent,
} from '../../api/validated/fleet';
import styles from './index.module.css';

interface AgentFormValues extends FleetAgentInput {
    token: string;
}

function statusKind(status: string): StatusKind {
    const normalized = status.toLowerCase();
    if (normalized === 'online') return 'online';
    if (normalized === 'offline') return 'offline';
    return 'pending';
}

function formatDate(value?: string | null) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function Fleet() {
    const { t } = useTranslation();
    const [modal, modalContext] = Modal.useModal();
    const [form] = Form.useForm<AgentFormValues>();
    const [consoleForm] = Form.useForm<{ levelName: string; command: string }>();
    const [backupForm] = Form.useForm<{ backupName: string }>();
    const [editing, setEditing] = useState<FleetAgent | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);

    const agentsQuery = useQuery({
        queryKey: ['fleet', 'agents'],
        queryFn: getFleetAgents,
        onError: (error) => message.error(getErrorText(error, t('fleet.fetch.error'))),
    });

    const agents = agentsQuery.data ?? [];

    const openCreate = () => {
        setEditing(null);
        form.resetFields();
        form.setFieldsValue({ enabled: true, token: '', name: '', baseUrl: '' });
        setFormOpen(true);
    };

    const openEdit = (agent: FleetAgent) => {
        setEditing(agent);
        form.setFieldsValue({
            name: agent.name,
            baseUrl: agent.baseUrl,
            enabled: agent.enabled,
            token: '',
        });
        setFormOpen(true);
    };

    const submitForm = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);
            const payload: FleetAgentInput = {
                name: values.name.trim(),
                baseUrl: values.baseUrl.trim(),
                enabled: Boolean(values.enabled),
                token: values.token?.trim() || undefined,
            };
            if (editing) {
                await updateFleetAgent(editing.id, payload);
                message.success(t('fleet.update.success'));
            } else {
                await createFleetAgent(payload);
                message.success(t('fleet.create.success'));
            }
            setFormOpen(false);
            await agentsQuery.refetch();
        } catch (error) {
            if (error && typeof error === 'object' && 'errorFields' in error) return;
            message.error(getErrorText(error, t('fleet.save.error')));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (agent: FleetAgent) => {
        setBusyId(agent.id);
        try {
            await deleteFleetAgent(agent.id);
            message.success(t('fleet.delete.success'));
            await agentsQuery.refetch();
        } catch (error) {
            message.error(getErrorText(error, t('fleet.delete.error')));
        } finally {
            setBusyId(null);
        }
    };

    const handleCheck = async (agent: FleetAgent) => {
        setBusyId(agent.id);
        try {
            const status = await checkFleetAgent(agent.id);
            message.success(t('fleet.check.success', { levels: status.levels.length }));
        } catch (error) {
            message.error(getErrorText(error, t('fleet.check.error')));
        } finally {
            setBusyId(null);
            await agentsQuery.refetch();
        }
    };

    const showStatus = async (agent: FleetAgent) => {
        setBusyId(agent.id);
        try {
            const status = await getFleetAgentStatus(agent.id);
            void modal.info({
                title: t('fleet.status.title', { name: agent.name }),
                width: 760,
                content: (
                    <ClusterStatusContent
                        status={status}
                        onAction={(action, levelName) => doGameAction(agent, action, levelName)}
                    />
                ),
            });
        } catch (error) {
            message.error(getErrorText(error, t('fleet.status.loadError')));
        } finally {
            setBusyId(null);
            await agentsQuery.refetch();
        }
    };

    const showConsole = (agent: FleetAgent) => {
        consoleForm.resetFields();
        void modal.confirm({
            title: t('fleet.console.title', { name: agent.name }),
            width: 560,
            content: (
                <Form form={consoleForm} layout="vertical" className={styles.consoleForm}>
                    <Form.Item
                        name="levelName"
                        label="levelName"
                        rules={[{ required: true, message: t('fleet.field.required') }]}
                    >
                        <Input placeholder="Master" />
                    </Form.Item>
                    <Form.Item
                        name="command"
                        label={t('fleet.console.command')}
                        rules={[{ required: true, message: t('fleet.field.required') }]}
                    >
                        <Input.TextArea rows={3} placeholder="c_announce('hello')" />
                    </Form.Item>
                </Form>
            ),
            okText: t('fleet.console.submit'),
            cancelText: t('panel.n'),
            onOk: async () => {
                const values = await consoleForm.validateFields();
                await fleetConsole(agent.id, values.levelName.trim(), values.command.trim());
                message.success(t('fleet.console.success'));
            },
        });
    };

    const showBackups = (agent: FleetAgent) => {
        backupForm.resetFields();
        const load = () => listFleetBackups(agent.id);
        void modal.info({
            title: t('fleet.backups.title', { name: agent.name }),
            width: 720,
            content: <FleetBackups agent={agent} load={load} form={backupForm} />,
        });
    };

    const doGameAction = async (agent: FleetAgent, action: FleetGameAction, levelName?: string) => {
        setBusyId(agent.id);
        try {
            await fleetGameAction(agent.id, action, levelName);
            message.success(t('fleet.action.success'));
        } catch (error) {
            message.error(getErrorText(error, t('fleet.action.error')));
        } finally {
            setBusyId(null);
        }
    };

    const columns: TableColumnsType<FleetAgent> = [
        {
            title: t('fleet.column.name'),
            dataIndex: 'name',
            key: 'name',
            render: (name: string) => <Typography.Text strong>{name}</Typography.Text>,
        },
        {
            title: t('fleet.column.baseUrl'),
            dataIndex: 'baseUrl',
            key: 'baseUrl',
            ellipsis: true,
            render: (value: string) => <Typography.Text type="secondary">{value}</Typography.Text>,
        },
        {
            title: t('fleet.column.enabled'),
            dataIndex: 'enabled',
            key: 'enabled',
            width: 90,
            render: (enabled: boolean) => (
                enabled ? <Tag color="success">{t('fleet.enabled')}</Tag> : <Tag>{t('fleet.disabled')}</Tag>
            ),
        },
        {
            title: t('fleet.column.status'),
            dataIndex: 'lastStatus',
            key: 'lastStatus',
            width: 110,
            render: (status: string) => (
                <StatusBadge status={statusKind(status)}>{status || t('fleet.unknown')}</StatusBadge>
            ),
        },
        {
            title: t('fleet.column.lastSeen'),
            dataIndex: 'lastSeen',
            key: 'lastSeen',
            width: 170,
            render: (value?: string | null) => formatDate(value),
        },
        {
            title: t('fleet.column.lastError'),
            dataIndex: 'lastError',
            key: 'lastError',
            width: 180,
            ellipsis: true,
            render: (value: string) => (value ? <Typography.Text type="danger">{value}</Typography.Text> : '—'),
        },
        {
            title: t('panel.action'),
            key: 'action',
            width: 380,
            render: (_value, agent) => (
                <Space wrap size={4}>
                    <Button size="small" loading={busyId === agent.id} onClick={() => void handleCheck(agent)}>
                        {t('fleet.check')}
                    </Button>
                    <Button size="small" loading={busyId === agent.id} onClick={() => void showStatus(agent)}>
                        {t('fleet.status')}
                    </Button>
                    <Button size="small" onClick={() => showConsole(agent)}>
                        {t('fleet.console')}
                    </Button>
                    <Button size="small" onClick={() => showBackups(agent)}>
                        {t('fleet.backups')}
                    </Button>
                    <Button size="small" onClick={() => openEdit(agent)}>
                        {t('backup.edit')}
                    </Button>
                    <Popconfirm
                        title={t('fleet.delete.confirm')}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                        onConfirm={() => void handleDelete(agent)}
                    >
                        <Button size="small" danger loading={busyId === agent.id}>
                            {t('backup.delete')}
                        </Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    return (
        <PageShell maxWidth="fluid">
            {modalContext}
            <PageHeader
                title={t('menu.fleet')}
                description={t('fleet.page.desc')}
                extra={(
                    <Space wrap>
                        <Button icon={<ReloadOutlined />} loading={agentsQuery.loading} onClick={() => void agentsQuery.refetch()}>
                            {t('panel.refresh')}
                        </Button>
                        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                            {t('fleet.add')}
                        </Button>
                    </Space>
                )}
            />
            {agentsQuery.error ? (
                <ErrorState
                    title={t('fleet.fetch.error')}
                    description={getErrorText(agentsQuery.error)}
                    onRetry={() => void agentsQuery.refetch()}
                    retryText={t('panel.refresh')}
                />
            ) : (
                <Card styles={{ body: { padding: 0 } }}>
                    {agentsQuery.loading && !agentsQuery.data ? (
                        <div className={styles.loadingWrap}><LoadingState rows={5} /></div>
                    ) : (
                        <Table<FleetAgent>
                            rowKey={(row) => String(row.id)}
                            columns={columns}
                            dataSource={agents}
                            pagination={{ pageSize: 10, showSizeChanger: false }}
                            locale={{ emptyText: t('fleet.empty') }}
                            scroll={{ x: 1200 }}
                        />
                    )}
                </Card>
            )}
            <Modal
                title={editing ? t('fleet.edit') : t('fleet.add')}
                open={formOpen}
                onCancel={() => setFormOpen(false)}
                onOk={() => void submitForm()}
                confirmLoading={saving}
                okText={t('cluster.save')}
                cancelText={t('panel.n')}
                destroyOnHidden
            >
                <Form form={form} layout="vertical">
                    <Form.Item
                        name="name"
                        label={t('fleet.form.name')}
                        rules={[{ required: true, message: t('fleet.field.required') }]}
                    >
                        <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item
                        name="baseUrl"
                        label={t('fleet.form.baseUrl')}
                        rules={[{ required: true, message: t('fleet.field.required') }]}
                    >
                        <Input placeholder="http://agent-host:8083" />
                    </Form.Item>
                    <Form.Item
                        name="token"
                        label={t('fleet.form.token')}
                        rules={editing ? [] : [{ required: true, message: t('fleet.field.required') }]}
                    >
                        <Input.Password
                            placeholder={editing ? t('fleet.form.token.keep') : ''}
                            autoComplete="new-password"
                        />
                    </Form.Item>
                    <Form.Item name="enabled" label={t('fleet.form.enabled')} valuePropName="checked">
                        <Switch />
                    </Form.Item>
                </Form>
            </Modal>
        </PageShell>
    );
}

function ClusterStatusContent({
    status,
    onAction,
}: {
    status: FleetClusterStatus;
    onAction: (action: FleetGameAction, levelName?: string) => Promise<void>;
}) {
    const { t } = useTranslation();
    return (
        <Space orientation="vertical" size="middle" className={styles.sectionSpace}>
            <Descriptions size="small" column={2} bordered>
                <Descriptions.Item label={t('fleet.status.cluster')}>{status.clusterName || '—'}</Descriptions.Item>
                <Descriptions.Item label={t('fleet.status.version')}>{status.version || '—'}</Descriptions.Item>
            </Descriptions>
            <Space wrap>
                <Button size="small" onClick={() => void onAction('startAll')}>
                    {t('fleet.action.startAll')}
                </Button>
                <Button size="small" danger onClick={() => void onAction('stopAll')}>
                    {t('fleet.action.stopAll')}
                </Button>
            </Space>
            {status.levels.length === 0 ? (
                <Typography.Text type="secondary">{t('fleet.status.noLevels')}</Typography.Text>
            ) : (
                <Table
                    size="small"
                    rowKey={(row) => row.uuid || row.name}
                    pagination={false}
                    dataSource={status.levels}
                    columns={[
                        { title: t('fleet.status.level'), dataIndex: 'name', key: 'name' },
                        {
                            title: t('fleet.status.running'),
                            dataIndex: 'running',
                            key: 'running',
                            render: (running: boolean) => (
                                <StatusBadge status={running ? 'running' : 'stopped'}>
                                    {running ? t('panel.running') : t('panel.stopped')}
                                </StatusBadge>
                            ),
                        },
                        {
                            title: t('fleet.status.errorDetail'),
                            dataIndex: 'error',
                            key: 'error',
                            render: (error?: string) => error || '—',
                        },
                        {
                            title: t('panel.action'),
                            key: 'action',
                            render: (_value, level) => (
                                <Space size={4} wrap>
                                    <Button size="small" onClick={() => void onAction('start', level.uuid)}>
                                        {t('fleet.action.start')}
                                    </Button>
                                    <Button size="small" onClick={() => void onAction('restart', level.uuid)}>
                                        {t('fleet.action.restart')}
                                    </Button>
                                    <Button size="small" danger onClick={() => void onAction('stop', level.uuid)}>
                                        {t('fleet.action.stop')}
                                    </Button>
                                </Space>
                            ),
                        },
                    ]}
                />
            )}
        </Space>
    );
}

function FleetBackups({
    agent,
    load,
    form,
}: {
    agent: FleetAgent;
    load: () => Promise<BackupItem[]>;
    form: FormInstance<{ backupName: string }>;
}) {
    const { t } = useTranslation();
    const [backups, setBackups] = useState<BackupItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const refresh = async () => {
        setLoading(true);
        try {
            setBackups(await load());
            setError(null);
        } catch (err) {
            setError(getErrorText(err, t('fleet.backups.error')));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (!cancelled) void refresh();
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [agent.id]);

    const create = async () => {
        try {
            const values = await form.validateFields();
            setBusy(true);
            await createFleetBackup(agent.id, values.backupName?.trim());
            message.success(t('backup.create.success'));
            form.resetFields();
            await refresh();
        } catch (err) {
            if (err && typeof err === 'object' && 'errorFields' in err) return;
            message.error(getErrorText(err, t('backup.create.error')));
        } finally {
            setBusy(false);
        }
    };

    const restore = async (fileName: string) => {
        setBusy(true);
        try {
            await restoreFleetBackup(agent.id, fileName);
            message.success(t('backup.restore.ok'));
        } catch (err) {
            message.error(getErrorText(err, t('backup.restore.error')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Space orientation="vertical" className={styles.sectionSpace} size="middle">
            <Space wrap>
                <Form form={form} layout="inline">
                    <Form.Item name="backupName">
                        <Input placeholder={t('fleet.backups.namePlaceholder')} />
                    </Form.Item>
                </Form>
                <Button size="small" type="primary" loading={busy} onClick={() => void create()}>
                    {t('backup.create')}
                </Button>
                <Button size="small" loading={loading} onClick={() => void refresh()}>
                    {t('panel.refresh')}
                </Button>
            </Space>
            {error ? <Alert type="error" showIcon title={error} /> : null}
            <Divider className={styles.backupsDivider} />
            <Table
                size="small"
                rowKey={(row) => row.fileName}
                loading={loading}
                dataSource={backups}
                pagination={{ pageSize: 5, showSizeChanger: false }}
                locale={{ emptyText: t('backup.empty') }}
                columns={[
                    { title: t('backup.fileName'), dataIndex: 'fileName', key: 'fileName', ellipsis: true },
                    {
                        title: t('backup.action'),
                        key: 'action',
                        width: 140,
                        render: (_v: unknown, record: BackupItem) => (
                            <Popconfirm
                                title={t('backup.restore.title')}
                                description={record.fileName}
                                okText={t('panel.y')}
                                cancelText={t('panel.n')}
                                onConfirm={() => void restore(record.fileName)}
                            >
                                <Button size="small" loading={busy}>{t('backup.restore')}</Button>
                            </Popconfirm>
                        ),
                    },
                ]}
            />
        </Space>
    );
}
