import type { ReactNode } from 'react';
import { Breadcrumb, Space, Typography, type BreadcrumbProps } from 'antd';
import styles from './PageHeader.module.css';

export type PageHeaderBreadcrumbItem = NonNullable<BreadcrumbProps['items']>[number];

export interface PageHeaderProps {
    title: ReactNode;
    description?: ReactNode;
    breadcrumb?: PageHeaderBreadcrumbItem[];
    actions?: ReactNode;
    className?: string;
}

export default function PageHeader({
    title,
    description,
    breadcrumb,
    actions,
    className,
}: PageHeaderProps) {
    const crumbs = breadcrumb && breadcrumb.length > 0 ? breadcrumb : null;

    return (
        <header className={`${styles.header} ${className ?? ''}`}>
            <div className={styles.titleGroup}>
                {crumbs ? (
                    <Breadcrumb items={crumbs} className={styles.breadcrumb} />
                ) : null}
                <Typography.Title level={3} className={styles.title}>
                    {title}
                </Typography.Title>
                {description ? (
                    <Typography.Paragraph type="secondary" className={styles.description}>
                        {description}
                    </Typography.Paragraph>
                ) : null}
            </div>
            {actions ? (
                <Space wrap className={styles.actions}>
                    {actions}
                </Space>
            ) : null}
        </header>
    );
}
