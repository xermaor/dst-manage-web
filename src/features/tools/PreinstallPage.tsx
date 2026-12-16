import { tr } from "../../shared/i18n/tr.ts";
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import { describeSystemError } from '../../entities/system/helpers';
import { fetchTemplates, worldKeys } from '../../entities/world/queries';
import type { Template } from '../../entities/world/schemas';
import styles from '../system/system.module.css';
function TemplateCard({ template }: {
    template: Template;
}) {
    return (<Card size="small" className={styles.statCard} title={template.name || tr("\u672A\u547D\u540D\u6A21\u677F")}>
            <div className={styles.stack}>
                <Space size={6} wrap>
                    {template.isMaster ? <Tag color="blue">{tr("\u4E3B\u4E16\u754C\u6A21\u677F")}</Tag> : <Tag>{tr("\u9644\u5C5E\u4E16\u754C\u6A21\u677F")}</Tag>}
                </Space>
                {template.description ? (<Typography.Paragraph style={{ marginBottom: 0 }}>
                        {template.description}
                    </Typography.Paragraph>) : (<Typography.Text type="secondary">{tr("\u6682\u65E0\u6A21\u677F\u8BF4\u660E")}</Typography.Text>)}
                {template.path ? (<Typography.Text className={styles.mono} copyable={{ text: template.path }}>
                        {template.path}
                    </Typography.Text>) : null}
            </div>
        </Card>);
}
export default function PreinstallPage() {
    const templatesQuery = useQuery({
        queryKey: worldKeys.preinstall,
        queryFn: fetchTemplates,
        staleTime: 30000,
        retry: false,
    });
    const templates = templatesQuery.data ?? [];
    const errorInfo = describeSystemError(templatesQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u6A21\u677F\u5931\u8D25"));
    return (<div className={styles.page}>
            <PageHeader title={tr("\u4E16\u754C\u6A21\u677F")} description={tr("\u67E5\u770B\u9762\u677F\u5185\u7F6E\u7684\u9884\u5B89\u88C5\u4E16\u754C\u6A21\u677F\uFF08static/preinstall\uFF09\uFF0C\u4E86\u89E3\u6BCF\u4E2A\u6A21\u677F\u7684\u7528\u9014\u4E0E\u8BF4\u660E\u3002")} actions={<Button icon={<ReloadOutlined />} loading={templatesQuery.isFetching} onClick={() => void templatesQuery.refetch()}>{tr("\u5237\u65B0")}</Button>}/>

            <Alert type="warning" showIcon title={tr("\u5E94\u7528\u6A21\u677F\u524D\u8BF7\u5148\u505C\u6B62\u4E16\u754C\u5E76\u5907\u4EFD\u5B58\u6863")} description={tr("\u5E94\u7528\u4E16\u754C\u6A21\u677F\u4F1A\u505C\u6B62\u5F53\u524D\u96C6\u7FA4\u6E38\u620F\u3001\u5907\u4EFD\u73B0\u6709\u5B58\u6863\u5E76\u66FF\u6362\u5B58\u6863\u76EE\u5F55\uFF0C\u5C5E\u4E8E\u9AD8\u98CE\u9669\u64CD\u4F5C\u3002v2 \u63A5\u53E3\u76EE\u524D\u4EC5\u63D0\u4F9B\u6A21\u677F\u5217\u8868\uFF0C\u6682\u4E0D\u652F\u6301\u4E00\u952E\u5E94\u7528\uFF1B\u5982\u9700\u5E94\u7528\u6A21\u677F\uFF0C\u8BF7\u5148\u505C\u6B62\u4E16\u754C\u5E76\u5907\u4EFD\u5B58\u6863\uFF0C\u518D\u524D\u5F80\u65E7\u7248\u4E16\u754C\u6A21\u677F\u9875\u9762\u64CD\u4F5C\u3002")}/>

            <Card size="small">
                <Space wrap size={8}>
                    <Link to="/world/preinstall">
                        <Button type="primary">{tr("\u6253\u5F00\u65E7\u7248\u4E16\u754C\u6A21\u677F")}</Button>
                    </Link>
                    <Link to="/backups">
                        <Button>{tr("\u524D\u5F80\u5907\u4EFD")}</Button>
                    </Link>
                    <Link to="/worlds">
                        <Button>{tr("\u4E16\u754C\u7BA1\u7406")}</Button>
                    </Link>
                </Space>
            </Card>

            {templatesQuery.isLoading && !templatesQuery.data ? (<StateView status="loading" rows={6}/>) : templatesQuery.isError && !templatesQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u6A21\u677F\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void templatesQuery.refetch()}/>) : templates.length === 0 ? (<Card>
                    <StateView status="empty" title={tr("\u6682\u65E0\u53EF\u7528\u6A21\u677F")} description={tr("\u672A\u5728 static/preinstall \u76EE\u5F55\u53D1\u73B0\u9884\u5B89\u88C5\u4E16\u754C\u6A21\u677F\u3002")} action={<Space wrap>
                                <Button onClick={() => void templatesQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                                <Link to="/world/preinstall">
                                    <Button type="link">{tr("\u6253\u5F00\u65E7\u7248\u4E16\u754C\u6A21\u677F")}</Button>
                                </Link>
                            </Space>}/>
                </Card>) : (<>
                    <div className={styles.toolbar}>
                        <Typography.Text type="secondary">{tr("\u5171")}{templates.length}{tr("\u4E2A\u6A21\u677F \u00B7 \u6A21\u677F\u76EE\u5F55\uFF1Astatic/preinstall")}</Typography.Text>
                    </div>
                    <div className={styles.cardsGrid}>
                        {templates.map((template, index) => (<TemplateCard key={`${template.name}-${index}`} template={template}/>))}
                    </div>
                </>)}
        </div>);
}
