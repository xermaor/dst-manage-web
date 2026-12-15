import type { ReactNode } from 'react';
import styles from './StatusBadge.module.css';

export type StatusKind = 'running' | 'stopped' | 'pending' | 'error' | 'online' | 'offline';

interface StatusBadgeProps {
    status: StatusKind;
    children?: ReactNode;
}

export default function StatusBadge({ status, children }: StatusBadgeProps) {
    return (
        <span className={styles.badge}>
            <span className="status-dot" data-status={status} />
            {children ? <span>{children}</span> : null}
        </span>
    );
}
