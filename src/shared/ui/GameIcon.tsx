import type { CSSProperties } from 'react';
import { usePrefabEntry } from '../../entities/workbench/hooks';
import { prefabDisplayName } from '../../entities/workbench/helpers';
import { workbenchArtworkUrl } from '../../entities/workbench/api';
import GameGlyph, { type GameGlyphName } from './GameGlyph';
import styles from './GameIcon.module.css';

export interface GameIconProps {
    glyph: GameGlyphName;
    artwork?: string;
    size?: number;
    className?: string;
    title?: string;
    style?: CSSProperties;
}

/**
 * Prefers the in-game artwork pack icon for a prefab (for example
 * icon_health / icon_wetness) and falls back to the built-in vector glyph
 * when no pack or artwork entry is available.
 */
export default function GameIcon({ glyph, artwork, size = 18, className, title, style }: GameIconProps) {
    const entry = usePrefabEntry(artwork);
    const url = entry ? workbenchArtworkUrl(entry) : undefined;
    const label = title ?? (entry ? prefabDisplayName(entry) : artwork);
    if (url) {
        return (
            <img
                src={url}
                alt={label ?? ''}
                title={label}
                width={size}
                height={size}
                loading="lazy"
                className={className ? `${styles.artwork} ${className}` : styles.artwork}
                style={style}
            />
        );
    }
    return <GameGlyph name={glyph} size={size} className={className} title={label} style={style} />;
}
