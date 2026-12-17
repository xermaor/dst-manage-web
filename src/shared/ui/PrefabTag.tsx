import type { ReactNode } from 'react';
import { Tag } from 'antd';
import { usePrefabEntry } from '../../entities/workbench/hooks';
import PrefabIcon from './PrefabIcon';
import styles from './PrefabIcon.module.css';

export interface PrefabTagProps {
    prefab?: string;
    label?: ReactNode;
    prefix?: ReactNode;
    color?: string;
    showIcon?: boolean;
}

export default function PrefabTag({ prefab, label, prefix, color, showIcon = true }: PrefabTagProps) {
    const entry = usePrefabEntry(prefab);
    if (!prefab) {
        return label ? <Tag color={color}>{label}</Tag> : null;
    }
    const text = label ?? (entry?.nameZhCN || entry?.nameEn || prefab);
    return (
        <Tag color={color} title={prefab} className={styles.tag}>
            {showIcon ? <PrefabIcon prefab={prefab} size={14} /> : null}
            <span className={styles.tagText}>
                {prefix}
                {text}
            </span>
        </Tag>
    );
}
