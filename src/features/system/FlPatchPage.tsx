import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Space, Switch, Tag, Typography, Upload, type TableColumnsType, type UploadFile, } from 'antd';
import { ReloadOutlined, SaveOutlined, UndoOutlined, UploadOutlined, } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import CodeEditor from '../../shared/ui/CodeEditor';
import { message } from '../../lib/feedback';
import { describeSystemError, formatBytes } from '../../entities/system/helpers';
import type { FLPatchField } from '../../entities/automation/helpers';
import { automationKeys, fetchFLPatchStatus, installFLPatch, saveFLPatchConfig, setFLPatchEnabled, } from '../../entities/automation/api';
import styles from './system.module.css';
const MAX_PATCH_SIZE = 64 * 1024 * 1024;
interface PatchDraft {
    config: string;
    cpuConfig: string;
}
export default function FlPatchPage() {
    const queryClient = useQueryClient();
    const [draft, setDraft] = useState<PatchDraft | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [toggling, setToggling] = useState(false);
    const [installFile, setInstallFile] = useState<File | null>(null);
    const [fileList, setFileList] = useState<UploadFile[]>([]);
    const [installOpen, setInstallOpen] = useState(false);
    const statusQuery = useQuery({
        queryKey: automationKeys.flPatch,
        queryFn: fetchFLPatchStatus,
        staleTime: 0,
        retry: false,
    });
    const status = statusQuery.data;
    const statusError = describeSystemError(statusQuery.error, tr("\u52A0\u8F7D FL \u8865\u4E01\u72B6\u6001\u5931\u8D25"));
    const config = draft?.config ?? status?.config ?? '';
    const cpuConfig = draft?.cpuConfig ?? status?.cpuConfig ?? '';
    const dirty = Boolean(status && draft && (draft.config !== status.config || draft.cpuConfig !== status.cpuConfig));
    const busy = saving || toggling;
    const updateConfig = (value: string) => {
        setDraft({ config: value, cpuConfig });
    };
    const updateCpuConfig = (value: string) => {
        setDraft({ config, cpuConfig: value });
    };
    const refresh = () => {
        if (dirty) {
            message.warning(tr("\u5F53\u524D\u6709\u672A\u4FDD\u5B58\u7684\u914D\u7F6E\u4FEE\u6539\uFF0C\u8BF7\u5148\u4FDD\u5B58\u6216\u6062\u590D\u540E\u518D\u5237\u65B0"));
            return;
        }
        setActionError(null);
        setDraft(null);
        void statusQuery.refetch();
    };
    const saveConfig = async () => {
        if (!status)
            return;
        setActionError(null);
        setSaving(true);
        try {
            await saveFLPatchConfig(config, cpuConfig);
            message.success(tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58\uFF0C\u91CD\u542F\u5BF9\u5E94\u4E16\u754C\u540E\u751F\u6548"));
            await statusQuery.refetch();
            setDraft(null);
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u4FDD\u5B58\u8865\u4E01\u914D\u7F6E\u5931\u8D25")).message;
            setActionError(text);
            message.error(text);
        }
        finally {
            setSaving(false);
        }
    };
    const restoreDefaults = () => {
        if (!status?.defaultConfig)
            return;
        setDraft({ config: status.defaultConfig, cpuConfig });
        message.info(tr("\u5DF2\u6062\u590D\u4E3B\u914D\u7F6E\u9ED8\u8BA4\u503C\uFF0C\u8BF7\u70B9\u51FB\u201C\u4FDD\u5B58\u914D\u7F6E\u201D\u540E\u5199\u5165\u670D\u52A1\u5668"));
    };
    const toggleEnabled = async (enabled: boolean) => {
        if (dirty) {
            message.warning(tr("\u8BF7\u5148\u4FDD\u5B58\u914D\u7F6E\uFF0C\u518D\u4FEE\u6539\u52A0\u8F7D\u8BBE\u7F6E"));
            return;
        }
        setActionError(null);
        setToggling(true);
        try {
            await setFLPatchEnabled(enabled);
            message.success(enabled ? tr("\u540E\u7EED\u542F\u52A8\u7684\u4E16\u754C\u5C06\u52A0\u8F7D\u8865\u4E01") : tr("\u540E\u7EED\u542F\u52A8\u7684\u4E16\u754C\u5C06\u5173\u95ED\u8865\u4E01"));
            await statusQuery.refetch();
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u4FEE\u6539\u8865\u4E01\u52A0\u8F7D\u8BBE\u7F6E\u5931\u8D25")).message;
            setActionError(text);
            message.error(text);
        }
        finally {
            setToggling(false);
        }
    };
    const confirmInstall = async () => {
        if (!installFile)
            throw new Error(tr("\u8BF7\u5148\u9009\u62E9 ZIP \u8865\u4E01\u5305"));
        const result = await installFLPatch(installFile);
        message.success(result.version ? trTpl("\u8865\u4E01\u5B89\u88C5\u6210\u529F\uFF0C\u7248\u672C {0}", result.version) : tr("\u8865\u4E01\u5B89\u88C5\u6210\u529F"));
        await queryClient.invalidateQueries({ queryKey: automationKeys.flPatch });
        setDraft(null);
    };
    const handleBeforeUpload = (file: File) => {
        if (!/\.zip$/i.test(file.name)) {
            message.error(tr("\u53EA\u5141\u8BB8\u4E0A\u4F20 ZIP \u8865\u4E01\u5305"));
            return Upload.LIST_IGNORE;
        }
        if (file.size > MAX_PATCH_SIZE) {
            message.error(tr("ZIP \u5305\u4E0D\u80FD\u8D85\u8FC7 64 MiB"));
            return Upload.LIST_IGNORE;
        }
        setActionError(null);
        setInstallFile(file);
        return false;
    };
    const schemaColumns: TableColumnsType<FLPatchField> = [
        {
            title: tr("\u914D\u7F6E\u9879"),
            key: 'key',
            render: (_value, field) => (<div className={styles.listMeta}>
                    <Typography.Text strong>{field.label}</Typography.Text>
                    <span className={styles.mono}>{field.key}</span>
                </div>),
        },
        {
            title: tr("\u9ED8\u8BA4\u503C"),
            dataIndex: 'default',
            key: 'default',
            render: (value: string) => <span className={styles.mono}>{value || tr("\uFF08\u7A7A\uFF09")}</span>,
        },
        {
            title: tr("\u53EF\u9009\u503C / \u8303\u56F4"),
            key: 'range',
            render: (_value, field) => {
                if (field.options.length > 0) {
                    return field.options.map((option) => (<Tag key={option.value}>{option.label}（{option.value}）</Tag>));
                }
                if (field.min !== undefined || field.max !== undefined) {
                    return `${field.min ?? tr("\u4E0D\u9650")} ~ ${field.max ?? tr("\u4E0D\u9650")}`;
                }
                return field.type || '—';
            },
        },
        {
            title: tr("\u8BF4\u660E"),
            dataIndex: 'description',
            key: 'description',
            render: (value: string) => value || '—',
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("FL \u6027\u80FD\u8865\u4E01")} description={tr("\u67E5\u770B\u5E76\u914D\u7F6E Faster_DST\uFF08FL\uFF09\u6027\u80FD\u8865\u4E01\uFF0C\u5B89\u88C5\u8865\u4E01\u5305\u5E76\u63A7\u5236\u4E16\u754C\u542F\u52A8\u65F6\u662F\u5426\u52A0\u8F7D\u8865\u4E01\u3002")} actions={<Button icon={<ReloadOutlined />} loading={statusQuery.isFetching} onClick={refresh}>{tr("\u5237\u65B0")}</Button>}/>

            {actionError ? (<Alert type="error" showIcon closable title={tr("\u64CD\u4F5C\u5931\u8D25")} description={actionError} onClose={() => setActionError(null)}/>) : null}

            {statusQuery.isLoading && !status ? (<StateView status="loading" rows={8}/>) : statusQuery.isError && !status ? (<StateView status="error" title={tr("\u52A0\u8F7D FL \u8865\u4E01\u72B6\u6001\u5931\u8D25")} description={statusError.message} requestId={statusError.requestId} onRetry={() => void statusQuery.refetch()}/>) : status ? (<>
                    {statusQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u8865\u4E01\u72B6\u6001\u5931\u8D25")} description={statusError.message}/>) : null}

                    {!status.supported ? (<Alert type="warning" showIcon title={tr("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301 FL \u8865\u4E01")} description={status.reason || tr("FL \u8865\u4E01\u4EC5\u652F\u6301 Linux x86-64 \u73AF\u5883\uFF0C\u4E14\u9700\u8981\u6B63\u786E\u914D\u7F6E\u6E38\u620F\u76EE\u5F55\u3002")}/>) : null}

                    {status.configError ? (<Alert type="error" showIcon title={tr("\u8865\u4E01\u914D\u7F6E\u5B58\u5728\u9519\u8BEF")} description={status.configError}/>) : null}
                    {status.processError ? (<Alert type="warning" showIcon title={tr("\u8865\u4E01\u8FDB\u7A0B\u68C0\u6D4B\u5931\u8D25")} description={status.processError}/>) : null}

                    <div className={styles.statsGrid}>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u73AF\u5883\u652F\u6301")}</div>
                            <div className={styles.statValueSmall}>
                                <StatusPill status={status.supported ? 'success' : 'error'}>
                                    {status.supported ? tr("\u652F\u6301") : tr("\u4E0D\u652F\u6301")}
                                </StatusPill>
                            </div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u5B89\u88C5\u72B6\u6001")}</div>
                            <div className={styles.statValueSmall}>
                                <StatusPill status={status.installed ? 'success' : 'stopped'}>
                                    {status.installed ? tr("\u5DF2\u5B89\u88C5") : tr("\u672A\u5B89\u88C5")}
                                </StatusPill>
                            </div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u8865\u4E01\u7248\u672C")}</div>
                            <div className={styles.statValue}>{status.version || '—'}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u9ED8\u8BA4\u7248\u672C")}</div>
                            <div className={styles.statValueSmall}>{status.defaultVersion || '—'}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u542F\u52A8\u52A0\u8F7D")}</div>
                            <div className={styles.statValueSmall}>
                                <StatusPill status={status.enabled ? 'running' : 'stopped'}>
                                    {status.enabled ? tr("\u5DF2\u542F\u7528") : tr("\u672A\u542F\u7528")}
                                </StatusPill>
                            </div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u670D\u52A1\u5668\u67B6\u6784")}</div>
                            <div className={styles.statValue}>{status.arch ? `${status.arch} \u4F4D` : '—'}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u6258\u7BA1\u6A21\u5F0F")}</div>
                            <div className={styles.statValueSmall}>{status.managed ? tr("\u662F") : tr("\u5426")}</div>
                        </Card>
                        <Card size="small" className={styles.statCard}>
                            <div className={styles.statLabel}>{tr("\u914D\u7F6E\u6587\u4EF6\u5B58\u5728")}</div>
                            <div className={styles.statValueSmall}>{status.configExists ? tr("\u662F") : tr("\u5426")}</div>
                        </Card>
                    </div>

                    <Card title={tr("\u52A0\u8F7D\u4E0E\u5B89\u88C5")} size="small">
                        <div className={styles.stack}>
                            <div className={styles.listItem}>
                                <div className={styles.listMeta}>
                                    <Typography.Text strong>{tr("\u540E\u7EED\u542F\u52A8\u4E16\u754C\u65F6\u52A0\u8F7D FL \u8865\u4E01")}</Typography.Text>
                                    <Typography.Text type="secondary">{tr("\u5F00\u542F\u540E\u65B0\u542F\u52A8\u6216\u91CD\u542F\u7684\u4E16\u754C\u4F1A\u4F7F\u7528\u8865\u4E01\u6A21\u5F0F\uFF0C\u6B63\u5728\u8FD0\u884C\u7684\u4E16\u754C\u9700\u8981\u91CD\u542F\u624D\u4F1A\u751F\u6548\u3002")}</Typography.Text>
                                </div>
                                <Switch checked={status.enabled} loading={toggling} disabled={!status.supported || saving || toggling} onChange={(checked) => void toggleEnabled(checked)} checkedChildren={tr("\u5DF2\u542F\u7528")} unCheckedChildren={tr("\u672A\u542F\u7528")}/>
                            </div>

                            <div className={styles.listItem}>
                                <div className={styles.listMeta}>
                                    <Typography.Text strong>{tr("\u5B89\u88C5 / \u66F4\u65B0\u8865\u4E01\u5305")}</Typography.Text>
                                    <Typography.Text type="secondary">{tr("\u4EC5\u652F\u6301\u5355\u4E2A ZIP \u6587\u4EF6\uFF0C\u5927\u5C0F\u4E0D\u8D85\u8FC7 64 MiB\u3002\u5B89\u88C5\u4F1A\u6821\u9A8C\u5E76\u66FF\u6362\u8865\u4E01\u5E93\u6587\u4EF6\uFF0C\u73B0\u6709\u914D\u7F6E\u4F1A\u4FDD\u7559\u3002")}</Typography.Text>
                                </div>
                                <Space wrap size={8}>
                                    <Upload accept=".zip" maxCount={1} fileList={fileList} beforeUpload={handleBeforeUpload} onChange={({ fileList: nextList }) => setFileList(nextList)} onRemove={() => {
                setInstallFile(null);
            }} disabled={!status.supported || saving}>
                                        <Button icon={<UploadOutlined />} disabled={!status.supported || saving}>{tr("\u9009\u62E9 ZIP \u8865\u4E01\u5305")}</Button>
                                    </Upload>
                                    <Button type="primary" danger disabled={!installFile || !status.supported || busy} onClick={() => setInstallOpen(true)}>
                                        {status.installed ? tr("\u66F4\u65B0\u8865\u4E01") : tr("\u5B89\u88C5\u8865\u4E01")}
                                    </Button>
                                </Space>
                            </div>
                            {installFile ? (<Typography.Text type="secondary">{tr("\u5DF2\u9009\u62E9\uFF1A")}{installFile.name}（{formatBytes(installFile.size)}）
                                </Typography.Text>) : null}
                        </div>
                    </Card>

                    <Card title={<Space size={8} wrap>
                                <span>{tr("\u8865\u4E01\u914D\u7F6E")}</span>
                                {dirty ? <Tag color="orange">{tr("\u6709\u672A\u4FDD\u5B58\u7684\u4FEE\u6539")}</Tag> : null}
                            </Space>} size="small" extra={<Space wrap size={8}>
                                <Button size="small" icon={<UndoOutlined />} disabled={!status.defaultConfig || !status.supported || busy} onClick={restoreDefaults}>{tr("\u6062\u590D\u9ED8\u8BA4")}</Button>
                                <Button size="small" type="primary" icon={<SaveOutlined />} loading={saving} disabled={!dirty || !status.supported || busy} onClick={() => void saveConfig()}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
                            </Space>}>
                        <div className={styles.stack}>
                            <div>
                                <Typography.Text strong>{tr("\u4E3B\u914D\u7F6E")}</Typography.Text>
                                <div className={styles.formHint}>{tr("\u914D\u7F6E\u91C7\u7528 key = value \u6587\u672C\u683C\u5F0F\uFF0C\u4FDD\u5B58\u540E\u91CD\u542F\u5BF9\u5E94\u4E16\u754C\u751F\u6548\uFF1B\u672A\u4FEE\u6539\u7684\u6CE8\u91CA\u4E0E\u81EA\u5B9A\u4E49\u9879\u4F1A\u539F\u6837\u4FDD\u7559\u3002")}</div>
                            </div>
                            <CodeEditor value={config} language="ini" height={320} readOnly={!status.supported || busy} onChange={updateConfig} ariaLabel={tr("FL \u8865\u4E01\u4E3B\u914D\u7F6E")}/>
                            <div>
                                <Typography.Text strong>{tr("CPU / NUMA \u914D\u7F6E\uFF08\u53EF\u9009\uFF09")}</Typography.Text>
                                <div className={styles.formHint}>{tr("\u5F00\u542F CPU \u7ED1\u5B9A\u529F\u80FD\u65F6\u5FC5\u987B\u586B\u5199\uFF0C\u5426\u5219\u53EF\u7559\u7A7A\u3002\u6587\u4EF6\u56FA\u5B9A\u4E3A\u8865\u4E01\u76EE\u5F55\u4E0B\u7684 CPU \u914D\u7F6E\u6587\u4EF6\u3002")}</div>
                            </div>
                            <CodeEditor value={cpuConfig} language="ini" height={160} readOnly={!status.supported || busy} onChange={updateCpuConfig} ariaLabel={tr("FL \u8865\u4E01 CPU \u914D\u7F6E")}/>
                        </div>
                    </Card>

                    <Card title={tr("\u8FD0\u884C\u73AF\u5883\u4E0E\u8FDB\u7A0B")} size="small">
                        <div className={styles.stack}>
                            <div className={styles.metaRow}>
                                <span>{tr("\u8865\u4E01\u76EE\u5F55\uFF1A")}<Typography.Text className={styles.mono}>{status.directory || '—'}</Typography.Text></span>
                                <span>{tr("\u5143\u6570\u636E\u6765\u6E90\uFF1A")}{status.metadataSource || '—'}</span>
                            </div>
                            {Object.keys(status.aliases).length > 0 ? (<Space wrap size={6}>
                                    <Typography.Text type="secondary">{tr("\u914D\u7F6E\u522B\u540D\uFF1A")}</Typography.Text>
                                    {Object.entries(status.aliases).map(([alias, key]) => (<Tag key={alias} className={styles.mono}>{alias} → {key}</Tag>))}
                                </Space>) : null}
                            {status.processes.length > 0 ? (<Space wrap size={6}>
                                    <Typography.Text type="secondary">{tr("\u5DF2\u52A0\u8F7D\u8865\u4E01\u7684\u8FDB\u7A0B\uFF1A")}</Typography.Text>
                                    {status.processes.map((process) => (<Tag key={`${process.pid}-${process.shard}`} color={process.loaded ? 'success' : undefined}>
                                            {process.shard || tr("\u672A\u77E5\u5206\u7247")} · PID {process.pid} · {process.loaded ? tr("\u5DF2\u52A0\u8F7D") : tr("\u672A\u52A0\u8F7D")}
                                        </Tag>))}
                                </Space>) : (<Typography.Text type="secondary">{tr("\u5F53\u524D\u6CA1\u6709\u68C0\u6D4B\u5230\u5DF2\u52A0\u8F7D\u8865\u4E01\u7684\u8FDB\u7A0B")}</Typography.Text>)}
                        </div>
                    </Card>

                    {status.schema.length > 0 ? (<Collapse items={[
                    {
                        key: 'schema',
                        label: trTpl("\u914D\u7F6E\u9879\u8BF4\u660E\uFF08{0} \u9879\uFF09", status.schema.length),
                        children: (<DataTable<FLPatchField> rowKey={(field) => field.key} columns={schemaColumns} dataSource={status.schema} pagination={false} scroll={{ x: 760 }}/>),
                    },
                ]}/>) : null}

                    <ConfirmAction open={installOpen} risk="high" title={status.installed ? tr("\u66F4\u65B0 FL \u8865\u4E01") : tr("\u5B89\u88C5 FL \u8865\u4E01")} description={installFile
                ? trTpl("\u5373\u5C06\u4E0A\u4F20\u5E76\u5B89\u88C5\u8865\u4E01\u5305 {0}\uFF08{1}\uFF09\u3002", installFile.name, formatBytes(installFile.size)) : tr("\u5373\u5C06\u5B89\u88C5\u8865\u4E01\u5305\u3002")} impact={tr("\u5B89\u88C5\u4F1A\u6821\u9A8C\u5E76\u66FF\u6362\u8865\u4E01\u5E93\u6587\u4EF6\uFF1B\u6B63\u5728\u8FD0\u884C\u7684\u4E16\u754C\u9700\u8981\u91CD\u542F\u540E\u624D\u4F1A\u52A0\u8F7D\u65B0\u8865\u4E01\uFF0C\u8BF7\u786E\u8BA4\u8865\u4E01\u5305\u6765\u6E90\u53EF\u4FE1\u3002")} confirmText={tr("\u5B89\u88C5\u8865\u4E01")} okText={tr("\u786E\u8BA4\u5B89\u88C5")} onCancel={() => setInstallOpen(false)} onConfirm={confirmInstall} onSuccess={() => {
                setInstallOpen(false);
                setInstallFile(null);
                setFileList([]);
            }}/>
                </>) : null}
        </div>);
}
