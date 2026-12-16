import { Alert } from 'antd';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './VersionNotice.module.css';

export default function VersionNotice() {
    const { t } = useTranslation();
    const [backend, setBackend] = useState<string | null>(null);

    useEffect(() => {
        let pending: AbortController | undefined;
        let active = true;

        async function check() {
            if (pending) return;
            const controller = new AbortController();
            pending = controller;
            const timeout = window.setTimeout(() => controller.abort(), 5000);
            try {
                const response = await fetch('/api/v2/system/version', { cache: 'no-store', signal: controller.signal });
                if (response.status === 404) {
                    if (active) setBackend('');
                    return;
                }
                if (!response.ok) return;
                const body = await response.json();
                const version = body?.data?.version;
                if (active && typeof version === 'string' && version.length > 0) setBackend(version);
            } catch {
                // Keep the last confirmed version during temporary network failures.
            } finally {
                window.clearTimeout(timeout);
                pending = undefined;
            }
        }

        void check();
        const timer = window.setInterval(check, 60000);
        return () => {
            active = false;
            window.clearInterval(timer);
            pending?.abort();
        };
    }, []);

    if (backend === null || backend === __APP_VERSION__) return null;
    return <Alert type="warning" showIcon role="alert"
        className={styles.alert}
        title={t(backend ? 'version.mismatch' : 'version.missing', { frontend: __APP_VERSION__, backend })}
    />;
}
