import { tr } from "../../shared/i18n/tr.ts";
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Descriptions, Space, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { describeSystemError, formatDateTime, formatUptime, } from '../../entities/system/helpers';
import { fetchDiagnostics, fetchSystemVersion, systemKeys } from '../../entities/system/api';
import styles from './system.module.css';
const GITHUB_URL = 'https://github.com/hujinbo23/dst-admin-go';
const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`;
export default function AboutPage() {
    const versionQuery = useQuery({
        queryKey: systemKeys.version,
        queryFn: fetchSystemVersion,
        staleTime: 60000,
        retry: false,
    });
    const diagnosticsQuery = useQuery({
        queryKey: systemKeys.diagnostics,
        queryFn: fetchDiagnostics,
        staleTime: 0,
        retry: false,
    });
    const version = versionQuery.data?.version ?? '';
    const diagnostics = diagnosticsQuery.data;
    const versionError = describeSystemError(versionQuery.error, tr("\u83B7\u53D6\u7248\u672C\u4FE1\u606F\u5931\u8D25"));
    const diagnosticsError = describeSystemError(diagnosticsQuery.error, tr("\u83B7\u53D6\u8BCA\u65AD\u6458\u8981\u5931\u8D25"));
    const jobTotal = diagnostics
        ? Object.values(diagnostics.jobs).reduce((sum, count) => sum + count, 0)
        : 0;
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5173\u4E8E\u9762\u677F")} description={tr("DST Admin Go \u662F\u9762\u5411 Don't Starve Together \u4E13\u7528\u670D\u52A1\u5668\u7684\u53EF\u89C6\u5316\u7BA1\u7406\u9762\u677F\u3002")}/>

            {versionQuery.isLoading && !versionQuery.data ? (<StateView status="loading" rows={4}/>) : versionQuery.isError && !versionQuery.data ? (<StateView status="error" title={tr("\u83B7\u53D6\u7248\u672C\u4FE1\u606F\u5931\u8D25")} description={versionError.message} requestId={versionError.requestId} onRetry={() => void versionQuery.refetch()}/>) : (<div className={styles.statsGrid}>
                    <Card size="small" className={styles.statCard}>
                        <div className={styles.statLabel}>{tr("\u9762\u677F\u7248\u672C")}</div>
                        <div className={styles.statValue}>{version || '—'}</div>
                    </Card>
                    <Card size="small" className={styles.statCard}>
                        <div className={styles.statLabel}>{tr("Go \u8FD0\u884C\u65F6")}</div>
                        <div className={styles.statValueSmall}>{diagnostics?.goVersion || '—'}</div>
                    </Card>
                    <Card size="small" className={styles.statCard}>
                        <div className={styles.statLabel}>{tr("\u8FD0\u884C\u65F6\u957F")}</div>
                        <div className={styles.statValueSmall}>
                            {typeof diagnostics?.uptimeSeconds === 'number'
                ? formatUptime(diagnostics.uptimeSeconds)
                : '—'}
                        </div>
                    </Card>
                    <Card size="small" className={styles.statCard}>
                        <div className={styles.statLabel}>{tr("\u5C31\u7EEA\u72B6\u6001")}</div>
                        <div className={styles.statValueSmall}>
                            {diagnostics ? (<StatusPill status={diagnostics.ready ? 'success' : 'warning'}>
                                    {diagnostics.ready ? tr("\u5DF2\u5C31\u7EEA") : tr("\u672A\u5C31\u7EEA")}
                                </StatusPill>) : '—'}
                        </div>
                    </Card>
                </div>)}

            <Card title={tr("\u7CFB\u7EDF\u72B6\u6001\u6458\u8981")} size="small">
                {diagnosticsQuery.isLoading && !diagnostics ? (<StateView status="loading" rows={3} compact/>) : diagnosticsQuery.isError && !diagnostics ? (<StateView status="error" title={tr("\u83B7\u53D6\u8BCA\u65AD\u6458\u8981\u5931\u8D25")} description={diagnosticsError.message} requestId={diagnosticsError.requestId} onRetry={() => void diagnosticsQuery.refetch()} compact/>) : diagnostics ? (<div className={styles.stack}>
                        <Descriptions size="small" column={{ xs: 1, sm: 1, md: 2, lg: 2 }} items={[
                { key: 'config', label: tr("\u914D\u7F6E\u6821\u9A8C"), children: diagnostics.configValid ? <Tag color="success">{tr("\u6709\u6548")}</Tag> : <Tag color="error">{tr("\u65E0\u6548")}</Tag> },
                { key: 'ready', label: tr("\u5C31\u7EEA\u72B6\u6001"), children: diagnostics.ready ? tr("\u5DF2\u5C31\u7EEA") : (diagnostics.readyReason || tr("\u672A\u5C31\u7EEA")) },
                { key: 'goroutines', label: tr("\u534F\u7A0B\u6570"), children: diagnostics.goroutines },
                { key: 'leases', label: tr("\u6D3B\u52A8\u79DF\u7EA6"), children: diagnostics.activeLeases },
                { key: 'jobs', label: tr("\u4EFB\u52A1\u603B\u6570"), children: jobTotal },
                { key: 'checkedAt', label: tr("\u8BCA\u65AD\u65F6\u95F4"), children: formatDateTime(diagnostics.checkedAt) },
                { key: 'dataDir', label: tr("\u6570\u636E\u76EE\u5F55"), children: <span className={styles.mono}>{diagnostics.dataDir || '—'}</span> },
                { key: 'port', label: tr("\u76D1\u542C\u7AEF\u53E3"), children: diagnostics.port || '—' },
            ]}/>
                        <div>
                            <Button size="small" onClick={() => void diagnosticsQuery.refetch()} loading={diagnosticsQuery.isFetching}>{tr("\u5237\u65B0\u8BCA\u65AD\u6458\u8981")}</Button>
                        </div>
                    </div>) : null}
            </Card>

            <Card title={tr("\u9879\u76EE\u4E0E\u5E2E\u52A9")} size="small">
                <Space orientation="vertical" size={12} className={styles.fullWidth}>
                    <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>{tr("\u9762\u677F\u57FA\u4E8E Go \u4E0E React \u6784\u5EFA\uFF0C\u9075\u5FAA\u5F00\u6E90\u8BB8\u53EF\u534F\u8BAE\u53D1\u5E03\u3002\u9047\u5230\u95EE\u9898\u65F6\u8BF7\u5148\u67E5\u9605\u5E2E\u52A9\u4E2D\u5FC3\u4E0E\u8BCA\u65AD\u4FE1\u606F\u3002")}</Typography.Paragraph>
                    <Space wrap size={8}>
                        <Link to="/system/help">
                            <Button type="primary">{tr("\u5E2E\u52A9\u4E2D\u5FC3")}</Button>
                        </Link>
                        <Link to="/system/diagnostics">
                            <Button>{tr("\u7CFB\u7EDF\u8BCA\u65AD")}</Button>
                        </Link>
                        <Link to="/system/jobs">
                            <Button>{tr("\u4EFB\u52A1\u5386\u53F2")}</Button>
                        </Link>
                        <Button href={GITHUB_URL} target="_blank" rel="noreferrer">{tr("GitHub \u4ED3\u5E93")}</Button>
                        <Button href={LICENSE_URL} target="_blank" rel="noreferrer">{tr("\u5F00\u6E90\u8BB8\u53EF")}</Button>
                    </Space>
                    {versionQuery.isError && versionQuery.data ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u7248\u672C\u4FE1\u606F\u5931\u8D25")} description={versionError.message}/>) : null}
                    <Typography.Text type="secondary" className={styles.mono}>
                        {GITHUB_URL}
                    </Typography.Text>
                </Space>
            </Card>
        </div>);
}
