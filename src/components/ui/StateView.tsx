import type { ReactNode } from 'react';
import { Alert, Button, Empty, Skeleton, Space } from 'antd';
import styles from './StateView.module.css';

interface LoadingStateProps {
    rows?: number;
    active?: boolean;
    children?: ReactNode;
}

export function LoadingState({ rows = 4, active = true, children }: LoadingStateProps) {
    return <Skeleton loading={active} active paragraph={{ rows }}>{children}</Skeleton>;
}

interface ErrorStateProps {
    title?: string;
    description?: ReactNode;
    onRetry?: () => void;
    retryText?: string;
}

export function ErrorState({
    title = '加载失败',
    description,
    onRetry,
    retryText = '重试',
}: ErrorStateProps) {
    return (
        <Alert
            type="error"
            showIcon
            title={title}
            description={description}
            action={onRetry ? <Button size="small" onClick={onRetry}>{retryText}</Button> : undefined}
        />
    );
}

interface EmptyStateProps {
    description?: ReactNode;
    action?: ReactNode;
}

export function EmptyState({ description = '暂无数据', action }: EmptyStateProps) {
    return (
        <Space orientation="vertical" align="center" className={styles.emptyState}>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description} />
            {action}
        </Space>
    );
}
