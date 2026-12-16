import type { ReactNode } from 'react';
import { Alert, Button, Empty, Skeleton, Space, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import styles from './StateView.module.css';

export type StateViewStatus = 'loading' | 'empty' | 'error';

export interface StateViewProps {
    status: StateViewStatus;
    title?: ReactNode;
    description?: ReactNode;
    action?: ReactNode;
    onRetry?: () => void;
    retryText?: string;
    requestId?: string;
    rows?: number;
    compact?: boolean;
    className?: string;
}

export default function StateView({
    status,
    title,
    description,
    action,
    onRetry,
    retryText,
    requestId,
    rows = 4,
    compact = false,
    className,
}: StateViewProps) {
    const { t } = useTranslation();

    if (status === 'loading') {
        return (
            <div
                className={`${styles.loading} ${compact ? styles.compact : ''} ${className ?? ''}`}
                aria-busy="true"
                aria-label={typeof title === 'string' ? title : t('state.loading')}
            >
                <Skeleton active paragraph={{ rows }} />
            </div>
        );
    }

    if (status === 'empty') {
        return (
            <div className={`${styles.empty} ${compact ? styles.compact : ''} ${className ?? ''}`}>
                <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                        <Space orientation="vertical" size={4} className={styles.emptyText}>
                            <Typography.Text strong>{title ?? t('state.empty')}</Typography.Text>
                            {description ? (
                                <Typography.Text type="secondary">{description}</Typography.Text>
                            ) : null}
                        </Space>
                    }
                >
                    {action}
                </Empty>
            </div>
        );
    }

    return (
        <div className={`${styles.error} ${compact ? styles.compact : ''} ${className ?? ''}`}>
            <Alert
                type="error"
                showIcon
                title={title ?? t('state.error')}
                description={
                    <Space orientation="vertical" size={4}>
                        {description ? <div>{description}</div> : null}
                        {requestId ? (
                            <Typography.Text type="secondary">
                                Request ID:{' '}
                                <Typography.Text code copyable={{ text: requestId }}>
                                    {requestId}
                                </Typography.Text>
                            </Typography.Text>
                        ) : null}
                    </Space>
                }
                action={
                    onRetry ? (
                        <Button size="small" onClick={onRetry}>
                            {retryText ?? t('common.retry')}
                        </Button>
                    ) : (
                        action
                    )
                }
            />
        </div>
    );
}
