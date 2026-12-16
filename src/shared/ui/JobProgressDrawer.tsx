import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Drawer, Progress, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { ApiError, api } from '../../shared/api/http';
import { message } from '../../lib/feedback';
import {
    clampProgress,
    formatBytes,
    jobStatusTone,
} from '../../entities/jobs/helpers';
import { jobsQueryKey, useJobsQuery } from '../../entities/jobs/queries';
import type { Job } from '../../entities/jobs/schemas';
import StateView from './StateView';
import StatusPill from './StatusPill';
import styles from './JobProgressDrawer.module.css';

export interface JobProgressDrawerProps {
    open: boolean;
    onClose: () => void;
}

function formatError(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${error.message} (${error.errorCode})`;
        }
        return error.message || fallback;
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}

function formatTime(value: string | null | undefined): string | null {
    if (!value) return null;
    const parsed = dayjs(value);
    return parsed.isValid() ? parsed.format('YYYY-MM-DD HH:mm:ss') : value;
}

export default function JobProgressDrawer({ open, onClose }: JobProgressDrawerProps) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const jobsQuery = useJobsQuery({
        enabled: open,
        refetchInterval: open ? 3000 : false,
    });

    const jobs = jobsQuery.data?.items ?? [];
    const queryError = jobsQuery.error;
    const errorText = formatError(queryError, t('operations.fetchError'));
    const requestId = queryError instanceof ApiError ? queryError.requestId : undefined;

    const handleCancel = async (job: Job) => {
        if (cancellingId !== null) return;
        setCancellingId(job.id);
        try {
            await api.post(`/api/v2/jobs/${job.id}/cancel`);
            message.success(t('jobs.cancelSuccess'));
            await queryClient.invalidateQueries({ queryKey: jobsQueryKey });
        } catch (error) {
            message.error(formatError(error, t('jobs.cancelError')));
        } finally {
            setCancellingId(null);
        }
    };

    return (
        <Drawer
            open={open}
            onClose={onClose}
            placement="right"
            width="min(480px, 100vw)"
            title={t('jobs.title')}
            rootClassName={styles.drawer}
            extra={(
                <Button
                    size="small"
                    onClick={() => void jobsQuery.refetch()}
                    loading={jobsQuery.isFetching && !jobsQuery.isLoading}
                >
                    {t('operations.refresh')}
                </Button>
            )}
        >
            {jobsQuery.isLoading ? (
                <StateView status="loading" rows={6} />
            ) : jobsQuery.isError ? (
                <StateView
                    status="error"
                    title={t('operations.fetchError')}
                    description={errorText}
                    requestId={requestId}
                    onRetry={() => void jobsQuery.refetch()}
                />
            ) : jobs.length === 0 ? (
                <StateView status="empty" title={t('operations.empty')} />
            ) : (
                <div className={styles.list}>
                    {jobs.map((job) => {
                        const statusLabel = t(`jobs.status.${job.status}`, {
                            defaultValue: job.status,
                        });
                        const createdText = formatTime(job.createdAt);
                        const startedText = formatTime(job.startedAt);
                        const finishedText = formatTime(job.finishedAt);
                        const hasBytes = job.totalBytes > 0;
                        const progressStatus = job.status === 'failed'
                            ? 'exception'
                            : job.status === 'succeeded'
                                ? 'success'
                                : job.status === 'running' || job.status === 'cancelling'
                                    ? 'active'
                                    : 'normal';
                        const errorLine = job.error || job.errorCode;

                        return (
                            <article key={job.id} className={styles.card}>
                                <div className={styles.header}>
                                    <Space size={6} wrap className={styles.title}>
                                        <Typography.Text strong>
                                            #{job.id} {job.kind}
                                        </Typography.Text>
                                        {job.target ? <Tag>{job.target}</Tag> : null}
                                        {job.clusterName ? (
                                            <Tag color="blue">{job.clusterName}</Tag>
                                        ) : null}
                                    </Space>
                                    <StatusPill status={jobStatusTone(job.status)}>
                                        {statusLabel}
                                    </StatusPill>
                                </div>

                                <Progress
                                    percent={clampProgress(job.progress)}
                                    size="small"
                                    status={progressStatus}
                                />

                                {job.stage || job.message ? (
                                    <div className={styles.message}>
                                        {job.stage ? (
                                            <Tag color="processing">{job.stage}</Tag>
                                        ) : null}
                                        {job.message ? <span>{job.message}</span> : null}
                                    </div>
                                ) : null}

                                {hasBytes ? (
                                    <div className={styles.bytes}>
                                        {formatBytes(job.currentBytes)} / {formatBytes(job.totalBytes)}
                                    </div>
                                ) : null}

                                {errorLine ? (
                                    <Alert
                                        type="error"
                                        showIcon
                                        title={job.error || t('operations.error')}
                                        description={
                                            job.errorCode
                                                ? `${t('jobs.errorCode')}: ${job.errorCode}`
                                                : undefined
                                        }
                                    />
                                ) : null}

                                <div className={styles.footer}>
                                    <div className={styles.meta}>
                                        {createdText ? (
                                            <span>
                                                {t('operations.createdAt')}: {createdText}
                                            </span>
                                        ) : null}
                                        {startedText ? (
                                            <span>
                                                {t('jobs.startedAt')}: {startedText}
                                            </span>
                                        ) : null}
                                        {finishedText ? (
                                            <span>
                                                {t('operations.finishedAt')}: {finishedText}
                                            </span>
                                        ) : null}
                                    </div>
                                    {job.cancelable ? (
                                        <Button
                                            size="small"
                                            danger
                                            loading={cancellingId === job.id}
                                            disabled={cancellingId !== null && cancellingId !== job.id}
                                            onClick={() => void handleCancel(job)}
                                        >
                                            {t('jobs.cancel')}
                                        </Button>
                                    ) : null}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </Drawer>
    );
}
