import { Button } from 'antd';
import { message } from '../../../lib/feedback';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createBackup } from '../../../api/validated/backup';
import { getErrorText } from '../../../lib/http';
import styles from './index.module.css';

interface CreateBackUpBtnProps {
    block?: boolean;
}

export default function CreateBackUpBtn({ block }: CreateBackUpBtnProps) {
    const { t } = useTranslation();
    const [pending, setPending] = useState(false);

    const onClick = async () => {
        setPending(true);
        try {
            await createBackup();
            message.success(t('panel.backup.success'));
        } catch (error) {
            message.error(getErrorText(error, t('panel.backup.error')));
        } finally {
            setPending(false);
        }
    };

    return (
        <Button block={block} type="primary" loading={pending} className={styles.actionButton} onClick={() => void onClick()}>
            {t('panel.backup.create')}
        </Button>
    );
}
