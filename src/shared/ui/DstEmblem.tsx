import type { CSSProperties } from 'react';

export interface DstEmblemProps {
    size?: number;
    className?: string;
    style?: CSSProperties;
}

/** Compass-star and ember emblem used as the panel's game mark. */
export default function DstEmblem({ size = 28, className, style }: DstEmblemProps) {
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 32 32"
            fill="none"
            style={style}
            aria-hidden="true"
            focusable="false"
        >
            <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
            <path d="M16 3.5l2.8 9.7L28.5 16l-9.7 2.8L16 28.5l-2.8-9.7L3.5 16l9.7-2.8Z" fill="currentColor" />
            <circle cx="16" cy="15.5" r="2.5" fill="var(--game-night, #223047)" />
            <path d="M16 18.5c-2.3 2-2.2 5 0 7.5 2.2-2.5 2.3-5.5 0-7.5Z" fill="var(--game-ember, #d96c2f)" />
            <path d="M16 21.3c-1.2 1.1-1.1 2.6 0 4 1.1-1.4 1.2-2.9 0-4Z" fill="var(--game-dawn, #e6b55a)" />
        </svg>
    );
}
