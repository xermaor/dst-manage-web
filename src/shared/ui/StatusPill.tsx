import { tr } from "../i18n/tr.ts";
import type { ReactNode } from 'react';
import styles from './StatusPill.module.css';
export type StatusPillTone = 'running' | 'pending' | 'stopped' | 'error' | 'success' | 'warning' | 'cancelled' | 'unknown';
const DEFAULT_LABELS: Record<StatusPillTone, string> = {
    running: tr("\u8FD0\u884C\u4E2D"),
    pending: tr("\u5904\u7406\u4E2D"),
    stopped: tr("\u5DF2\u505C\u6B62"),
    error: tr("\u5F02\u5E38"),
    success: tr("\u6210\u529F"),
    warning: tr("\u8B66\u544A"),
    cancelled: tr("\u5DF2\u53D6\u6D88"),
    unknown: tr("\u672A\u77E5"),
};
const PULSE_TONES: Record<StatusPillTone, boolean> = {
    running: true,
    pending: true,
    stopped: false,
    error: false,
    success: false,
    warning: false,
    cancelled: false,
    unknown: false,
};
export interface StatusPillProps {
    status: StatusPillTone;
    children?: ReactNode;
    className?: string;
}
export default function StatusPill({ status, children, className }: StatusPillProps) {
    return (<span className={`${styles.pill} ${className ?? ''}`} data-status={status}>
            <span className={`${styles.dot} ${PULSE_TONES[status] ? styles.pulse : ''}`} data-status={status} aria-hidden="true"/>
            <span className={styles.label}>{children ?? DEFAULT_LABELS[status]}</span>
        </span>);
}
