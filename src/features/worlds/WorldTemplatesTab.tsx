import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { PlayCircleOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { message } from '../../lib/feedback';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { fetchTemplates, worldKeys } from '../../entities/world/queries';
import { applyPreinstallTemplate } from '../../entities/world/preinstall';
import type { Template } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';

function TemplateCard({ template, disabled, onApply }: {
    template: Template;
    disabled: boolean;
    onApply: (template: Template) => void;
}) {
    return (
        <Card
            className={styles.templateCard}
            size="small"
            title={template.name || tr("未命名模板")}
            extra={template.canApply ? (
                <Button
                    size="small"
                    danger
                    type="primary"
                    icon={<PlayCircleOutlined />}
                    disabled={disabled || !template.name}
                    onClick={() => onApply(template)}
                >
                    {tr("应用模板")}
                </Button>
            ) : <Tag>{tr("仅用于创建世界")}</Tag>}
        >
            <Space orientation="vertical" size={8} style={{ width: '100%' }}>
                {template.description ? (
                    <Typography.Paragraph className={styles.templateDescription}>
                        {template.description}
                    </Typography.Paragraph>
                ) : (
                    <Typography.Text type="secondary">{tr("暂无模板说明")}</Typography.Text>
                )}
                {template.path ? (
                    <Typography.Text className={styles.cellMuted} copyable={{ text: template.path }}>
                        {template.path}
                    </Typography.Text>
                ) : null}
            </Space>
        </Card>
    );
}

interface ApplyNotice {
    name: string;
    jobId: number;
}

export default function WorldTemplatesTab({ active, standalone = false }: {
    active: boolean;
    standalone?: boolean;
}) {
    const queryClient = useQueryClient();
    const [target, setTarget] = useState<Template | null>(null);
    const [notice, setNotice] = useState<ApplyNotice | null>(null);
    const templatesQuery = useQuery({
        queryKey: worldKeys.preinstall,
        queryFn: fetchTemplates,
        enabled: active,
        staleTime: 30000,
    });
    const templates = templatesQuery.data ?? [];

    const handleApply = async () => {
        if (!target) return;
        try {
            const result = await applyPreinstallTemplate(target.name);
            message.success(trTpl("已提交应用模板任务 #{0}", result.jobId));
            setNotice({ name: target.name, jobId: result.jobId });
            setTarget(null);
            void queryClient.invalidateQueries({
                queryKey: worldKeys.all,
                predicate: (query) => {
                    const kind = query.queryKey[2];
                    return kind !== 'logs' && kind !== 'config';
                },
            });
            void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
        }
        catch (error) {
            if (error instanceof Error) throw error;
            throw Object.assign(new Error(errorText(error, tr("应用模板失败"))), { cause: error });
        }
    };

    return (
        <div className={styles.tabContent}>
            <Alert
                type="warning"
                showIcon
                title={tr("模板应用说明")}
                description={tr("应用预装模板会停止当前集群所有运行中的世界、备份现有存档并替换整个集群存档目录。应用完成后需要重新检查世界并启动或重新生成。")}
            />

            {notice ? (
                <Alert
                    type="success"
                    showIcon
                    closable
                    onClose={() => setNotice(null)}
                    title={trTpl("已提交应用模板「{0}」任务 #{1}", notice.name, notice.jobId)}
                    description={(
                        <Space wrap size={8}>
                            <span>{tr("请在任务完成后重新检查当前世界状态；如世界配置已被替换，请重新生成或启动世界。")}</span>
                            <Link to="/system/jobs">{tr("前往任务中心")}</Link>
                        </Space>
                    )}
                />
            ) : null}

            {templatesQuery.isLoading ? (
                <StateView status="loading" rows={4} />
            ) : templatesQuery.isError ? (
                <StateView
                    status="error"
                    title={tr("加载世界模板失败")}
                    description={errorText(templatesQuery.error, tr("加载世界模板失败"))}
                    requestId={errorRequestId(templatesQuery.error)}
                    onRetry={() => void templatesQuery.refetch()}
                />
            ) : templates.length === 0 ? (
                <StateView
                    status="empty"
                    title={tr("暂无可用模板")}
                    description={tr("未在 static/preinstall 目录发现预安装世界模板。")}
                    action={(
                        <Space wrap>
                            <Button onClick={() => void templatesQuery.refetch()}>{tr("刷新")}</Button>
                            {!standalone && <Link to="/tools/preinstall">{tr("世界模板管理")}</Link>}
                        </Space>
                    )}
                />
            ) : (
                <>
                    <div className={styles.toolbar}>
                        <Typography.Text type="secondary">
                            {tr("共")}{templates.length}{tr("个模板")}
                        </Typography.Text>
                        <Space wrap size={8}>
                            {!standalone && <Link to="/tools/preinstall">{tr("世界模板管理")}</Link>}
                            <Button
                                size="small"
                                onClick={() => void templatesQuery.refetch()}
                                loading={templatesQuery.isFetching}
                            >
                                {tr("刷新")}
                            </Button>
                        </Space>
                    </div>
                    <div className={styles.templateGrid}>
                        {templates.map((template, index) => (
                            <TemplateCard
                                key={`${template.name}-${index}`}
                                template={template}
                                disabled={templatesQuery.isFetching}
                                onApply={setTarget}
                            />
                        ))}
                    </div>
                </>
            )}

            <ConfirmAction
                open={target !== null}
                risk="high"
                confirmText={target?.name || ''}
                title={target ? trTpl("应用世界模板「{0}」", target.name) : tr("应用世界模板")}
                description={tr("模板应用会停止当前集群所有运行中的世界、备份现有集群存档，并用模板目录替换整个集群存档。")}
                impact={tr("该操作会影响当前集群的全部世界，原有管理员/黑白名单与 cluster_token 会保留；应用后需要重新检查世界并启动或重新生成。")}
                okText={tr("确认应用")}
                onCancel={() => setTarget(null)}
                onConfirm={handleApply}
                onSuccess={() => setTarget(null)}
            />
        </div>
    );
}
