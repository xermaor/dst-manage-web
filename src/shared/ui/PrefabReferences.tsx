import { useMemo } from 'react';
import { Space } from 'antd';
import { extractQuotedPrefabIds } from '../../entities/workbench/helpers';
import { usePrefabIndex } from '../../entities/workbench/hooks';
import PrefabTag from './PrefabTag';
import styles from './PrefabIcon.module.css';

export interface PrefabReferencesProps {
    text?: string;
    limit?: number;
}

export default function PrefabReferences({ text, limit = 8 }: PrefabReferencesProps) {
    const ids = useMemo(() => extractQuotedPrefabIds(text ?? ''), [text]);
    const index = usePrefabIndex();
    const known = ids.filter((id) => index.has(id)).slice(0, limit);
    if (known.length === 0) return null;
    return (
        <Space size={4} wrap className={styles.references}>
            {known.map((id) => (
                <PrefabTag key={id} prefab={id} color="blue" />
            ))}
        </Space>
    );
}
