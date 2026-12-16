import { tr } from "../../shared/i18n/tr.ts";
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
export function ErrorState({ title = tr("\u52A0\u8F7D\u5931\u8D25"), description, onRetry, retryText = tr("\u91CD\u8BD5"), }: ErrorStateProps) {
    return (<Alert type="error" showIcon title={title} description={description} action={onRetry ? <Button size="small" onClick={onRetry}>{retryText}</Button> : undefined}/>);
}
interface EmptyStateProps {
    description?: ReactNode;
    action?: ReactNode;
}
export function EmptyState({ description = tr("\u6682\u65E0\u6570\u636E"), action }: EmptyStateProps) {
    return (<Space orientation="vertical" align="center" className={styles.emptyState}>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description}/>
            {action}
        </Space>);
}
