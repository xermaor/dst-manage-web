import { useId, useMemo } from 'react';

export interface SparklineProps {
    points: readonly number[];
    width?: number;
    height?: number;
    label?: string;
    className?: string;
}

export default function Sparkline({
    points,
    width = 160,
    height = 44,
    label,
    className,
}: SparklineProps) {
    const titleId = useId();
    const polyline = useMemo(() => {
        if (points.length === 0) return '';
        const finite = points.map((value) => (Number.isFinite(value) ? value : 0));
        let min = Math.min(...finite);
        let max = Math.max(...finite);
        if (min === max) {
            const delta = Math.abs(min) > 0 ? Math.abs(min) * 0.1 : 1;
            min -= delta;
            max += delta;
        }
        const pad = 2;
        const innerWidth = Math.max(1, width - pad * 2);
        const innerHeight = Math.max(1, height - pad * 2);
        if (finite.length === 1) {
            const y = pad + (1 - (finite[0] - min) / (max - min)) * innerHeight;
            return `${pad},${y} ${width - pad},${y}`;
        }
        return finite
            .map((value, index) => {
                const x = pad + (index / (finite.length - 1)) * innerWidth;
                const y = pad + (1 - (value - min) / (max - min)) * innerHeight;
                return `${x.toFixed(2)},${y.toFixed(2)}`;
            })
            .join(' ');
    }, [points, width, height]);

    if (points.length === 0) {
        return <div className={className} aria-hidden="true" />;
    }

    return (
        <svg
            className={className}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            role="img"
            aria-labelledby={label ? titleId : undefined}
            aria-hidden={label ? undefined : true}
        >
            {label ? <title id={titleId}>{label}</title> : null}
            <polyline
                points={polyline}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}
