import type { ReactNode } from 'react';
import styles from './PageShell.module.css';

interface PageShellProps {
    children: ReactNode;
    maxWidth?: 'narrow' | 'default' | 'wide' | 'fluid';
    className?: string;
}

const widthClasses: Record<NonNullable<PageShellProps['maxWidth']>, string> = {
    narrow: styles.narrow,
    default: styles.defaultWidth,
    wide: styles.wide,
    fluid: styles.fluid,
};

export default function PageShell({
    children,
    maxWidth = 'default',
    className,
}: PageShellProps) {
    return (
        <div className={`${styles.shell} ${widthClasses[maxWidth]} ${className ?? ''}`}>
            {children}
        </div>
    );
}
