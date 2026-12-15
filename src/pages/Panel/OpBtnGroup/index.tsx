import { Button, Col, Popconfirm, Row, Tooltip } from 'antd';
import { message } from '../../../lib/feedback';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { repairModDownload, updateGame } from '../../../api/validated/game';
import { getErrorText } from '../../../lib/http';
import CreateBackUpBtn from './CreateBackUpBtn';
import ArchiveList from './ArchiveList';
import DstMapReviewer from './DstMapReviewer';
import styles from './index.module.css';

export default function OpBtnGroup() {
    const [updatePending, setUpdatePending] = useState(false);
    const [repairPending, setRepairPending] = useState(false);
    const { t } = useTranslation();

    const repair = async () => {
        setRepairPending(true);
        try {
            await repairModDownload();
            message.success(t('panel.repairModDownload.success'));
        } catch (error) {
            message.error(getErrorText(error, t('panel.repairModDownload.error')));
        } finally {
            setRepairPending(false);
        }
    };

    const runUpdate = async (isDelete: boolean) => {
        setUpdatePending(true);
        message.info(t('panel.updating.game'));
        try {
            await updateGame(isDelete);
            message.success(t('panel.update.success'));
        } catch (error) {
            message.warning(getErrorText(error, t('panel.update.error')));
        } finally {
            setUpdatePending(false);
        }
    };

    return (
        <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={8} xl={6}>
                <Popconfirm
                    title={t('panel.updateGame.confirm.title')}
                    description={t('panel.updateGame.confirm.desc')}
                    okText={t('panel.updateGame.deleteAndUpdate')}
                    cancelText={t('panel.updateGame.updateOnly')}
                    okButtonProps={{ danger: true }}
                    onConfirm={() => void runUpdate(true)}
                    onCancel={() => void runUpdate(false)}
                >
                    <Button block type="primary" loading={updatePending} disabled={repairPending} className={styles.actionButton}>
                        {t('panel.updateGame')}
                    </Button>
                </Popconfirm>
            </Col>
            <Col xs={24} sm={12} lg={8} xl={6}>
                <Tooltip title={t('panel.repairModDownload.tip')}>
                    <Button block loading={repairPending} disabled={updatePending} className={styles.actionButton} onClick={() => void repair()}>
                        {t('panel.repairModDownload')}
                    </Button>
                </Tooltip>
            </Col>
            <Col xs={24} sm={12} lg={8} xl={6}>
                <CreateBackUpBtn block />
            </Col>
            <Col xs={24} sm={12} lg={8} xl={6}>
                <ArchiveList block />
            </Col>
            <Col xs={24} sm={12} lg={8} xl={6}>
                <DstMapReviewer block />
            </Col>
        </Row>
    );
}
