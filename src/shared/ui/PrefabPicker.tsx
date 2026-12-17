import { useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AutoComplete, Spin, Typography, type AutoCompleteProps } from 'antd';
import { fetchWorkbenchCatalog, workbenchArtworkUrl, workbenchKeys } from '../../entities/workbench/api';
import { filterPrefabs, prefabDisplayName, prefabTypeLabel } from '../../entities/workbench/helpers';
import type { WorkbenchPrefab } from '../../entities/workbench/schemas';
import { tr } from '../i18n/tr';
import styles from './PrefabPicker.module.css';

interface PrefabOption {
    value: string;
    label: ReactNode;
    prefab: WorkbenchPrefab;
}

export interface PrefabPickerProps {
    id?: string;
    value?: string;
    onChange?: (value: string) => void;
    status?: 'error' | 'warning';
    disabled?: boolean;
    allowClear?: boolean;
    placeholder?: string;
    ariaLabel?: string;
    types?: readonly string[];
}

function PrefabIcon({ item, size = 28 }: { item: WorkbenchPrefab; size?: number }) {
    const url = workbenchArtworkUrl(item);
    const initial = (item.nameZhCN || item.nameEn || item.id).slice(0, 1).toUpperCase();
    return (
        <span className={styles.icon} style={{ width: size, height: size }}>
            {url ? <img src={url} alt="" loading="lazy" /> : initial}
        </span>
    );
}

function renderOption(item: WorkbenchPrefab): ReactNode {
    const zh = item.nameZhCN.trim() || item.nameEn.trim() || item.id;
    const en = item.nameEn.trim() && item.nameEn.trim().toLowerCase() !== zh.toLowerCase() ? item.nameEn.trim() : '';
    const typeLabel = prefabTypeLabel(item.type);
    return (
        <div className={styles.option}>
            <PrefabIcon item={item} />
            <span className={styles.names}>
                <span className={styles.nameLine}>
                    <span className={styles.zh}>{zh}</span>
                    {en ? <span className={styles.en}>{en}</span> : null}
                </span>
                <span className={styles.id}>{item.id}</span>
            </span>
            {typeLabel ? <span className={styles.type}>{typeLabel}</span> : null}
        </div>
    );
}

export default function PrefabPicker({
    id,
    value,
    onChange,
    status,
    disabled,
    allowClear = true,
    placeholder,
    ariaLabel,
    types,
}: PrefabPickerProps) {
    const [search, setSearch] = useState('');
    const catalogQuery = useQuery({
        queryKey: workbenchKeys.catalog,
        queryFn: ({ signal }) => fetchWorkbenchCatalog(signal),
        staleTime: Infinity,
        retry: false,
    });
    const items = useMemo(() => catalogQuery.data?.items ?? [], [catalogQuery.data]);
    const current = (value ?? '').trim();
    const typesKey = types ? types.join(',') : '';

    const options = useMemo<PrefabOption[]>(() => {
        const allowed = typesKey ? typesKey.split(',') : undefined;
        const matched = filterPrefabs(items, search, allowed);
        const limit = search.trim() ? 100 : 80;
        return matched.slice(0, limit).map((item) => ({
            value: item.id,
            label: renderOption(item),
            prefab: item,
        }));
    }, [items, search, typesKey]);

    const selected = useMemo(() => items.find((item) => item.id === current), [items, current]);
    const handleSearch = (text: string) => setSearch(text);
    const handleSelect: AutoCompleteProps<string, PrefabOption>['onSelect'] = () => setSearch('');

    return (
        <div className={styles.root}>
            <AutoComplete<string, PrefabOption>
                id={id}
                className={styles.combo}
                value={value ?? ''}
                options={options}
                disabled={disabled}
                status={status}
                allowClear={allowClear}
                placeholder={placeholder ?? tr('搜索名称或输入 prefab，如 树枝 / twigs')}
                aria-label={ariaLabel}
                showSearch={{ filterOption: false, onSearch: handleSearch }}
                onSelect={handleSelect}
                onOpenChange={(open) => {
                    if (!open) setSearch('');
                }}
                onChange={(next) => onChange?.(next ?? '')}
                notFoundContent={
                    catalogQuery.isLoading ? (
                        <Spin size="small" />
                    ) : (
                        <Typography.Text type="secondary">{tr('没有匹配的条目，可直接输入 prefab')}</Typography.Text>
                    )
                }
            />
            {selected ? (
                <div className={styles.selected}>
                    <PrefabIcon item={selected} size={24} />
                    <span className={styles.selectedText}>
                        <span className={styles.selectedName}>{prefabDisplayName(selected)}</span>
                        <span className={styles.selectedMeta}>
                            <code>{selected.id}</code>
                            {prefabTypeLabel(selected.type) ? <span>{prefabTypeLabel(selected.type)}</span> : null}
                        </span>
                    </span>
                </div>
            ) : null}
            {current && !selected && catalogQuery.isSuccess && !search.trim() ? (
                <Typography.Text type="secondary" className={styles.hint}>
                    {tr('目录中未找到该 prefab，仍按手动输入提交')}
                </Typography.Text>
            ) : null}
            {catalogQuery.isError ? (
                <Typography.Text type="secondary" className={styles.hint}>
                    {tr('物品目录加载失败，仍可手动输入 prefab')}
                </Typography.Text>
            ) : null}
        </div>
    );
}
