import type { ReactNode } from 'react';
import { Space, Typography } from 'antd';

interface PageHeaderProps {
    title: ReactNode;
    description?: ReactNode;
    extra?: ReactNode;
    className?: string;
}

export default function PageHeader({ title, description, extra, className }: PageHeaderProps) {
    return (
        <div
            className={className}
            style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 16,
                flexWrap: 'wrap',
                marginBottom: 16,
            }}
        >
            <Space orientation="vertical" size={4} style={{ minWidth: 0, flex: '1 1 280px' }}>
                <Typography.Title level={3} style={{ margin: 0, lineHeight: 1.25 }}>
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
