import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import styles from './NotFoundPage.module.css';

export default function NotFoundPage() {
    const navigate = useNavigate();
    const { t } = useTranslation();

    return (
        <div className={styles.page}>
            <Result
                status="404"
                title="404"
                subTitle={t('page404.desc')}
                extra={
                    <Button type="primary" onClick={() => navigate('/dashboard', { replace: true })}>
                        {t('page404.back')}
                    </Button>
                }
            />
        </div>
    );
}
