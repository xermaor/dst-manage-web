import { tr } from "../../shared/i18n/tr.ts";
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { Link } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import { fetchTemplates, worldKeys } from '../../entities/world/queries';
import type { Template } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';
function TemplateCard({ template }: {
    template: Template;
}) {
    return (<Card className={styles.templateCard} size="small" title={template.name || tr("\u672A\u547D\u540D\u6A21\u677F")}>
            <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                <Space size={6} wrap>
                    {template.isMaster ? <Tag color="blue">{tr("\u4E3B\u4E16\u754C")}</Tag> : <Tag>{tr("\u9644\u52A0\u4E16\u754C")}</Tag>}
                </Space>
                {template.description ? (<Typography.Paragraph className={styles.templateDescription}>
                        {template.description}
                    </Typography.Paragraph>) : (<Typography.Text type="secondary">{tr("\u6682\u65E0\u6A21\u677F\u8BF4\u660E")}</Typography.Text>)}
                {template.path ? (<Typography.Text className={styles.cellMuted} copyable={{ text: template.path }}>
                        {template.path}
                    </Typography.Text>) : null}
            </Space>
        </Card>);
}
export default function WorldTemplatesTab({ active }: {
    active: boolean;
}) {
    const templatesQuery = useQuery({
        queryKey: worldKeys.preinstall,
        queryFn: fetchTemplates,
        enabled: active,
        staleTime: 30000,
    });
    const templates = templatesQuery.data ?? [];
    return (<div className={styles.tabContent}>
            <Alert type="info" showIcon title={tr("\u6A21\u677F\u5E94\u7528\u8BF4\u660E")} description={tr("\u5728\u6B64\u67E5\u770B\u53EF\u7528\u7684\u9884\u5B89\u88C5\u4E16\u754C\u6A21\u677F\u3002\u5C06\u6A21\u677F\u5E94\u7528\u5230\u5DF2\u5B58\u5728\u7684\u4E16\u754C\u9700\u8981\u5148\u505C\u6B62\u4E16\u754C\u5E76\u5907\u4EFD\u5B58\u6863\uFF0C\u4E00\u952E\u5E94\u7528\u80FD\u529B\u5C06\u5728\u540E\u7EED\u7248\u672C\u63D0\u4F9B\uFF1B\u76EE\u524D\u4EC5\u652F\u6301\u67E5\u770B\u3002")}/>

            {templatesQuery.isLoading ? (<StateView status="loading" rows={4}/>) : templatesQuery.isError ? (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u6A21\u677F\u5931\u8D25")} description={errorText(templatesQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u6A21\u677F\u5931\u8D25"))} requestId={errorRequestId(templatesQuery.error)} onRetry={() => void templatesQuery.refetch()}/>) : templates.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u53EF\u7528\u6A21\u677F")} description={tr("\u672A\u5728 static/preinstall \u76EE\u5F55\u53D1\u73B0\u9884\u5B89\u88C5\u4E16\u754C\u6A21\u677F\u3002")} action={<Space wrap>
                            <Button onClick={() => void templatesQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                            <Link to="/world/preinstall">
                                <Button type="link">{tr("\u6253\u5F00\u65E7\u7248\u4E16\u754C\u6A21\u677F")}</Button>
                            </Link>
                        </Space>}/>) : (<>
                    <div className={styles.toolbar}>
                        <Typography.Text type="secondary">{tr("\u5171")}{templates.length}{tr("\u4E2A\u6A21\u677F")}</Typography.Text>
                        <Button size="small" onClick={() => void templatesQuery.refetch()} loading={templatesQuery.isFetching}>{tr("\u5237\u65B0")}</Button>
                    </div>
                    <div className={styles.templateGrid}>
                        {templates.map((template, index) => (<TemplateCard key={`${template.name}-${index}`} template={template}/>))}
                    </div>
                </>)}
        </div>);
}
