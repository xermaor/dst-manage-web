import type { ReactNode } from 'react';
import { Space, Typography } from 'antd';
import styles from './PageHeader.module.css';

interface PageHeaderProps {
    title: ReactNode;
    description?: ReactNode;
    extra?: ReactNode;
    className?: string;
}

export default function PageHeader({ title, description, extra, className }: PageHeaderProps) {
    return (
        <div className={`${styles.header} ${className ?? ''}`}>
            <Space orientation="vertical" size={4} className={styles.titleGroup}>
                <Typography.Title level={3} className={styles.title}>
                    {title}
                </Typography.Title>
                {description ? (
                    <Typography.Text type="secondary">{description}</Typography.Text>
                ) : null}
            </Space>
            {extra ? <Space wrap>{extra}</Space> : null}
        </div>
    );
}
