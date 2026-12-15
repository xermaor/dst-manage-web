import { useState, type ReactNode } from 'react';
import { Button, type ButtonProps } from 'antd';
import { message } from '../../lib/feedback';

interface AsyncButtonProps extends Omit<ButtonProps, 'onClick'> {
    onClick?: () => Promise<unknown> | unknown;
    successMessage?: string;
    errorMessage?: string;
    onSuccess?: () => void;
    children?: ReactNode;
}

export default function AsyncButton({
    onClick,
    successMessage,
    errorMessage = '操作失败',
    onSuccess,
    disabled,
    loading: externalLoading,
    children,
    ...rest
}: AsyncButtonProps) {
    const [pending, setPending] = useState(false);
    const loading = Boolean(externalLoading) || pending;

    const handleClick = async () => {
        if (!onClick || loading) return;
        setPending(true);
        try {
            await onClick();
            if (successMessage) message.success(successMessage);
            onSuccess?.();
        } catch (error) {
            const text = error instanceof Error ? error.message : String(error);
            message.error(text || errorMessage);
        } finally {
            setPending(false);
        }
    };

    return (
        <Button
            {...rest}
            disabled={disabled || loading}
            loading={loading}
            onClick={() => void handleClick()}
        >
            {children}
        </Button>
    );
}
