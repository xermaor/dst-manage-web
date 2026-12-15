import type { ReactNode } from 'react';

interface PageShellProps {
    children: ReactNode;
    maxWidth?: 'narrow' | 'default' | 'wide' | 'fluid';
    className?: string;
}

const widthMap: Record<NonNullable<PageShellProps['maxWidth']>, number> = {
    narrow: 960,
    default: 1280,
    wide: 1480,
    fluid: 0,
};

export default function PageShell({
    children,
    maxWidth = 'default',
    className,
}: PageShellProps) {
    return (
        <div
            className={className}
            style={{
                width: '100%',
                maxWidth: widthMap[maxWidth] || undefined,
                margin: maxWidth === 'fluid' ? 0 : '0 auto',
                minWidth: 0,
            }}
        >
            {children}
        </div>
    );
}
