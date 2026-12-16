import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import { formatBytes } from '../../entities/world/helpers';
import type { SaveSummary } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';
interface WorldBackupsTabProps {
    uuid: string;
    saveSummary?: SaveSummary;
    loading: boolean;
    error: unknown;
    onRetry: () => void;
}
export default function WorldBackupsTab({ uuid, saveSummary, loading, error, onRetry, }: WorldBackupsTabProps) {
    return (<div className={styles.tabContent}>
            <Alert type="info" showIcon title={tr("\u4E16\u754C\u5907\u4EFD")} description={<Space orientation="vertical" size={4}>
                        <span>{tr("\u5F53\u524D\u4EC5\u5C55\u793A\u8BE5\u4E16\u754C\u7684\u5B58\u6863\u6982\u51B5\u3002\u9488\u5BF9\u5355\u4E2A\u4E16\u754C\u7684\u5907\u4EFD\u521B\u5EFA\u3001\u6062\u590D\u4E0E\u56DE\u6863\u5C06\u5728\u5907\u4EFD v2 \u4E2D\u63D0\u4F9B\u3002")}</span>
                        <span>{tr("\u4F60\u53EF\u4EE5\u5728\u5907\u4EFD\u4E2D\u5FC3\u67E5\u770B\u548C\u7BA1\u7406\u5168\u90E8\u5B58\u6863\u5907\u4EFD\u3002")}</span>
                        <Link to="/backups">{tr("\u524D\u5F80\u5907\u4EFD\u7BA1\u7406")}</Link>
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

            <Card className={styles.sectionCard} size="small" title={tr("\u5907\u4EFD\u64CD\u4F5C")}>
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    <Typography.Text type="secondary">{tr("\u8BE5\u4E16\u754C\u7684\u4E13\u5C5E\u5907\u4EFD\u6062\u590D\u80FD\u529B\u5C1A\u672A\u5F00\u653E\uFF0C\u8BF7\u6682\u65F6\u4F7F\u7528\u65E7\u7248\u5907\u4EFD\u5165\u53E3\u3002")}</Typography.Text>
                    <Space wrap>
                        <Link to="/backups">
                            <Button type="primary">{tr("\u524D\u5F80\u5907\u4EFD\u4E2D\u5FC3")}</Button>
                        </Link>
                    </Space>
                </Space>
            </Card>
        </div>);
}
