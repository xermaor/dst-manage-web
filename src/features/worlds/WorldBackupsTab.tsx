import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { formatBytes } from '../../entities/world/helpers';
import type { SaveSummary } from '../../entities/world/schemas';
import { backupKeys, createBackup, fetchBackups } from '../../entities/backup/queries';
import { formatBackupTime, formatFileSize } from '../../entities/backup/helpers';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';
interface WorldBackupsTabProps {
    uuid: string;
    active: boolean;
    saveSummary?: SaveSummary;
    loading: boolean;
    error: unknown;
    onRetry: () => void;
}
export default function WorldBackupsTab({ uuid, active, saveSummary, loading, error, onRetry, }: WorldBackupsTabProps) {
    const queryClient = useQueryClient();
    const [creating, setCreating] = useState(false);
    const backupsQuery = useQuery({
        queryKey: backupKeys.list({ page: 1, pageSize: 5 }),
        queryFn: ({ signal }) => fetchBackups({ page: 1, pageSize: 5 }, signal),
        enabled: active,
        staleTime: 0,
        retry: false,
    });
    const backups = backupsQuery.data?.items ?? [];
    const handleCreateBackup = async () => {
        setCreating(true);
        try {
            const result = await createBackup();
            message.success(trTpl("\u5DF2\u521B\u5EFA\u5907\u4EFD {0}", result.backupName || '').trim());
            void queryClient.invalidateQueries({ queryKey: backupKeys.all });
            await backupsQuery.refetch();
        }
        catch (caught) {
            message.error(errorText(caught, tr("\u521B\u5EFA\u5907\u4EFD\u5931\u8D25")));
        }
        finally {
            setCreating(false);
        }
    };
    return (<div className={styles.tabContent}>
            <Alert type="info" showIcon title={tr("\u96C6\u7FA4\u7EA7\u5907\u4EFD\u8986\u76D6\u5F53\u524D\u623F\u95F4\u7684\u5B58\u6863")} description={<Space orientation="vertical" size={4}>
                        <span>{tr("\u5907\u4EFD\u4F1A\u6253\u5305\u5F53\u524D\u623F\u95F4\u7684\u5B58\u6863\uFF08\u5305\u542B\u672C\u4E16\u754C\uFF09\uFF1B\u6062\u590D\u4F1A\u8FD8\u539F\u6574\u4E2A\u623F\u95F4\u5B58\u6863\uFF0C\u8BF7\u5728\u5907\u4EFD\u4E2D\u5FC3\u6267\u884C\u3002")}</span>
                        <Link to="/backups">{tr("\u524D\u5F80\u5907\u4EFD\u4E2D\u5FC3")}</Link>
                    </Space>}/>
            <Card className={styles.sectionCard} size="small" title={trTpl("\u5B58\u6863\u6982\u51B5 \u00B7 {0}", uuid)}>
                {loading && !saveSummary ? (<StateView status="loading" compact rows={2}/>) : error && !saveSummary ? (<StateView status="error" compact title={tr("\u83B7\u53D6\u5B58\u6863\u6982\u89C8\u5931\u8D25")} description={errorText(error, tr("\u83B7\u53D6\u5B58\u6863\u6982\u89C8\u5931\u8D25"))} requestId={errorRequestId(error)} onRetry={onRetry}/>) : saveSummary ? (<div className={styles.summaryGrid}>
                        <div className={styles.summaryCard}>
                            <div className={styles.summaryLabel}>{tr("\u5B58\u6863\u76EE\u5F55")}</div>
                            <div className={styles.summaryValue}>
                                {saveSummary.dirExists ? (<Tag color="success">{tr("\u5DF2\u5B58\u5728")}</Tag>) : (<Tag>{tr("\u672A\u521B\u5EFA")}</Tag>)}
                            </div>
                        </div>
                        <div className={styles.summaryCard}>
                            <div className={styles.summaryLabel}>{tr("\u5B58\u6863\u6587\u4EF6\u6570")}</div>
                            <div className={styles.summaryValue}>{saveSummary.saveFiles}</div>
                        </div>
                        <div className={styles.summaryCard}>
                            <div className={styles.summaryLabel}>{tr("\u5907\u4EFD\u6570\u91CF")}</div>
                            <div className={styles.summaryValue}>{saveSummary.backups}</div>
                        </div>
                        <div className={styles.summaryCard}>
                            <div className={styles.summaryLabel}>{tr("\u5360\u7528\u7A7A\u95F4")}</div>
                            <div className={styles.summaryValue}>{formatBytes(saveSummary.sizeBytes)}</div>
                        </div>
                    </div>) : (<Typography.Text type="secondary">{tr("\u6682\u65E0\u5B58\u6863\u4FE1\u606F")}</Typography.Text>)}
            </Card>

            <Card className={styles.sectionCard} size="small" title={tr("\u6700\u8FD1\u5907\u4EFD")} extra={<Space wrap>
                        <Button size="small" onClick={() => void backupsQuery.refetch()} loading={backupsQuery.isFetching && !backupsQuery.isLoading}>{tr("\u5237\u65B0")}</Button>
                        <Button size="small" type="primary" loading={creating} onClick={() => void handleCreateBackup()}>{tr("\u521B\u5EFA\u5907\u4EFD")}</Button>
                        <Link to="/backups">{tr("\u5907\u4EFD\u4E2D\u5FC3")}</Link>
                    </Space>}>
                {backupsQuery.isLoading && !backupsQuery.data ? (<StateView status="loading" compact rows={3}/>) : backupsQuery.isError && !backupsQuery.data ? (<StateView status="error" compact title={tr("\u52A0\u8F7D\u5907\u4EFD\u5931\u8D25")} description={errorText(backupsQuery.error, tr("\u52A0\u8F7D\u5907\u4EFD\u5931\u8D25"))} requestId={errorRequestId(backupsQuery.error)} onRetry={() => void backupsQuery.refetch()}/>) : backups.length === 0 ? (<StateView status="empty" compact title={tr("\u6682\u65E0\u5907\u4EFD")} description={tr("\u53EF\u4EE5\u5728\u8FD9\u91CC\u521B\u5EFA\u5907\u4EFD\uFF0C\u6216\u524D\u5F80\u5907\u4EFD\u4E2D\u5FC3\u4E0A\u4F20\u4E0E\u6062\u590D\u5907\u4EFD\u3002")}/>) : (<Space orientation="vertical" size={8} style={{ width: '100%' }}>
                        {backups.map((item) => (<div key={item.fileName} className={styles.backupRow}>
                                <div className={styles.backupMain}>
                                    <Typography.Text strong ellipsis={{ tooltip: item.fileName }}>{item.fileName}</Typography.Text>
                                    <Typography.Text type="secondary">
                                        {formatBackupTime(item.time)} · {formatFileSize(item.fileSize)}
                                    </Typography.Text>
                                </div>
                                <Link to="/backups">{tr("\u8FDB\u5165\u5907\u4EFD\u4E2D\u5FC3")}</Link>
                            </div>))}
                    </Space>)}
            </Card>
        </div>);
}
