import { useTranslation } from 'react-i18next';
import { useRealtime, type RealtimeConnectionState } from '../../app/providers/RealtimeProvider';
import styles from './ConnectionIndicator.module.css';

export default function ConnectionIndicator({ className }: { className?: string }) {
    const { connectionState } = useRealtime();
    const { t } = useTranslation();

    const labels: Record<RealtimeConnectionState, string> = {
        connected: t('connection.connected'),
        reconnecting: t('connection.reconnecting'),
        degraded: t('connection.degraded'),
        idle: t('connection.idle'),
    };

    const label = labels[connectionState];

    return (
        <span
            className={`${styles.indicator} ${className ?? ''}`}
            data-state={connectionState}
            role="status"
            aria-live="polite"
            title={label}
        >
            <span className={styles.dot} data-state={connectionState} aria-hidden="true" />
            <span className={styles.label}>{label}</span>
        </span>
    );
}
