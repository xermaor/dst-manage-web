import type { ReactNode } from 'react';

export type StatusKind = 'running' | 'stopped' | 'pending' | 'error' | 'online' | 'offline';

interface StatusBadgeProps {
    status: StatusKind;
    children?: ReactNode;
}

export default function StatusBadge({ status, children }: StatusBadgeProps) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span className="status-dot" data-status={status} />
            {children ? <span>{children}</span> : null}
        </span>
    );
}
