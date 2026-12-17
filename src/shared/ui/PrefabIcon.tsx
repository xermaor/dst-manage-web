import { usePrefabEntry } from '../../entities/workbench/hooks';
import { prefabDisplayName } from '../../entities/workbench/helpers';
import { workbenchArtworkUrl } from '../../entities/workbench/api';
import styles from './PrefabIcon.module.css';

export interface PrefabIconProps {
    prefab?: string;
    size?: number;
    className?: string;
}

export default function PrefabIcon({ prefab, size = 20, className }: PrefabIconProps) {
    const entry = usePrefabEntry(prefab);
    if (!prefab) return null;
    const url = entry ? workbenchArtworkUrl(entry) : undefined;
    const initial = (entry?.nameZhCN || entry?.nameEn || prefab).slice(0, 1).toUpperCase();
    const title = entry ? prefabDisplayName(entry) : prefab;
    const classes = className ? `${styles.icon} ${className}` : styles.icon;
    return (
        <span className={classes} style={{ width: size, height: size }} title={title} aria-hidden={url ? undefined : true}>
            {url ? <img src={url} alt={title} loading="lazy" width={size} height={size} /> : initial}
        </span>
    );
}
