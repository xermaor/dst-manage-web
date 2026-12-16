import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Progress, Space, Tag, Typography } from 'antd';
import { DownloadOutlined, PlayCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { isActiveJob } from '../../entities/jobs/helpers';
import { formatBytes, formatDateTime } from '../../entities/world/helpers';
import { fetchMapJob, fetchWorldMapStatus, mapKeys, renderWorldMap } from '../../entities/map/queries';
import { mapDimensionsText, worldMapImageUrl } from '../../entities/map/helpers';
import type { Job } from '../../entities/jobs/schemas';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';

interface WorldMapTabProps {
    uuid: string;
    active?: boolean;
}

function renderProgressPercent(job: Job | undefined): number {
    const value = job?.progress ?? 0;
    if (!Number.isFinite(value)) return 0;
    return Math.min(100, Math.max(0, Math.round(value)));
}

export default function WorldMapTab({ uuid, active = true }: WorldMapTabProps) {
    const queryClient = useQueryClient();
    const [jobId, setJobId] = useState<number | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<unknown>(null);
    const handledJobRef = useRef<number | null>(null);

    const statusQuery = useQuery({
        queryKey: mapKeys.status(uuid),
        queryFn: () => fetchWorldMapStatus(uuid),
        enabled: active && Boolean(uuid),
        staleTime: 3000,
        refetchOnWindowFocus: true,
    });

    const jobQuery = useQuery({
        queryKey: mapKeys.job(jobId ?? 0),
        queryFn: () => fetchMapJob(jobId as number),
        enabled: active && jobId !== null,
        staleTime: 0,
        refetchOnWindowFocus: false,
        refetchInterval: (query) => {
            const status = query.state.data?.status;
            return status && isActiveJob(status) ? 1000 : false;
        },
    });

    const job = jobQuery.data;
    const jobError = jobQuery.isError && !job ? jobQuery.error : null;
    const jobRunning = jobId !== null && !jobError && (!job || isActiveJob(job.status));
    const renderBusy = submitting || jobRunning;
    const status = statusQuery.data;
    const stale = Boolean(status?.imageAvailable && status?.stale);
    const imageUrl = status?.imageAvailable ? worldMapImageUrl(uuid, status.imageVersion) : '';

    useEffect(() => {
        if (!job || isActiveJob(job.status)) return;
        if (handledJobRef.current === job.id) return;
        handledJobRef.current = job.id;
        void queryClient.invalidateQueries({ queryKey: mapKeys.status(uuid) });
        if (job.status === 'succeeded') {
            message.success(trTpl("地图生成完成{0}", job.id ? ` #${job.id}` : ''));
        } else if (job.status === 'failed') {
            message.error(job.error || tr("地图生成失败"));
        }
    }, [job, queryClient, uuid]);

    const handleRender = async () => {
        if (!uuid || renderBusy) return;
        setSubmitting(true);
        setSubmitError(null);
        setJobId(null);
        try {
            const accepted = await renderWorldMap(uuid, Boolean(status?.imageAvailable));
            if (!accepted.jobId) {
                throw new Error(tr("服务端未返回任务编号"));
            }
            setJobId(accepted.jobId);
        } catch (error) {
            setSubmitError(error);
            message.error(errorText(error, tr("提交地图渲染任务失败")));
        } finally {
            setSubmitting(false);
        }
    };

    if (statusQuery.isLoading && !status) {
        return <StateView status="loading" rows={6} />;
    }
    if (statusQuery.isError && !status) {
        return (
            <StateView
                status="error"
                title={tr("加载地图状态失败")}
                description={errorText(statusQuery.error, tr("加载地图状态失败"))}
                requestId={errorRequestId(statusQuery.error)}
                onRetry={() => void statusQuery.refetch()}
            />
        );
    }
    if (!status) {
        return <StateView status="empty" title={tr("暂无地图信息")} />;
    }

    const jobFailed = job && job.status === 'failed';
    const jobCompleted = job && job.status === 'succeeded';
    const jobStopped = job && (job.status === 'cancelled' || job.status === 'interrupted');

    return (
        <div className={styles.tabContent}>
            <Card className={styles.sectionCard} size="small">
                <div className={styles.mapToolbar}>
                    <Space size={8} wrap>
                        {status.saveAvailable ? (
                            <Tag color="success">{tr("存档可用")}</Tag>
                        ) : (
                            <Tag>{tr("未找到存档")}</Tag>
                        )}
                        {status.imageAvailable ? (
                            <Tag color="blue">{tr("地图已生成")}</Tag>
                        ) : (
                            <Tag>{tr("尚未生成")}</Tag>
                        )}
                        {stale ? <Tag color="orange">{tr("地图已过期")}</Tag> : null}
                        <span className={styles.mapMeta}>
                            <span>{tr("存档更新：")}{formatDateTime(status.saveUpdatedAt)}</span>
                            {status.imageAvailable ? (
                                <span>{tr("地图更新：")}{formatDateTime(status.imageUpdatedAt)}</span>
                            ) : null}
                            {status.imageAvailable ? (
                                <span>{tr("地图格尺寸：")}{mapDimensionsText(status.width, status.height)}</span>
                            ) : null}
                            {status.imageAvailable && status.sizeBytes > 0 ? (
                                <span>{tr("文件大小：")}{formatBytes(status.sizeBytes)}</span>
                            ) : null}
                        </span>
                    </Space>
                    <Space wrap>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={() => void statusQuery.refetch()}
                            loading={statusQuery.isFetching && !statusQuery.isLoading}
                        >
                            {tr("刷新状态")}
                        </Button>
                        <Button
                            type="primary"
                            icon={<PlayCircleOutlined />}
                            onClick={() => void handleRender()}
                            loading={renderBusy}
                            disabled={!status.saveAvailable || renderBusy}
                        >
                            {status.imageAvailable
                                ? (stale ? tr("重新生成地图") : tr("重新生成"))
                                : tr("生成地图")}
                        </Button>
                    </Space>
                </div>
            </Card>

            {!status.saveAvailable ? (
                <Alert
                    type="info"
                    showIcon
                    title={tr("尚未找到世界存档")}
                    description={tr("请先启动世界并等待游戏生成存档，随后即可基于最新存档生成地图预览。")}
                />
            ) : null}

            {stale ? (
                <Alert
                    type="warning"
                    showIcon
                    title={tr("存档已更新，当前地图可能已过期")}
                    description={tr("建议重新生成地图以查看最新世界地形。")}
                />
            ) : null}

            {submitError ? (
                <Alert
                    type="error"
                    showIcon
                    closable
                    onClose={() => setSubmitError(null)}
                    title={tr("提交地图渲染任务失败")}
                    description={
                        <Space orientation="vertical" size={4}>
                            <span>{errorText(submitError, tr("提交地图渲染任务失败"))}</span>
                            {errorRequestId(submitError) ? (
                                <Typography.Text type="secondary">
                                    Request ID: <Typography.Text code>{errorRequestId(submitError)}</Typography.Text>
                                </Typography.Text>
                            ) : null}
                        </Space>
                    }
                />
            ) : null}

            {jobRunning ? (
                <Alert
                    type="info"
                    showIcon
                    title={trTpl("地图生成中{0}", job?.id ? ` #${job.id}` : '')}
                    description={
                        <Space orientation="vertical" size={6} style={{ width: '100%' }}>
                            <Progress percent={renderProgressPercent(job)} size="small" status="active" />
                            <span>
                                {job?.stage ? <Tag color="processing">{job.stage}</Tag> : null}
                                {job?.message || tr("后台任务执行中")}
                            </span>
                        </Space>
                    }
                />
            ) : null}

            {jobError ? (
                <Alert
                    type="error"
                    showIcon
                    closable
                    onClose={() => setJobId(null)}
                    title={tr("查询地图渲染任务失败")}
                    description={errorText(jobError, tr("查询地图渲染任务失败"))}
                    action={
                        <Button size="small" onClick={() => void jobQuery.refetch()}>
                            {tr("重试")}
                        </Button>
                    }
                />
            ) : null}

            {jobFailed ? (
                <Alert
                    type="error"
                    showIcon
                    closable
                    onClose={() => setJobId(null)}
                    title={trTpl("地图生成失败{0}", job?.id ? ` #${job.id}` : '')}
                    description={job.error || job.errorCode || tr("服务端未返回错误信息")}
                />
            ) : null}

            {jobCompleted ? (
                <Alert
                    type="success"
                    showIcon
                    closable
                    onClose={() => setJobId(null)}
                    title={trTpl("地图生成完成{0}", job?.id ? ` #${job.id}` : '')}
                />
            ) : null}

            {jobStopped ? (
                <Alert
                    type="warning"
                    showIcon
                    closable
                    onClose={() => setJobId(null)}
                    title={trTpl("地图生成任务已结束{0}", job?.id ? ` #${job.id}` : '')}
                    description={job.status === 'cancelled' ? tr("任务已取消") : tr("任务被中断，请重新生成")}
                />
            ) : null}

            {!status.imageAvailable ? (
                !status.saveAvailable ? (
                    <StateView
                        status="empty"
                        title={tr("暂无可生成的地图")}
                        description={tr("未在该世界存档目录找到可用存档，请先启动世界并等待存档生成。")}
                        action={
                            <Button icon={<ReloadOutlined />} onClick={() => void statusQuery.refetch()}>
                                {tr("刷新状态")}
                            </Button>
                        }
                    />
                ) : (
                    <StateView
                        status="empty"
                        title={tr("尚未生成地图")}
                        description={tr("点击生成地图后，后台任务会读取最新存档并渲染世界地图预览。")}
                        action={
                            <Button
                                type="primary"
                                icon={<PlayCircleOutlined />}
                                onClick={() => void handleRender()}
                                loading={renderBusy}
                            >
                                {tr("生成地图")}
                            </Button>
                        }
                    />
                )
            ) : (
                <Card
                    className={styles.sectionCard}
                    size="small"
                    title={tr("地图预览")}
                    extra={
                        <Button icon={<DownloadOutlined />} href={imageUrl} download={`dst_map_${uuid}.png`}>
                            {tr("下载地图")}
                        </Button>
                    }
                >
                    <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                        <div className={styles.mapPreview}>
                            <a href={imageUrl} target="_blank" rel="noreferrer" title={tr("在新窗口打开地图")}>
                                <img
                                    className={styles.mapImage}
                                    src={imageUrl}
                                    alt={trTpl("世界地图预览：{0}", status.worldName || uuid)}
                                />
                            </a>
                        </div>
                        <Typography.Text type="secondary">
                            {tr("地图由最新存档生成，仅供预览参考。")}
                        </Typography.Text>
                    </Space>
                </Card>
            )}
        </div>
    );
}
