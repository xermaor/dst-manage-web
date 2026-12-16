import { tr } from "../../shared/i18n/tr.ts";
import { Button, Card, Space, Tag, Typography } from 'antd';
import { ReloadOutlined, ToolOutlined } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { healthStatusTone } from '../../entities/room/helpers';
import { useRoomHealthQuery } from './hooks';
import { describeRoomError } from './errorUtils';
import styles from './RoomPage.module.css';
function formatTime(value: string): string {
    if (!value)
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    return date.toLocaleString();
}
export default function HealthTab() {
    const healthQuery = useRoomHealthQuery();
    const health = healthQuery.data;
    const errorInfo = healthQuery.error
        ? describeRoomError(healthQuery.error, tr("\u52A0\u8F7D\u623F\u95F4\u5065\u5EB7\u4FE1\u606F\u5931\u8D25"))
        : null;
    if (healthQuery.isLoading && !health) {
        return <StateView status="loading" rows={5} title={tr("\u6B63\u5728\u68C0\u67E5\u623F\u95F4\u5065\u5EB7\u72B6\u6001")}/>;
    }
    if (!health && errorInfo) {
        return (<StateView status="error" title={tr("\u52A0\u8F7D\u623F\u95F4\u5065\u5EB7\u4FE1\u606F\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void healthQuery.refetch()} retryText={tr("\u91CD\u8BD5")}/>);
    }
    if (!health) {
        return <StateView status="empty" title={tr("\u6682\u65E0\u5065\u5EB7\u68C0\u67E5\u7ED3\u679C")}/>;
    }
    return (<div className={styles.stack}>
            <Card size="small" className={styles.actionCard}>
                <div className={styles.healthHeader}>
                    <Space wrap align="center">
                        <Typography.Text strong>{tr("\u6574\u4F53\u72B6\u6001")}</Typography.Text>
                        <StatusPill status={healthStatusTone(health.status)}>
                            {health.status}
                        </StatusPill>
                        <Typography.Text type="secondary">{tr("\u68C0\u67E5\u65F6\u95F4\uFF1A")}{formatTime(health.checkedAt)}
                        </Typography.Text>
                    </Space>
                    <Button icon={<ReloadOutlined />} loading={healthQuery.isFetching} onClick={() => void healthQuery.refetch()}>{tr("\u5237\u65B0\u68C0\u67E5")}</Button>
                </div>
            </Card>

            {health.checks.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u5065\u5EB7\u68C0\u67E5\u9879")} description={tr("\u5F53\u524D\u6CA1\u6709\u53EF\u5C55\u793A\u7684\u8BCA\u65AD\u7ED3\u679C\u3002")}/>) : (<div className={styles.healthList}>
                    {health.checks.map((check) => (<Card key={check.id || check.name} size="small" className={styles.healthRow}>
                            <div className={styles.healthRowMain}>
                                <div className={styles.healthRowTitle}>
                                    <StatusPill status={healthStatusTone(check.status)}>
                                        {check.status}
                                    </StatusPill>
                                    <Typography.Text strong>{check.name || check.id}</Typography.Text>
                                    {check.fixable ? (<Tag icon={<ToolOutlined />} color="gold">{tr("\u53EF\u4FEE\u590D")}</Tag>) : null}
                                </div>
                                <Typography.Text type="secondary">
                                    {check.message || tr("\u65E0\u8865\u5145\u8BF4\u660E")}
                                </Typography.Text>
                            </div>
                            <Typography.Text type="secondary" className={styles.monoText}>
                                {check.id}
                            </Typography.Text>
                        </Card>))}
                </div>)}

            {healthQuery.error && health ? (<StateView status="error" compact title={tr("\u5237\u65B0\u5065\u5EB7\u68C0\u67E5\u5931\u8D25")} description={describeRoomError(healthQuery.error).message} onRetry={() => void healthQuery.refetch()}/>) : null}
        </div>);
}
