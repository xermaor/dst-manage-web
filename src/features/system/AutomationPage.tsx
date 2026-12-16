import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, InputNumber, Modal, Select, Space, Switch, Tabs, Tag, Typography, type TableColumnsType, } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import { message } from '../../lib/feedback';
import { containsControlChars, describeSystemError, isValidSafeName, } from '../../entities/system/helpers';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import type { World } from '../../entities/world/schemas';
import { autoCheckLabel, describeCron, normalizeCron, taskCategoryLabel, validateCron, type AutoCheckRule, type CheckType, type ScheduledTask, type TaskInstruct, } from '../../entities/automation/helpers';
import { automationKeys, createTask, deleteTask, disableAutoCheck, fetchAutoCheck, fetchTaskInstructs, fetchTasks, saveAutoCheck, } from '../../entities/automation/api';
import styles from './system.module.css';
const TAB_KEYS = ['autoUpdate', 'autoRestart', 'autoMod'] as const;
type AutomationTabKey = (typeof TAB_KEYS)[number];
const TAB_CONFIG: Record<AutomationTabKey, {
    checkType: CheckType;
    label: string;
    description: string;
}> = {
    autoUpdate: {
        checkType: 'UPDATE_GAME',
        label: tr("\u81EA\u52A8\u66F4\u65B0\u6E38\u620F"),
        description: tr("\u68C0\u6D4B\u5230\u6E38\u620F\u6709\u65B0\u7248\u672C\u65F6\uFF0C\u6309\u89C4\u5219\u901A\u77E5\u5E76\u6267\u884C\u81EA\u52A8\u66F4\u65B0\u3002"),
    },
    autoRestart: {
        checkType: 'LEVEL_DOWN',
        label: tr("\u6389\u7EBF\u81EA\u52A8\u91CD\u542F"),
        description: tr("\u4E16\u754C\u8FDB\u7A0B\u610F\u5916\u9000\u51FA\u65F6\uFF0C\u6309\u89C4\u5219\u901A\u77E5\u5E76\u81EA\u52A8\u91CD\u65B0\u542F\u52A8\u3002"),
    },
    autoMod: {
        checkType: 'LEVEL_MOD',
        label: tr("\u81EA\u52A8\u66F4\u65B0\u6A21\u7EC4"),
        description: tr("\u68C0\u6D4B\u5230\u6A21\u7EC4\u66F4\u65B0\u65F6\uFF0C\u6309\u89C4\u5219\u901A\u77E5\u5E76\u6267\u884C\u6A21\u7EC4\u66F4\u65B0\u3002"),
    },
};
const FALLBACK_CATEGORY_OPTIONS: TaskInstruct[] = [
    { key: 'backup', label: tr("\u5907\u4EFD") },
    { key: 'update', label: tr("\u66F4\u65B0") },
    { key: 'start', label: tr("\u542F\u52A8\u4E16\u754C") },
    { key: 'stop', label: tr("\u505C\u6B62\u4E16\u754C") },
    { key: 'restart', label: tr("\u91CD\u542F\u4E16\u754C") },
    { key: 'regenerate', label: tr("\u91CD\u65B0\u751F\u6210\u4E16\u754C") },
    { key: 'startGame', label: tr("\u542F\u52A8\u5168\u90E8\u4E16\u754C") },
    { key: 'stopGame', label: tr("\u505C\u6B62\u5168\u90E8\u4E16\u754C") },
    { key: 'none', label: tr("\u65E0\u64CD\u4F5C") },
];
const TASK_TIME_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});
function formatTaskTime(value: string | null): string {
    if (!value)
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    return TASK_TIME_FORMATTER.format(date);
}
function resolveTab(raw: string | null): AutomationTabKey {
    return raw && (TAB_KEYS as readonly string[]).includes(raw) ? (raw as AutomationTabKey) : 'autoUpdate';
}
function isFormValidationError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'errorFields' in error;
}
function worldOptions(worlds: readonly World[]) {
    return worlds.map((world) => ({
        value: world.uuid,
        label: `${world.name || world.uuid} (${world.uuid})`,
    }));
}
function findWorld(worlds: readonly World[], uuid: string): World | undefined {
    return worlds.find((world) => world.uuid === uuid);
}
interface AutoCheckFormValues {
    levelName: string;
    uuid: string;
    enable: boolean;
    interval: number;
    announcement: string;
    sleep: number;
    times: number;
}
function AutoCheckPanel({ checkType, worlds }: {
    checkType: CheckType;
    worlds: World[];
}) {
    const queryClient = useQueryClient();
    const [form] = Form.useForm<AutoCheckFormValues>();
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<AutoCheckRule | null>(null);
    const [saving, setSaving] = useState(false);
    const [busyUuid, setBusyUuid] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<AutoCheckRule | null>(null);
    const rulesQuery = useQuery({
        queryKey: automationKeys.autoCheck(checkType),
        queryFn: () => fetchAutoCheck(checkType),
        staleTime: 0,
        retry: false,
    });
    const rules = rulesQuery.data ?? [];
    const errorInfo = describeSystemError(rulesQuery.error, tr("\u52A0\u8F7D\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219\u5931\u8D25"));
    const refresh = () => {
        void queryClient.invalidateQueries({ queryKey: automationKeys.autoCheck(checkType) });
    };
    const openCreate = () => {
        setEditing(null);
        form.resetFields();
        form.setFieldsValue({
            levelName: '',
            uuid: '',
            enable: true,
            interval: 20,
            announcement: '',
            sleep: 5,
            times: 1,
        });
        setModalOpen(true);
    };
    const openEdit = (rule: AutoCheckRule) => {
        setEditing(rule);
        form.resetFields();
        form.setFieldsValue({
            levelName: rule.levelName,
            uuid: rule.uuid,
            enable: rule.enable,
            interval: rule.interval || 20,
            announcement: rule.announcement,
            sleep: rule.sleep,
            times: rule.times,
        });
        setModalOpen(true);
    };
    const submit = async () => {
        let values: AutoCheckFormValues;
        try {
            values = await form.validateFields();
        }
        catch {
            return;
        }
        const uuid = values.uuid.trim();
        if (!isValidSafeName(uuid)) {
            form.setFields([{ name: 'uuid', errors: [tr("UUID \u4EC5\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\u3001\u70B9\u548C\u8FDE\u5B57\u7B26\uFF0C\u4E0D\u80FD\u5305\u542B\u8DEF\u5F84\u5206\u9694\u7B26\u6216 ..")] }]);
            return;
        }
        const levelName = values.levelName.trim();
        if (levelName && (levelName.includes('..') || levelName.includes('/') || levelName.includes('\\') || containsControlChars(levelName))) {
            form.setFields([{ name: 'levelName', errors: [tr("\u4E16\u754C\u540D\u79F0\u4E0D\u80FD\u5305\u542B\u8DEF\u5F84\u5206\u9694\u7B26\u3001.. \u6216\u6362\u884C")] }]);
            return;
        }
        setSaving(true);
        try {
            await saveAutoCheck({
                checkType,
                levelName,
                uuid,
                enable: Boolean(values.enable),
                interval: values.interval ?? 0,
                announcement: values.announcement ?? '',
                sleep: values.sleep ?? 0,
                times: values.times ?? 0,
            });
            message.success(editing ? tr("\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219\u5DF2\u66F4\u65B0") : tr("\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219\u5DF2\u521B\u5EFA"));
            setModalOpen(false);
            refresh();
        }
        catch (error) {
            if (isFormValidationError(error))
                return;
            message.error(describeSystemError(error, tr("\u4FDD\u5B58\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219\u5931\u8D25")).message);
        }
        finally {
            setSaving(false);
        }
    };
    const toggleRule = async (rule: AutoCheckRule, checked: boolean) => {
        setBusyUuid(rule.uuid);
        try {
            await saveAutoCheck({
                checkType: rule.checkType || checkType,
                levelName: rule.levelName,
                uuid: rule.uuid,
                enable: checked,
                interval: rule.interval,
                announcement: rule.announcement,
                sleep: rule.sleep,
                times: rule.times,
            });
            message.success(checked ? tr("\u89C4\u5219\u5DF2\u542F\u7528") : tr("\u89C4\u5219\u5DF2\u505C\u7528"));
            refresh();
        }
        catch (error) {
            message.error(describeSystemError(error, tr("\u66F4\u65B0\u89C4\u5219\u72B6\u6001\u5931\u8D25")).message);
        }
        finally {
            setBusyUuid(null);
        }
    };
    const confirmDelete = async () => {
        if (!deleteTarget)
            return;
        try {
            await disableAutoCheck(deleteTarget.uuid, checkType);
            message.success(tr("\u89C4\u5219\u5DF2\u5220\u9664\uFF08\u5DF2\u505C\u7528\uFF09"));
            refresh();
        }
        catch (error) {
            throw describeSystemError(error, tr("\u5220\u9664\u89C4\u5219\u5931\u8D25")).message;
        }
    };
    const columns: TableColumnsType<AutoCheckRule> = [
        {
            title: tr("\u4E16\u754C"),
            key: 'world',
            render: (_value, rule) => (<div className={styles.listMeta}>
                    <Typography.Text strong>{rule.levelName || tr("\u672A\u6307\u5B9A\u4E16\u754C")}</Typography.Text>
                    <span className={styles.mono}>{rule.uuid}</span>
                </div>),
        },
        {
            title: tr("\u542F\u7528"),
            key: 'enable',
            width: 100,
            render: (_value, rule) => (<Switch checked={rule.enable} loading={busyUuid === rule.uuid} onChange={(checked) => void toggleRule(rule, checked)} checkedChildren={tr("\u542F\u7528")} unCheckedChildren={tr("\u505C\u7528")} aria-label={trTpl("\u542F\u7528 {0}", rule.uuid)}/>),
        },
        {
            title: tr("\u68C0\u67E5\u95F4\u9694"),
            dataIndex: 'interval',
            key: 'interval',
            render: (value: number) => trTpl("{0} \u5206\u949F", value),
        },
        {
            title: tr("\u516C\u544A\u8BBE\u7F6E"),
            key: 'announcement',
            render: (_value, rule) => (<div className={styles.listMeta}>
                    <span>{tr("\u5EF6\u8FDF")}{rule.sleep}{tr("\u79D2\uFF0C\u5171")}{rule.times}{tr("\u6B21")}</span>
                    {rule.announcement ? (<span className={styles.muted}>{rule.announcement.split('\n')[0]}</span>) : (<span className={styles.muted}>{tr("\u672A\u8BBE\u7F6E\u516C\u544A")}</span>)}
                </div>),
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'status',
            width: 100,
            render: (_value, rule) => (<StatusPill status={rule.enable ? 'success' : 'stopped'}>
                    {rule.enable ? tr("\u5DF2\u542F\u7528") : tr("\u5DF2\u505C\u7528")}
                </StatusPill>),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            render: (_value, rule) => (<Space wrap size={4}>
                    <Button size="small" onClick={() => openEdit(rule)}>{tr("\u7F16\u8F91")}</Button>
                    <Button size="small" danger onClick={() => setDeleteTarget(rule)}>{tr("\u5220\u9664")}</Button>
                </Space>),
        },
    ];
    return (<div className={styles.tabContent}>
            <Alert type="info" showIcon title={trTpl("{0}\u89C4\u5219", autoCheckLabel(checkType))} description={trTpl("{0} \u89C4\u5219\u6309\u4E16\u754C UUID \u4FDD\u5B58\uFF0C\u540C\u4E00\u4E16\u754C\u53EF\u914D\u7F6E\u4E00\u6761\u89C4\u5219\u3002", TAB_CONFIG[checkType === 'UPDATE_GAME' ? 'autoUpdate' : checkType === 'LEVEL_DOWN' ? 'autoRestart' : 'autoMod'].description)}/>

            <div className={styles.toolbar}>
                <Space wrap size={8}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{tr("\u65B0\u5EFA\u89C4\u5219")}</Button>
                    <Button icon={<ReloadOutlined />} loading={rulesQuery.isFetching} onClick={() => void rulesQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                </Space>
                <Typography.Text type="secondary">{tr("\u5171")}{rules.length}{tr("\u6761\u89C4\u5219")}</Typography.Text>
            </div>

            {rulesQuery.isLoading && !rulesQuery.data ? (<StateView status="loading" rows={4}/>) : rulesQuery.isError && !rulesQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void rulesQuery.refetch()}/>) : rules.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219")} description={tr("\u521B\u5EFA\u89C4\u5219\u540E\uFF0C\u9762\u677F\u4F1A\u6309\u8BBE\u5B9A\u95F4\u9694\u68C0\u67E5\u5E76\u6267\u884C\u5BF9\u5E94\u64CD\u4F5C\u3002")} action={<Button type="primary" onClick={openCreate}>{tr("\u65B0\u5EFA\u89C4\u5219")}</Button>}/>) : (<DataTable<AutoCheckRule> rowKey={(rule) => `${rule.checkType}-${rule.uuid}`} columns={columns} dataSource={rules} pagination={false} scroll={{ x: 820 }} renderMobileCard={(rule) => (<div className={styles.stack}>
                            <div className={styles.cardTitle}>
                                <Typography.Text strong>{rule.levelName || tr("\u672A\u6307\u5B9A\u4E16\u754C")}</Typography.Text>
                                <StatusPill status={rule.enable ? 'success' : 'stopped'}>
                                    {rule.enable ? tr("\u5DF2\u542F\u7528") : tr("\u5DF2\u505C\u7528")}
                                </StatusPill>
                            </div>
                            <span className={styles.mono}>{rule.uuid}</span>
                            <div className={styles.metaRow}>
                                <span>{tr("\u68C0\u67E5\u95F4\u9694\uFF1A")}{rule.interval}{tr("\u5206\u949F")}</span>
                                <span>{tr("\u5EF6\u8FDF")}{rule.sleep}{tr("\u79D2 /")}{rule.times}{tr("\u6B21")}</span>
                            </div>
                            <Space wrap size={8}>
                                <Switch checked={rule.enable} loading={busyUuid === rule.uuid} onChange={(checked) => void toggleRule(rule, checked)} checkedChildren={tr("\u542F\u7528")} unCheckedChildren={tr("\u505C\u7528")}/>
                                <Button size="small" onClick={() => openEdit(rule)}>{tr("\u7F16\u8F91")}</Button>
                                <Button size="small" danger onClick={() => setDeleteTarget(rule)}>{tr("\u5220\u9664")}</Button>
                            </Space>
                        </div>)}/>)}

            <Modal open={modalOpen} title={editing ? tr("\u7F16\u8F91\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219") : tr("\u65B0\u5EFA\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219")} onOk={() => void submit()} onCancel={() => setModalOpen(false)} confirmLoading={saving} okText={tr("\u4FDD\u5B58")} cancelText={tr("\u53D6\u6D88")} destroyOnHidden width={620}>
                <Form form={form} layout="vertical" requiredMark>
                    <Form.Item label={tr("\u4ECE\u5F53\u524D\u4E16\u754C\u5FEB\u901F\u586B\u5145\uFF08\u53EF\u9009\uFF09")}>
                        <Select allowClear placeholder={tr("\u9009\u62E9\u4E16\u754C\u4EE5\u81EA\u52A8\u586B\u5165\u540D\u79F0\u548C UUID")} options={worldOptions(worlds)} onChange={(uuid: string | undefined) => {
            if (!uuid)
                return;
            const world = findWorld(worlds, uuid);
            if (world) {
                form.setFieldsValue({ levelName: world.name, uuid: world.uuid });
            }
        }}/>
                    </Form.Item>
                    <Form.Item label={tr("\u4E16\u754C\u540D\u79F0 (levelName)")} name="levelName" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165\u4E16\u754C\u540D\u79F0") }]}>
                        <Input placeholder={tr("\u4F8B\u5982 Master")}/>
                    </Form.Item>
                    <Form.Item label={tr("\u4E16\u754C UUID")} name="uuid" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165\u4E16\u754C UUID") }]}>
                        <Input placeholder={tr("\u4F8B\u5982 Master \u6216 Cluster_1/level_xxx")}/>
                    </Form.Item>
                    <div className={styles.writeGrid}>
                        <Form.Item label={tr("\u542F\u7528\u89C4\u5219")} name="enable" valuePropName="checked">
                            <Switch checkedChildren={tr("\u542F\u7528")} unCheckedChildren={tr("\u505C\u7528")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u68C0\u67E5\u95F4\u9694\uFF08\u5206\u949F\uFF09")} name="interval">
                            <InputNumber min={1} max={1440} style={{ width: '100%' }}/>
                        </Form.Item>
                        <Form.Item label={tr("\u516C\u544A\u5EF6\u8FDF\uFF08\u79D2\uFF09")} name="sleep">
                            <InputNumber min={0} max={3600} style={{ width: '100%' }}/>
                        </Form.Item>
                        <Form.Item label={tr("\u516C\u544A\u6B21\u6570")} name="times">
                            <InputNumber min={0} max={100} style={{ width: '100%' }}/>
                        </Form.Item>
                    </div>
                    <Form.Item label={tr("\u516C\u544A\u5185\u5BB9")} name="announcement">
                        <Input.TextArea rows={4} placeholder={tr("\u6267\u884C\u524D\u5728\u6E38\u620F\u5185\u53D1\u9001\u7684\u516C\u544A\uFF0C\u6BCF\u884C\u4E00\u6761")}/>
                    </Form.Item>
                </Form>
            </Modal>

            <ConfirmAction open={Boolean(deleteTarget)} risk="medium" title={tr("\u5220\u9664\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219")} description={deleteTarget
            ? trTpl("\u5373\u5C06\u5220\u9664\u4E16\u754C {0} \u7684\u201C{1}\u201D\u89C4\u5219\u3002", deleteTarget.levelName || deleteTarget.uuid, autoCheckLabel(checkType)) : undefined} impact={tr("\u540E\u7AEF\u901A\u8FC7\u505C\u7528\u89C4\u5219\u5B9E\u73B0\u5220\u9664\uFF08enable \u7F6E\u4E3A 0\uFF09\uFF0C\u4E4B\u540E\u68C0\u67E5\u4EFB\u52A1\u5C06\u5FFD\u7565\u8BE5\u4E16\u754C\u3002")} okText={tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} onSuccess={() => setDeleteTarget(null)}/>
        </div>);
}
interface TaskFormValues {
    levelName: string;
    uuid: string;
    cron: string;
    category: string;
    comment: string;
    announcement: string;
    sleep: number;
    times: number;
}
function ScheduledTasksPanel({ worlds, instructs, }: {
    worlds: World[];
    instructs: TaskInstruct[];
}) {
    const queryClient = useQueryClient();
    const [form] = Form.useForm<TaskFormValues>();
    const [modalOpen, setModalOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<ScheduledTask | null>(null);
    const tasksQuery = useQuery({
        queryKey: automationKeys.tasks,
        queryFn: fetchTasks,
        staleTime: 0,
        retry: false,
    });
    const tasks = tasksQuery.data ?? [];
    const errorInfo = describeSystemError(tasksQuery.error, tr("\u52A0\u8F7D\u5B9A\u65F6\u4EFB\u52A1\u5931\u8D25"));
    const cronDraft = Form.useWatch('cron', form) ?? '';
    const cronValidation = cronDraft.trim() ? validateCron(cronDraft) : null;
    const cronDescription = cronDraft.trim() && !cronValidation ? describeCron(cronDraft) : '';
    const categoryOptions = (instructs.length > 0 ? instructs : FALLBACK_CATEGORY_OPTIONS).map((item) => ({
        value: item.key,
        label: `${item.label}（${item.key}）`,
    }));
    const openCreate = () => {
        form.resetFields();
        form.setFieldsValue({
            levelName: '',
            uuid: '',
            cron: '0 4 * * *',
            category: 'backup',
            comment: '',
            announcement: '',
            sleep: 5,
            times: 1,
        });
        setModalOpen(true);
    };
    const submit = async () => {
        let values: TaskFormValues;
        try {
            values = await form.validateFields();
        }
        catch {
            return;
        }
        const cronError = validateCron(values.cron);
        if (cronError) {
            form.setFields([{ name: 'cron', errors: [cronError] }]);
            return;
        }
        const uuid = values.uuid.trim();
        if (uuid && !isValidSafeName(uuid)) {
            form.setFields([{ name: 'uuid', errors: [tr("UUID \u4EC5\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\u3001\u70B9\u548C\u8FDE\u5B57\u7B26\uFF0C\u4E0D\u80FD\u5305\u542B\u8DEF\u5F84\u5206\u9694\u7B26\u6216 ..")] }]);
            return;
        }
        const levelName = values.levelName.trim();
        if (levelName && (levelName.includes('..') || levelName.includes('/') || levelName.includes('\\') || containsControlChars(levelName))) {
            form.setFields([{ name: 'levelName', errors: [tr("\u4E16\u754C\u540D\u79F0\u4E0D\u80FD\u5305\u542B\u8DEF\u5F84\u5206\u9694\u7B26\u3001.. \u6216\u6362\u884C")] }]);
            return;
        }
        setSaving(true);
        try {
            await createTask({
                levelName,
                uuid,
                cron: normalizeCron(values.cron),
                category: values.category,
                comment: values.comment ?? '',
                announcement: values.announcement ?? '',
                sleep: values.sleep ?? 0,
                times: values.times ?? 0,
                script: 0,
            });
            message.success(tr("\u5B9A\u65F6\u4EFB\u52A1\u5DF2\u521B\u5EFA"));
            setModalOpen(false);
            await queryClient.invalidateQueries({ queryKey: automationKeys.tasks });
        }
        catch (error) {
            if (isFormValidationError(error))
                return;
            message.error(describeSystemError(error, tr("\u521B\u5EFA\u5B9A\u65F6\u4EFB\u52A1\u5931\u8D25")).message);
        }
        finally {
            setSaving(false);
        }
    };
    const confirmDelete = async () => {
        if (!deleteTarget)
            return;
        try {
            await deleteTask(deleteTarget.jobId);
            message.success(tr("\u5B9A\u65F6\u4EFB\u52A1\u5DF2\u5220\u9664"));
            await queryClient.invalidateQueries({ queryKey: automationKeys.tasks });
        }
        catch (error) {
            throw describeSystemError(error, tr("\u5220\u9664\u5B9A\u65F6\u4EFB\u52A1\u5931\u8D25")).message;
        }
    };
    const columns: TableColumnsType<ScheduledTask> = [
        {
            title: tr("\u4EFB\u52A1 ID"),
            dataIndex: 'jobId',
            key: 'jobId',
            width: 90,
        },
        {
            title: tr("\u4E16\u754C"),
            key: 'world',
            render: (_value, task) => (<div className={styles.listMeta}>
                    <Typography.Text strong>{task.levelName || tr("\u5168\u90E8/\u672A\u6307\u5B9A")}</Typography.Text>
                    {task.uuid ? <span className={styles.mono}>{task.uuid}</span> : null}
                </div>),
        },
        {
            title: tr("\u64CD\u4F5C\u7C7B\u522B"),
            dataIndex: 'category',
            key: 'category',
            render: (category: string) => (<Tag>{taskCategoryLabel(category, instructs)}</Tag>),
        },
        {
            title: tr("\u6267\u884C\u8BA1\u5212 (UTC+8)"),
            key: 'cron',
            render: (_value, task) => (<div className={styles.listMeta}>
                    <span className={styles.mono}>{task.cron}</span>
                    <span className={styles.muted}>{describeCron(task.cron)}</span>
                </div>),
        },
        {
            title: tr("\u4E0A\u6B21\u6267\u884C"),
            dataIndex: 'prev',
            key: 'prev',
            render: (value: string | null) => formatTaskTime(value),
        },
        {
            title: tr("\u4E0B\u6B21\u6267\u884C"),
            dataIndex: 'next',
            key: 'next',
            render: (value: string | null) => formatTaskTime(value),
        },
        {
            title: tr("\u72B6\u6001"),
            key: 'valid',
            width: 100,
            render: (_value, task) => (<StatusPill status={task.valid ? 'success' : 'stopped'}>
                    {task.valid ? tr("\u6B63\u5E38") : tr("\u5DF2\u5931\u6548")}
                </StatusPill>),
        },
        {
            title: tr("\u5907\u6CE8 / \u516C\u544A"),
            key: 'comment',
            render: (_value, task) => (<div className={styles.listMeta}>
                    {task.comment ? <span>{task.comment}</span> : <span className={styles.muted}>{tr("\u65E0\u5907\u6CE8")}</span>}
                    {task.announcement ? (<span className={styles.muted}>{tr("\u516C\u544A\uFF1A")}{task.announcement.split('\n')[0]}</span>) : null}
                </div>),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            render: (_value, task) => (<Button size="small" danger onClick={() => setDeleteTarget(task)}>{tr("\u5220\u9664")}</Button>),
        },
    ];
    return (<div className={styles.stack}>
            <div className={styles.toolbar}>
                <Space wrap size={8}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{tr("\u65B0\u5EFA\u5B9A\u65F6\u4EFB\u52A1")}</Button>
                    <Button icon={<ReloadOutlined />} loading={tasksQuery.isFetching} onClick={() => void tasksQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                </Space>
                <Typography.Text type="secondary">{tr("\u5171")}{tasks.length}{tr("\u4E2A\u4EFB\u52A1 \u00B7 \u65F6\u95F4\u5747\u4E3A UTC+8")}</Typography.Text>
            </div>

            <Alert type="info" showIcon title={tr("\u5B9A\u65F6\u4EFB\u52A1\u8BF4\u660E")} description={tr("\u5B9A\u65F6\u4EFB\u52A1\u6309 Cron \u8BA1\u5212\u6267\u884C\u5907\u4EFD\u3001\u66F4\u65B0\u3001\u542F\u505C\u4E16\u754C\u7B49\u64CD\u4F5C\uFF1B\u5F53\u524D\u63A5\u53E3\u4EC5\u652F\u6301\u521B\u5EFA\u4E0E\u5220\u9664\uFF0C\u5982\u9700\u8C03\u6574\u8BF7\u5220\u9664\u540E\u91CD\u65B0\u521B\u5EFA\u3002")}/>

            {tasksQuery.isLoading && !tasksQuery.data ? (<StateView status="loading" rows={4}/>) : tasksQuery.isError && !tasksQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u5B9A\u65F6\u4EFB\u52A1\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void tasksQuery.refetch()}/>) : tasks.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u5B9A\u65F6\u4EFB\u52A1")} description={tr("\u521B\u5EFA\u5B9A\u65F6\u4EFB\u52A1\u540E\uFF0C\u9762\u677F\u4F1A\u6309 Cron \u8BA1\u5212\u81EA\u52A8\u6267\u884C\u9009\u5B9A\u64CD\u4F5C\u3002")} action={<Button type="primary" onClick={openCreate}>{tr("\u65B0\u5EFA\u5B9A\u65F6\u4EFB\u52A1")}</Button>}/>) : (<DataTable<ScheduledTask> rowKey={(task) => String(task.jobId)} columns={columns} dataSource={tasks} pagination={{ pageSize: 10 }} scroll={{ x: 1080 }} renderMobileCard={(task) => (<div className={styles.stack}>
                            <div className={styles.cardTitle}>
                                <Typography.Text strong>#{task.jobId} {task.levelName || tr("\u5168\u90E8/\u672A\u6307\u5B9A")}</Typography.Text>
                                <StatusPill status={task.valid ? 'success' : 'stopped'}>
                                    {task.valid ? tr("\u6B63\u5E38") : tr("\u5DF2\u5931\u6548")}
                                </StatusPill>
                            </div>
                            <div className={styles.metaRow}>
                                <Tag>{taskCategoryLabel(task.category, instructs)}</Tag>
                                <span className={styles.mono}>{task.cron}</span>
                            </div>
                            <span className={styles.muted}>{describeCron(task.cron)}</span>
                            <div className={styles.metaRow}>
                                <span>{tr("\u4E0B\u6B21\uFF1A")}{formatTaskTime(task.next)}</span>
                                <span>{tr("\u4E0A\u6B21\uFF1A")}{formatTaskTime(task.prev)}</span>
                            </div>
                            {task.comment ? <span>{tr("\u5907\u6CE8\uFF1A")}{task.comment}</span> : null}
                            <Button size="small" danger onClick={() => setDeleteTarget(task)}>{tr("\u5220\u9664")}</Button>
                        </div>)}/>)}

            <Modal open={modalOpen} title={tr("\u65B0\u5EFA\u5B9A\u65F6\u4EFB\u52A1")} onOk={() => void submit()} onCancel={() => setModalOpen(false)} confirmLoading={saving} okText={tr("\u521B\u5EFA")} cancelText={tr("\u53D6\u6D88")} destroyOnHidden width={640}>
                <Form form={form} layout="vertical" requiredMark>
                    <Form.Item label={tr("\u4ECE\u5F53\u524D\u4E16\u754C\u5FEB\u901F\u586B\u5145\uFF08\u53EF\u9009\uFF09")}>
                        <Select allowClear placeholder={tr("\u9009\u62E9\u4E16\u754C\u4EE5\u81EA\u52A8\u586B\u5165\u540D\u79F0\u548C UUID")} options={worldOptions(worlds)} onChange={(uuid: string | undefined) => {
            if (!uuid)
                return;
            const world = findWorld(worlds, uuid);
            if (world) {
                form.setFieldsValue({ levelName: world.name, uuid: world.uuid });
            }
        }}/>
                    </Form.Item>
                    <div className={styles.writeGrid}>
                        <Form.Item label={tr("\u4E16\u754C\u540D\u79F0 (levelName)")} name="levelName">
                            <Input placeholder={tr("\u4F8B\u5982 Master")}/>
                        </Form.Item>
                        <Form.Item label={tr("\u4E16\u754C UUID")} name="uuid">
                            <Input placeholder={tr("\u4F8B\u5982 Master")}/>
                        </Form.Item>
                    </div>
                    <Form.Item label={tr("Cron \u8868\u8FBE\u5F0F (UTC+8)")} name="cron" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165 Cron \u8868\u8FBE\u5F0F") }]} validateStatus={cronValidation ? 'error' : undefined} help={cronValidation
            ? cronValidation
            : cronDescription
                ? trTpl("\u6267\u884C\u8BA1\u5212\uFF1A{0}", cronDescription) : tr("\u683C\u5F0F\uFF1A\u5206 \u65F6 \u65E5 \u6708 \u661F\u671F\uFF0C\u4F8B\u5982 0 4 * * * \u8868\u793A\u6BCF\u5929 04:00")}>
                        <Input placeholder="0 4 * * *"/>
                    </Form.Item>
                    <Form.Item label={tr("\u64CD\u4F5C\u7C7B\u522B")} name="category" rules={[{ required: true, message: tr("\u8BF7\u9009\u62E9\u64CD\u4F5C\u7C7B\u522B") }]}>
                        <Select options={categoryOptions} placeholder={tr("\u9009\u62E9\u8981\u6267\u884C\u7684\u64CD\u4F5C")}/>
                    </Form.Item>
                    <Form.Item label={tr("\u5907\u6CE8")} name="comment">
                        <Input placeholder={tr("\u4FBF\u4E8E\u8BC6\u522B\u7684\u4EFB\u52A1\u8BF4\u660E")}/>
                    </Form.Item>
                    <Form.Item label={tr("\u516C\u544A\u5185\u5BB9")} name="announcement">
                        <Input.TextArea rows={4} placeholder={tr("\u6267\u884C\u524D\u5728\u6E38\u620F\u5185\u53D1\u9001\u7684\u516C\u544A\uFF0C\u6BCF\u884C\u4E00\u6761")}/>
                    </Form.Item>
                    <div className={styles.writeGrid}>
                        <Form.Item label={tr("\u516C\u544A\u5EF6\u8FDF\uFF08\u79D2\uFF09")} name="sleep">
                            <InputNumber min={0} max={3600} style={{ width: '100%' }}/>
                        </Form.Item>
                        <Form.Item label={tr("\u516C\u544A\u6B21\u6570")} name="times">
                            <InputNumber min={0} max={100} style={{ width: '100%' }}/>
                        </Form.Item>
                    </div>
                </Form>
            </Modal>

            <ConfirmAction open={Boolean(deleteTarget)} risk="medium" title={tr("\u5220\u9664\u5B9A\u65F6\u4EFB\u52A1")} description={deleteTarget
            ? trTpl("\u5373\u5C06\u5220\u9664\u5B9A\u65F6\u4EFB\u52A1 #{0}\uFF08{1}\uFF0C\u8BA1\u5212 {2}\uFF09\u3002", deleteTarget.jobId, taskCategoryLabel(deleteTarget.category, instructs), deleteTarget.cron) : undefined} impact={tr("\u5220\u9664\u540E\u8BE5\u4EFB\u52A1\u5C06\u4E0D\u518D\u6309\u8BA1\u5212\u6267\u884C\uFF0C\u4E14\u65E0\u6CD5\u6062\u590D\uFF0C\u9700\u8981\u91CD\u65B0\u521B\u5EFA\u3002")} okText={tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} onSuccess={() => setDeleteTarget(null)}/>
        </div>);
}
export default function AutomationPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const queryClient = useQueryClient();
    const activeTab = resolveTab(searchParams.get('tab'));
    const { checkType } = TAB_CONFIG[activeTab];
    const instructQuery = useQuery({
        queryKey: automationKeys.instruct,
        queryFn: fetchTaskInstructs,
        staleTime: 5 * 60000,
        retry: false,
    });
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 30000,
        retry: false,
    });
    const worlds = worldsQuery.data ?? [];
    const instructs = instructQuery.data ?? [];
    const tabItems = (Object.keys(TAB_CONFIG) as AutomationTabKey[]).map((key) => ({
        key,
        label: TAB_CONFIG[key].label,
        children: (<AutoCheckPanel key={TAB_CONFIG[key].checkType} checkType={TAB_CONFIG[key].checkType} worlds={worlds}/>),
    }));
    return (<div className={styles.page}>
            <PageHeader title={tr("\u81EA\u52A8\u5316")} description={tr("\u914D\u7F6E\u81EA\u52A8\u66F4\u65B0\u3001\u6389\u7EBF\u91CD\u542F\u3001\u6A21\u7EC4\u66F4\u65B0\u89C4\u5219\uFF0C\u4EE5\u53CA\u6309 Cron \u8BA1\u5212\u6267\u884C\u7684\u5B9A\u65F6\u4EFB\u52A1\u3002")} actions={<Button icon={<ReloadOutlined />} onClick={() => void queryClient.invalidateQueries({ queryKey: ['v2', 'automation'] })}>{tr("\u5237\u65B0")}</Button>}/>

            <Card>
                <Tabs activeKey={activeTab} onChange={(key) => setSearchParams({ tab: key }, { replace: true })} items={tabItems}/>
            </Card>

            <Card title={tr("\u5B9A\u65F6\u4EFB\u52A1")} size="small">
                <ScheduledTasksPanel worlds={worlds} instructs={instructs}/>
            </Card>

            <Typography.Text type="secondary" className={styles.muted}>{tr("\u5F53\u524D\u81EA\u52A8\u7EF4\u62A4\u89C4\u5219\u7C7B\u578B\uFF1A")}{checkType}（{autoCheckLabel(checkType)}）
            </Typography.Text>
        </div>);
}
