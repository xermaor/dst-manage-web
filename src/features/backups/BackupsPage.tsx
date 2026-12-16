import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useRef, useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Descriptions, Input, InputNumber, Modal, Space, Switch, Tabs, Tag, Typography, type TableColumnsType, } from 'antd';
import { CloudUploadOutlined, DownloadOutlined, PlusOutlined, ReloadOutlined, WarningOutlined, } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import DataTable from '../../shared/ui/DataTable';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { ApiError } from '../../shared/api/http';
import { message } from '../../lib/feedback';
import { backupDownloadPath, formatBackupTime, formatFileSize, isBackupZipName, isGameRunningError, type BackupItem, type BackupSnapshotSetting, type SaveHealthLevel, } from '../../entities/backup/helpers';
import { backupKeys, createBackup, deleteBackups, fetchBackups, fetchSaveHealth, fetchSnapshotBackups, fetchSnapshotSetting, renameBackup, restoreBackup, saveSnapshotSetting, uploadBackup, } from '../../entities/backup/queries';
import styles from './backups.module.css';
const TABS = ['list', 'health', 'snapshot'] as const;
type BackupsTab = (typeof TABS)[number];
type ConfirmTarget = {
    kind: 'restore';
    backup: BackupItem;
} | {
    kind: 'delete';
    backup: BackupItem;
};
function parseTab(value: string | null): BackupsTab {
    return value && (TABS as readonly string[]).includes(value) ? (value as BackupsTab) : 'list';
}
function errorText(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        if (isGameRunningError(error)) {
            return tr("\u6E38\u620F\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u670D\u52A1\u5668\u540E\u518D\u64CD\u4F5C");
        }
        const base = error.message || fallback;
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${base} (${error.errorCode})`;
        }
        return base;
    }
    if (error instanceof Error && error.message)
        return error.message;
    return fallback;
}
function errorRequestId(error: unknown): string | undefined {
    return error instanceof ApiError ? error.requestId : undefined;
}
function boolTag(value: boolean, trueText = tr("\u6B63\u5E38"), falseText = tr("\u7F3A\u5931")) {
    return <Tag color={value ? 'success' : 'error'}>{value ? trueText : falseText}</Tag>;
}
const DEFAULT_SNAPSHOT_SETTING: BackupSnapshotSetting = {
    name: '',
    enable: 0,
    interval: 60,
    maxSnapshots: 5,
    isCSave: 0,
};
export default function BackupsPage() {
    const queryClient = useQueryClient();
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = parseTab(searchParams.get('tab'));
    // List state
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [searchDraft, setSearchDraft] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [createOpen, setCreateOpen] = useState(false);
    const [createName, setCreateName] = useState('');
    const [creating, setCreating] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [renameTarget, setRenameTarget] = useState<BackupItem | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [renaming, setRenaming] = useState(false);
    const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
    const [restoreError, setRestoreError] = useState<string | null>(null);
    // Snapshot form state: local edits override the fetched setting until saved/reset.
    const [snapshotDraft, setSnapshotDraft] = useState<BackupSnapshotSetting | null>(null);
    const [savingSetting, setSavingSetting] = useState(false);
    const [snapshotPage, setSnapshotPage] = useState(1);
    const [snapshotPageSize, setSnapshotPageSize] = useState(10);
    const setTab = (tab: BackupsTab) => {
        const next = new URLSearchParams(searchParams);
        if (tab === 'list')
            next.delete('tab');
        else
            next.set('tab', tab);
        setSearchParams(next, { replace: true });
    };
    const invalidateBackups = () => {
        void queryClient.invalidateQueries({ queryKey: backupKeys.all });
    };
    const listQuery = useQuery({
        queryKey: backupKeys.list({ page, pageSize, q: searchQuery }),
        queryFn: ({ signal }) => fetchBackups({ page, pageSize, q: searchQuery }, signal),
        enabled: activeTab === 'list',
    });
    const healthQuery = useQuery({
        queryKey: backupKeys.saveHealth(),
        queryFn: ({ signal }) => fetchSaveHealth(signal),
        enabled: activeTab === 'health',
        staleTime: 0,
    });
    const settingQuery = useQuery({
        queryKey: backupKeys.snapshotSetting(),
        queryFn: ({ signal }) => fetchSnapshotSetting(signal),
        enabled: activeTab === 'snapshot',
    });
    const snapshotsQuery = useQuery({
        queryKey: backupKeys.snapshots(snapshotPage, snapshotPageSize),
        queryFn: ({ signal }) => fetchSnapshotBackups(snapshotPage, snapshotPageSize, signal),
        enabled: activeTab === 'snapshot',
    });
    const snapshotForm = snapshotDraft ?? settingQuery.data ?? DEFAULT_SNAPSHOT_SETTING;
    const updateSnapshotForm = (patch: Partial<BackupSnapshotSetting>) => {
        setSnapshotDraft({ ...snapshotForm, ...patch });
    };
    const handleCreate = async () => {
        setCreating(true);
        try {
            const result = await createBackup(createName.trim() || undefined);
            message.success(trTpl("\u5DF2\u521B\u5EFA\u5907\u4EFD {0}", result.backupName || '').trim());
            setCreateOpen(false);
            setCreateName('');
            invalidateBackups();
        }
        catch (error) {
            message.error(errorText(error, tr("\u521B\u5EFA\u5907\u4EFD\u5931\u8D25")));
        }
        finally {
            setCreating(false);
        }
    };
    const handleUploadClick = () => {
        fileInputRef.current?.click();
    };
    const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file)
            return;
        if (!isBackupZipName(file.name)) {
            message.error(tr("\u4EC5\u652F\u6301\u4E0A\u4F20 .zip \u683C\u5F0F\u7684\u5907\u4EFD\u6587\u4EF6"));
            return;
        }
        setUploading(true);
        try {
            const result = await uploadBackup(file);
            message.success(trTpl("\u5DF2\u4E0A\u4F20\u5907\u4EFD {0}", result.fileName));
            invalidateBackups();
        }
        catch (error) {
            message.error(errorText(error, tr("\u4E0A\u4F20\u5907\u4EFD\u5931\u8D25")));
        }
        finally {
            setUploading(false);
        }
    };
    const handleRename = async () => {
        if (!renameTarget)
            return;
        const nextName = renameValue.trim();
        if (!nextName) {
            message.warning(tr("\u8BF7\u8F93\u5165\u65B0\u7684\u5907\u4EFD\u540D\u79F0"));
            return;
        }
        setRenaming(true);
        try {
            const result = await renameBackup(renameTarget.fileName, nextName);
            message.success(trTpl("\u5DF2\u91CD\u547D\u540D\u4E3A {0}", result.fileName));
            setRenameTarget(null);
            setRenameValue('');
            invalidateBackups();
        }
        catch (error) {
            message.error(errorText(error, tr("\u91CD\u547D\u540D\u5907\u4EFD\u5931\u8D25")));
        }
        finally {
            setRenaming(false);
        }
    };
    const handleConfirm = async () => {
        if (!confirmTarget)
            return;
        const backup = confirmTarget.backup;
        try {
            if (confirmTarget.kind === 'restore') {
                await restoreBackup(backup.fileName);
                message.success(trTpl("\u5DF2\u6062\u590D\u5907\u4EFD {0}", backup.fileName));
            }
            else {
                await deleteBackups([backup.fileName]);
                message.success(trTpl("\u5DF2\u5220\u9664\u5907\u4EFD {0}", backup.fileName));
            }
        }
        catch (error) {
            const text = errorText(error, confirmTarget.kind === 'restore' ? tr("\u6062\u590D\u5907\u4EFD\u5931\u8D25") : tr("\u5220\u9664\u5907\u4EFD\u5931\u8D25"));
            message.error(text);
            if (confirmTarget.kind === 'restore')
                setRestoreError(text);
            throw error;
        }
        invalidateBackups();
    };
    const openRestore = (backup: BackupItem) => {
        setRestoreError(null);
        setConfirmTarget({ kind: 'restore', backup });
    };
    const handleSaveSetting = async () => {
        if (!snapshotForm.interval || snapshotForm.interval < 1) {
            message.warning(tr("\u5FEB\u7167\u95F4\u9694\u5FC5\u987B\u5927\u4E8E 0"));
            return;
        }
        if (snapshotForm.maxSnapshots < 0) {
            message.warning(tr("\u6700\u5927\u5FEB\u7167\u6570\u4E0D\u80FD\u5C0F\u4E8E 0"));
            return;
        }
        setSavingSetting(true);
        try {
            const saved = await saveSnapshotSetting(snapshotForm);
            setSnapshotDraft(saved);
            message.success(tr("\u5FEB\u7167\u8BBE\u7F6E\u5DF2\u4FDD\u5B58"));
            void queryClient.invalidateQueries({ queryKey: backupKeys.snapshotSetting() });
        }
        catch (error) {
            message.error(errorText(error, tr("\u4FDD\u5B58\u5FEB\u7167\u8BBE\u7F6E\u5931\u8D25")));
        }
        finally {
            setSavingSetting(false);
        }
    };
    const handleDownload = (fileName: string) => {
        window.open(backupDownloadPath(fileName), '_blank', 'noopener,noreferrer');
    };
    const listColumns: TableColumnsType<BackupItem> = [
        {
            title: tr("\u5907\u4EFD\u6587\u4EF6"),
            dataIndex: 'fileName',
            key: 'fileName',
            width: 320,
            render: (value: string) => (<Typography.Text strong className={styles.mono}>
                    {value}
                </Typography.Text>),
        },
        {
            title: tr("\u5927\u5C0F"),
            dataIndex: 'fileSize',
            key: 'fileSize',
            width: 110,
            render: (value: number) => formatFileSize(value),
        },
        {
            title: tr("\u521B\u5EFA\u65F6\u95F4"),
            key: 'createTime',
            width: 180,
            render: (_, backup) => formatBackupTime(backup.createTime || backup.time),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 280,
            render: (_, backup) => (<Space size={4} wrap>
                    <Button size="small" type="link" icon={<DownloadOutlined />} onClick={() => handleDownload(backup.fileName)}>{tr("\u4E0B\u8F7D")}</Button>
                    <Button size="small" type="link" onClick={() => openRestore(backup)}>{tr("\u6062\u590D")}</Button>
                    <Button size="small" type="link" onClick={() => {
                    setRenameTarget(backup);
                    setRenameValue(backup.fileName.replace(/\.zip$/i, ''));
                }}>{tr("\u91CD\u547D\u540D")}</Button>
                    <Button size="small" type="link" danger onClick={() => setConfirmTarget({ kind: 'delete', backup })}>{tr("\u5220\u9664")}</Button>
                </Space>),
        },
    ];
    const levelColumns: TableColumnsType<SaveHealthLevel> = [
        {
            title: tr("\u4E16\u754C"),
            key: 'level',
            render: (_, level) => (<div className={styles.nameCell}>
                    <Typography.Text strong>{level.name || level.uuid}</Typography.Text>
                    <Typography.Text type="secondary" className={styles.mono}>
                        {level.uuid}
                    </Typography.Text>
                </div>),
        },
        { title: tr("\u76EE\u5F55"), dataIndex: 'dirExists', key: 'dirExists', width: 90, render: (v: boolean) => boolTag(v, tr("\u5B58\u5728"), tr("\u7F3A\u5931")) },
        { title: 'server.ini', dataIndex: 'serverIni', key: 'serverIni', width: 100, render: (v: boolean) => boolTag(v) },
        { title: 'modoverrides', dataIndex: 'modoverrides', key: 'modoverrides', width: 120, render: (v: boolean) => boolTag(v) },
        { title: 'leveldataoverride', dataIndex: 'leveldataoverride', key: 'leveldataoverride', width: 150, render: (v: boolean) => boolTag(v) },
        { title: tr("\u4F1A\u8BDD\u76EE\u5F55"), dataIndex: 'sessionDir', key: 'sessionDir', width: 100, render: (v: boolean) => boolTag(v, tr("\u5B58\u5728"), tr("\u7F3A\u5931")) },
    ];
    const snapshotColumns: TableColumnsType<BackupItem> = [
        {
            title: tr("\u5FEB\u7167\u6587\u4EF6"),
            dataIndex: 'fileName',
            key: 'fileName',
            render: (value: string) => (<Typography.Text className={styles.mono}>{value}</Typography.Text>),
        },
        {
            title: tr("\u5927\u5C0F"),
            dataIndex: 'fileSize',
            key: 'fileSize',
            width: 110,
            render: (value: number) => formatFileSize(value),
        },
        {
            title: tr("\u521B\u5EFA\u65F6\u95F4"),
            key: 'createTime',
            width: 180,
            render: (_, backup) => formatBackupTime(backup.createTime || backup.time),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 160,
            render: (_, backup) => (<Space size={4}>
                    <Button size="small" type="link" icon={<DownloadOutlined />} onClick={() => handleDownload(backup.fileName)}>{tr("\u4E0B\u8F7D")}</Button>
                    <Button size="small" type="link" onClick={() => openRestore(backup)}>{tr("\u6062\u590D")}</Button>
                </Space>),
        },
    ];
    const listTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <div className={styles.toolbarGroup}>
                    <Input allowClear value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} onPressEnter={() => {
            setSearchQuery(searchDraft.trim());
            setPage(1);
        }} placeholder={tr("\u6309\u5907\u4EFD\u6587\u4EF6\u540D\u641C\u7D22")} className={styles.searchInput}/>
                    <Button onClick={() => {
            setSearchQuery(searchDraft.trim());
            setPage(1);
        }}>{tr("\u641C\u7D22")}</Button>
                </div>
                <Space wrap>
                    <Button icon={<ReloadOutlined />} onClick={() => void listQuery.refetch()} loading={listQuery.isFetching && !listQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
                    <input ref={fileInputRef} type="file" accept=".zip,application/zip" className={styles.hiddenInput} onChange={(event) => void handleFileChange(event)}/>
                    <Button icon={<CloudUploadOutlined />} loading={uploading} onClick={handleUploadClick}>{tr("\u4E0A\u4F20\u5907\u4EFD")}</Button>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setCreateName('');
            setCreateOpen(true);
        }}>{tr("\u65B0\u5EFA\u5907\u4EFD")}</Button>
                </Space>
            </div>

            <Alert type="info" showIcon title={tr("\u5907\u4EFD\u4E0E\u6062\u590D\u63D0\u793A")} description={tr("\u6062\u590D\u4E0E\u5220\u9664\u5C5E\u4E8E\u9AD8\u98CE\u9669\u64CD\u4F5C\uFF0C\u9700\u8981\u8F93\u5165\u5B8C\u6574\u5907\u4EFD\u6587\u4EF6\u540D\u786E\u8BA4\u3002\u6062\u590D\u524D\u8BF7\u786E\u4FDD\u6E38\u620F\u670D\u52A1\u5668\u5DF2\u505C\u6B62\uFF0C\u5426\u5219\u4F1A\u88AB\u62D2\u7EDD\u3002")}/>

            {listQuery.isLoading ? (<StateView status="loading" rows={6}/>) : listQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u5907\u4EFD\u5217\u8868\u5931\u8D25")} description={errorText(listQuery.error, tr("\u83B7\u53D6\u5907\u4EFD\u5217\u8868\u5931\u8D25"))} requestId={errorRequestId(listQuery.error)} onRetry={() => void listQuery.refetch()}/>) : (<DataTable<BackupItem> rowKey={(backup) => backup.fileName} columns={listColumns} dataSource={listQuery.data?.items ?? []} loading={listQuery.isFetching} pagination={{
                current: listQuery.data?.page ?? page,
                pageSize: listQuery.data?.pageSize ?? pageSize,
                total: listQuery.data?.total ?? 0,
                showSizeChanger: true,
                onChange: (nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                },
            }} emptyTitle={tr("\u6682\u65E0\u5907\u4EFD")} emptyDescription={tr("\u53EF\u65B0\u5EFA\u5907\u4EFD\u3001\u4E0A\u4F20\u5907\u4EFD\u6587\u4EF6\uFF0C\u6216\u7B49\u5F85\u81EA\u52A8\u5FEB\u7167\u751F\u6210")} renderMobileCard={(backup) => (<div className={styles.mobileCard}>
                            <div className={styles.mobileHeader}>
                                <Typography.Text strong className={styles.mono}>
                                    {backup.fileName}
                                </Typography.Text>
                                <Tag>{formatFileSize(backup.fileSize)}</Tag>
                            </div>
                            <Typography.Text type="secondary" className={styles.small}>{tr("\u521B\u5EFA\u65F6\u95F4\uFF1A")}{formatBackupTime(backup.createTime || backup.time)}
                            </Typography.Text>
                            <div className={styles.mobileActions}>
                                <Button size="small" icon={<DownloadOutlined />} onClick={() => handleDownload(backup.fileName)}>{tr("\u4E0B\u8F7D")}</Button>
                                <Button size="small" onClick={() => openRestore(backup)}>{tr("\u6062\u590D")}</Button>
                                <Button size="small" onClick={() => {
                    setRenameTarget(backup);
                    setRenameValue(backup.fileName.replace(/\.zip$/i, ''));
                }}>{tr("\u91CD\u547D\u540D")}</Button>
                                <Button size="small" danger onClick={() => setConfirmTarget({ kind: 'delete', backup })}>{tr("\u5220\u9664")}</Button>
                            </div>
                        </div>)}/>)}
        </div>);
    const healthTab = (<div className={styles.tabContent}>
            <div className={styles.toolbar}>
                <Typography.Text type="secondary">{tr("\u68C0\u67E5\u5F53\u524D\u96C6\u7FA4\u7684\u914D\u7F6E\u6587\u4EF6\u3001\u4EE4\u724C\u3001\u4E16\u754C\u5B58\u6863\u4E0E\u6A21\u7EC4\u914D\u7F6E\u5B8C\u6574\u6027\u3002")}</Typography.Text>
                <Button icon={<ReloadOutlined />} loading={healthQuery.isFetching && !healthQuery.isLoading} onClick={() => void healthQuery.refetch()}>{tr("\u91CD\u65B0\u68C0\u67E5")}</Button>
            </div>

            {healthQuery.isLoading ? (<StateView status="loading" rows={6}/>) : healthQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u5B58\u6863\u5065\u5EB7\u72B6\u6001\u5931\u8D25")} description={errorText(healthQuery.error, tr("\u83B7\u53D6\u5B58\u6863\u5065\u5EB7\u72B6\u6001\u5931\u8D25"))} requestId={errorRequestId(healthQuery.error)} onRetry={() => void healthQuery.refetch()}/>) : healthQuery.data ? (<div className={styles.sectionStack}>
                    <Alert type={healthQuery.data.healthy ? 'success' : 'error'} showIcon title={healthQuery.data.healthy ? tr("\u5B58\u6863\u5065\u5EB7\u68C0\u67E5\u901A\u8FC7") : tr("\u5B58\u6863\u5B58\u5728\u5F02\u5E38")} description={trTpl("\u96C6\u7FA4\uFF1A{0} \u00B7 \u68C0\u67E5\u65F6\u95F4\uFF1A{1}", healthQuery.data.clusterName || tr("\u5F53\u524D\u96C6\u7FA4"), formatBackupTime(healthQuery.data.checkedAt))}/>

                    <div className={styles.summaryGrid}>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u6574\u4F53\u72B6\u6001")}</div>
                            <div className={styles.statValue}>
                                <StatusPill status={healthQuery.data.healthy ? 'success' : 'error'}>
                                    {healthQuery.data.healthy ? tr("\u5065\u5EB7") : tr("\u5F02\u5E38")}
                                </StatusPill>
                            </div>
                            <div className={styles.statHint}>
                                {healthQuery.data.status || (healthQuery.data.healthy ? 'healthy' : 'unhealthy')}
                            </div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u95EE\u9898\u6570\u91CF")}</div>
                            <div className={styles.statValue}>{healthQuery.data.issues.length}</div>
                            <div className={styles.statHint}>{tr("\u9700\u8981\u4FEE\u590D\u7684\u963B\u585E\u9879")}</div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u8B66\u544A\u6570\u91CF")}</div>
                            <div className={styles.statValue}>{healthQuery.data.warnings.length}</div>
                            <div className={styles.statHint}>{tr("\u5EFA\u8BAE\u5173\u6CE8\u7684\u975E\u963B\u585E\u9879")}</div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u4E16\u754C\u6570\u91CF")}</div>
                            <div className={styles.statValue}>{healthQuery.data.levels.length}</div>
                            <div className={styles.statHint}>{tr("\u5DF2\u914D\u7F6E\u7684\u4E16\u754C\u5B58\u6863")}</div>
                        </div>
                    </div>

                    <Card size="small" title={tr("\u57FA\u7840\u68C0\u67E5")}>
                        <Space size={8} wrap>
                            <span>cluster.ini：{boolTag(healthQuery.data.hasClusterIni)}</span>
                            <span>{tr("\u96C6\u7FA4\u4EE4\u724C\uFF1A")}{boolTag(healthQuery.data.hasToken)}</span>
                            <span>level.json：{boolTag(healthQuery.data.hasLevelJSON)}</span>
                            <span>{tr("\u6A21\u7EC4\u914D\u7F6E\uFF1A")}{boolTag(healthQuery.data.hasModSetup)}</span>
                        </Space>
                        <Descriptions column={1} size="small" className={styles.healthMeta} items={[
                { key: 'clusterName', label: tr("\u96C6\u7FA4\u540D\u79F0"), children: healthQuery.data.clusterName || '—' },
                { key: 'clusterDir', label: tr("\u96C6\u7FA4\u76EE\u5F55"), children: <span className={styles.mono}>{healthQuery.data.clusterDir || '—'}</span> },
                { key: 'checkedAt', label: tr("\u68C0\u67E5\u65F6\u95F4"), children: formatBackupTime(healthQuery.data.checkedAt) },
            ]}/>
                    </Card>

                    {healthQuery.data.issues.length > 0 ? (<Alert type="error" showIcon icon={<WarningOutlined />} title={tr("\u53D1\u73B0\u4EE5\u4E0B\u95EE\u9898")} description={<ul className={styles.plainList}>
                                    {healthQuery.data.issues.map((issue, index) => (<li key={`${issue}-${index}`}>{issue}</li>))}
                                </ul>}/>) : null}

                    {healthQuery.data.warnings.length > 0 ? (<Alert type="warning" showIcon title={tr("\u8B66\u544A")} description={<ul className={styles.plainList}>
                                    {healthQuery.data.warnings.map((warning, index) => (<li key={`${warning}-${index}`}>{warning}</li>))}
                                </ul>}/>) : null}

                    {healthQuery.data.levels.length > 0 ? (<DataTable<SaveHealthLevel> rowKey={(level) => level.uuid || level.name} columns={levelColumns} dataSource={healthQuery.data.levels} pagination={false} renderMobileCard={(level) => (<div className={styles.mobileCard}>
                                    <div className={styles.mobileHeader}>
                                        <div className={styles.nameCell}>
                                            <Typography.Text strong>{level.name || level.uuid}</Typography.Text>
                                            <Typography.Text type="secondary" className={styles.mono}>
                                                {level.uuid}
                                            </Typography.Text>
                                        </div>
                                    </div>
                                    <Space size={4} wrap>
                                        <Tag color={level.dirExists ? 'success' : 'error'}>{tr("\u76EE\u5F55")}{level.dirExists ? tr("\u5B58\u5728") : tr("\u7F3A\u5931")}</Tag>
                                        <Tag color={level.serverIni ? 'success' : 'error'}>server.ini</Tag>
                                        <Tag color={level.modoverrides ? 'success' : 'error'}>modoverrides</Tag>
                                        <Tag color={level.leveldataoverride ? 'success' : 'error'}>leveldataoverride</Tag>
                                        <Tag color={level.sessionDir ? 'success' : 'error'}>{tr("\u4F1A\u8BDD\u76EE\u5F55")}</Tag>
                                    </Space>
                                </div>)}/>) : (<StateView status="empty" title={tr("\u6CA1\u6709\u4E16\u754C\u5B58\u6863\u8BB0\u5F55")}/>)}
                </div>) : null}
        </div>);
    const snapshotTab = (<div className={styles.tabContent}>
            {settingQuery.isLoading ? (<StateView status="loading" rows={4}/>) : settingQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u5FEB\u7167\u8BBE\u7F6E\u5931\u8D25")} description={errorText(settingQuery.error, tr("\u83B7\u53D6\u5FEB\u7167\u8BBE\u7F6E\u5931\u8D25"))} requestId={errorRequestId(settingQuery.error)} onRetry={() => {
                setSnapshotDraft(null);
                void settingQuery.refetch();
            }}/>) : (<Card size="small" title={tr("\u81EA\u52A8\u5FEB\u7167\u8BBE\u7F6E")} extra={(<Button icon={<ReloadOutlined />} size="small" onClick={() => {
                    setSnapshotDraft(null);
                    void settingQuery.refetch();
                }}>{tr("\u91CD\u65B0\u52A0\u8F7D")}</Button>)}>
                    <div className={styles.formGrid}>
                        <div className={styles.formField}>
                            <span className={styles.formLabel}>{tr("\u5FEB\u7167\u540D\u79F0\u524D\u7F00")}</span>
                            <Input value={snapshotForm.name} onChange={(event) => updateSnapshotForm({ name: event.target.value })} placeholder={tr("\u4F8B\u5982 (snapshot)")} disabled={savingSetting}/>
                        </div>
                        <div className={styles.formField}>
                            <span className={styles.formLabel}>{tr("\u542F\u7528\u81EA\u52A8\u5FEB\u7167")}</span>
                            <Switch checked={snapshotForm.enable === 1} onChange={(checked) => updateSnapshotForm({ enable: checked ? 1 : 0 })} disabled={savingSetting}/>
                        </div>
                        <div className={styles.formField}>
                            <span className={styles.formLabel}>{tr("\u5FEB\u7167\u95F4\u9694\uFF08\u5206\u949F\uFF09")}</span>
                            <InputNumber min={1} value={snapshotForm.interval} onChange={(value) => {
                if (typeof value === 'number')
                    updateSnapshotForm({ interval: value });
            }} disabled={savingSetting} className={styles.fullWidth}/>
                        </div>
                        <div className={styles.formField}>
                            <span className={styles.formLabel}>{tr("\u6700\u5927\u4FDD\u7559\u5FEB\u7167\u6570")}</span>
                            <InputNumber min={0} value={snapshotForm.maxSnapshots} onChange={(value) => {
                if (typeof value === 'number')
                    updateSnapshotForm({ maxSnapshots: value });
            }} disabled={savingSetting} className={styles.fullWidth}/>
                        </div>
                        <div className={styles.formField}>
                            <span className={styles.formLabel}>{tr("\u4EC5\u5B58\u6863\uFF08C \u5B58\u6863\u6A21\u5F0F\uFF09")}</span>
                            <Switch checked={snapshotForm.isCSave === 1} onChange={(checked) => updateSnapshotForm({ isCSave: checked ? 1 : 0 })} disabled={savingSetting}/>
                        </div>
                    </div>
                    <div className={styles.filterActions}>
                        <Button type="primary" loading={savingSetting} onClick={() => void handleSaveSetting()}>{tr("\u4FDD\u5B58\u8BBE\u7F6E")}</Button>
                        <Button disabled={savingSetting} onClick={() => setSnapshotDraft(null)}>{tr("\u91CD\u7F6E\u4E3A\u5DF2\u4FDD\u5B58\u503C")}</Button>
                    </div>
                </Card>)}

            <Card size="small" title={tr("\u5DF2\u6709\u5FEB\u7167\u5907\u4EFD")} extra={(<Button icon={<ReloadOutlined />} size="small" loading={snapshotsQuery.isFetching && !snapshotsQuery.isLoading} onClick={() => void snapshotsQuery.refetch()}>{tr("\u5237\u65B0")}</Button>)}>
                {snapshotsQuery.isLoading ? (<StateView status="loading" compact rows={3}/>) : snapshotsQuery.isError ? (<StateView status="error" compact title={tr("\u83B7\u53D6\u5FEB\u7167\u5907\u4EFD\u5931\u8D25")} description={errorText(snapshotsQuery.error, tr("\u83B7\u53D6\u5FEB\u7167\u5907\u4EFD\u5931\u8D25"))} requestId={errorRequestId(snapshotsQuery.error)} onRetry={() => void snapshotsQuery.refetch()}/>) : (<DataTable<BackupItem> rowKey={(backup) => backup.fileName} columns={snapshotColumns} dataSource={snapshotsQuery.data?.items ?? []} pagination={{
                current: snapshotsQuery.data?.page ?? snapshotPage,
                pageSize: snapshotsQuery.data?.pageSize ?? snapshotPageSize,
                total: snapshotsQuery.data?.total ?? 0,
                onChange: (nextPage, nextSize) => {
                    setSnapshotPage(nextPage);
                    setSnapshotPageSize(nextSize);
                },
            }} emptyTitle={tr("\u6682\u65E0\u5FEB\u7167\u5907\u4EFD")} renderMobileCard={(backup) => (<div className={styles.mobileCard}>
                                <Typography.Text strong className={styles.mono}>
                                    {backup.fileName}
                                </Typography.Text>
                                <Typography.Text type="secondary" className={styles.small}>
                                    {formatFileSize(backup.fileSize)} · {formatBackupTime(backup.createTime || backup.time)}
                                </Typography.Text>
                                <div className={styles.mobileActions}>
                                    <Button size="small" onClick={() => handleDownload(backup.fileName)}>{tr("\u4E0B\u8F7D")}</Button>
                                    <Button size="small" onClick={() => openRestore(backup)}>{tr("\u6062\u590D")}</Button>
                                </div>
                            </div>)}/>)}
            </Card>
        </div>);
    const tabItems = [
        { key: 'list', label: tr("\u5907\u4EFD\u5217\u8868"), children: listTab },
        { key: 'health', label: tr("\u5B58\u6863\u5065\u5EB7"), children: healthTab },
        { key: 'snapshot', label: tr("\u5FEB\u7167\u8BBE\u7F6E"), children: snapshotTab },
    ];
    const confirmBackup = confirmTarget?.backup;
    const confirmIsRestore = confirmTarget?.kind === 'restore';
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5907\u4EFD\u4E0E\u5B58\u6863\u5065\u5EB7")} description={tr("\u7BA1\u7406\u96C6\u7FA4\u5907\u4EFD\u3001\u4E0A\u4F20\u4E0E\u6062\u590D\u5B58\u6863\uFF0C\u68C0\u67E5\u5B58\u6863\u5065\u5EB7\u72B6\u51B5\u5E76\u914D\u7F6E\u81EA\u52A8\u5FEB\u7167")}/>

            <Tabs activeKey={activeTab} onChange={(key) => setTab(key as BackupsTab)} items={tabItems}/>

            <Modal open={createOpen} title={tr("\u65B0\u5EFA\u5907\u4EFD")} okText={tr("\u521B\u5EFA")} cancelText={tr("\u53D6\u6D88")} confirmLoading={creating} onOk={() => void handleCreate()} onCancel={() => {
            if (!creating)
                setCreateOpen(false);
        }}>
                <Space orientation="vertical" size={10} className={styles.fullWidth}>
                    <Typography.Text type="secondary">{tr("\u7559\u7A7A\u5C06\u7531\u670D\u52A1\u7AEF\u81EA\u52A8\u751F\u6210\u5907\u4EFD\u540D\u79F0\u3002")}</Typography.Text>
                    <Input value={createName} onChange={(event) => setCreateName(event.target.value)} placeholder={tr("\u53EF\u9009\uFF1A\u81EA\u5B9A\u4E49\u5907\u4EFD\u540D\u79F0")} disabled={creating} onPressEnter={() => void handleCreate()}/>
                </Space>
            </Modal>

            <Modal open={renameTarget !== null} title={tr("\u91CD\u547D\u540D\u5907\u4EFD")} okText={tr("\u4FDD\u5B58")} cancelText={tr("\u53D6\u6D88")} confirmLoading={renaming} onOk={() => void handleRename()} onCancel={() => {
            if (!renaming) {
                setRenameTarget(null);
                setRenameValue('');
            }
        }}>
                <Space orientation="vertical" size={10} className={styles.fullWidth}>
                    <Typography.Text type="secondary" className={styles.mono}>{tr("\u539F\u6587\u4EF6\u540D\uFF1A")}{renameTarget?.fileName}
                    </Typography.Text>
                    <Input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} placeholder={tr("\u65B0\u7684\u5907\u4EFD\u540D\u79F0\uFF08\u81EA\u52A8\u8865\u5168 .zip\uFF09")} disabled={renaming} onPressEnter={() => void handleRename()}/>
                </Space>
            </Modal>

            <ConfirmAction open={confirmTarget !== null} risk="high" title={confirmIsRestore ? tr("\u6062\u590D\u5907\u4EFD") : tr("\u5220\u9664\u5907\u4EFD")} description={confirmBackup ? (<Space orientation="vertical" size={6}>
                            <span>
                                {confirmIsRestore
                ? trTpl("\u5C06\u4F7F\u7528\u5907\u4EFD {0} \u8986\u76D6\u5F53\u524D\u96C6\u7FA4\u5B58\u6863\u3002", confirmBackup.fileName) : trTpl("\u5C06\u6C38\u4E45\u5220\u9664\u5907\u4EFD {0}\uFF0C\u6B64\u64CD\u4F5C\u4E0D\u53EF\u64A4\u9500\u3002", confirmBackup.fileName)}
                            </span>
                            {restoreError ? <Alert type="error" showIcon title={restoreError}/> : null}
                        </Space>) : null} impact={confirmIsRestore
            ? tr("\u6062\u590D\u524D\u8BF7\u5148\u505C\u6B62\u6E38\u620F\u670D\u52A1\u5668\uFF1B\u82E5\u4E16\u754C\u6B63\u5728\u8FD0\u884C\uFF0C\u670D\u52A1\u7AEF\u4F1A\u8FD4\u56DE ERR_GAME_RUNNING \u5E76\u62D2\u7EDD\u6062\u590D\u3002") : tr("\u5220\u9664\u540E\u65E0\u6CD5\u4ECE\u9762\u677F\u6062\u590D\u8BE5\u5907\u4EFD\u6587\u4EF6\u3002")} confirmText={confirmBackup?.fileName ?? ''} okText={confirmIsRestore ? tr("\u786E\u8BA4\u6062\u590D") : tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => {
            setConfirmTarget(null);
            setRestoreError(null);
        }} onConfirm={handleConfirm} onSuccess={() => {
            setConfirmTarget(null);
            setRestoreError(null);
        }}/>
        </div>);
}
