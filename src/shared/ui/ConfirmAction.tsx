import { useState, type ReactNode } from 'react';
import { Alert, Input, Modal, Space, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import styles from './ConfirmAction.module.css';

export type ConfirmRisk = 'low' | 'medium' | 'high';

export interface ConfirmActionProps {
    open: boolean;
    risk: ConfirmRisk;
    title: ReactNode;
    description?: ReactNode;
    impact?: ReactNode;
    confirmText?: string;
    okText?: string;
    cancelText?: string;
    onCancel: () => void;
    onConfirm: () => Promise<unknown> | unknown;
    onSuccess?: () => void;
}

export default function ConfirmAction({
    open,
    risk,
    title,
    description,
    impact,
    confirmText,
    okText,
    cancelText,
    onCancel,
    onConfirm,
    onSuccess,
}: ConfirmActionProps) {
    const { t } = useTranslation();
    const [typed, setTyped] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorText, setErrorText] = useState<string | null>(null);

    const requiresTyping = risk === 'high';
    const expected = (confirmText ?? '').trim();
    const typingSatisfied = !requiresTyping || (expected.length > 0 && typed.trim() === expected);

    const handleConfirm = async () => {
        if (!typingSatisfied || submitting) return;
        setSubmitting(true);
        setErrorText(null);
        try {
            await onConfirm();
            setTyped('');
            onSuccess?.();
        } catch (error) {
            // Keep the dialog open with its context so the user can retry or cancel.
            setErrorText(error instanceof Error ? error.message || t('state.error') : String(error));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            open={open}
            title={title}
            onOk={() => void handleConfirm()}
            onCancel={onCancel}
            okText={okText ?? t('common.confirm')}
            cancelText={cancelText ?? t('common.cancel')}
            confirmLoading={submitting}
            cancelButtonProps={{ disabled: submitting }}
            maskClosable={!submitting}
            closable={!submitting}
            okButtonProps={{
                danger: risk !== 'low',
                disabled: !typingSatisfied,
            }}
            afterClose={() => {
                setTyped('');
                setErrorText(null);
            }}
            destroyOnHidden
        >
            <Space orientation="vertical" size={12} className={styles.body}>
                <Typography.Text
                    className={styles.riskLabel}
                    data-risk={risk}
                >
                    {t(`confirm.risk.${risk}`)}
                </Typography.Text>
                {description ? <div className={styles.description}>{description}</div> : null}
                {impact ? (
                    <Alert
                        type={risk === 'low' ? 'info' : 'warning'}
                        showIcon
                        title={impact}
                    />
                ) : null}
                {requiresTyping ? (
                    <div className={styles.typing}>
                        <Typography.Text>
                            {t('confirm.high.placeholder', { text: expected || confirmText || '' })}
                        </Typography.Text>
                        <Input
                            value={typed}
                            onChange={(event) => setTyped(event.target.value)}
                            disabled={submitting}
                            aria-label={t('confirm.high.placeholder', { text: expected || confirmText || '' })}
                            status={typed.length > 0 && !typingSatisfied ? 'error' : undefined}
                        />
                        {typed.length > 0 && !typingSatisfied ? (
                            <Typography.Text type="danger">{t('confirm.high.mismatch')}</Typography.Text>
                        ) : null}
                    </div>
                ) : null}
                {errorText ? <Alert type="error" showIcon title={errorText} /> : null}
            </Space>
        </Modal>
    );
}
