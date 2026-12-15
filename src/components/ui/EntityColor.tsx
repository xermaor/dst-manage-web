import { useCallback, type ReactNode } from 'react';

interface EntityColorProps {
    color: string;
    className?: string;
    children: ReactNode;
}

/**
 * Binds a runtime-provided colour to a CSS custom property so colour tokens
 * stay in CSS modules instead of JSX inline styles.
 */
export default function EntityColor({ color, className, children }: EntityColorProps) {
    const setNode = useCallback((node: HTMLDivElement | null) => {
        if (node) node.style.setProperty('--entity-color', color);
    }, [color]);
    return <div ref={setNode} className={className}>{children}</div>;
}
