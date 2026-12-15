import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Alert,
    Button,
    Card,
    Input,
    Select,
    Space,
    Table,
    Tag,
    Typography,
    type TableColumnsType,
} from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { getModCatalog, installCatalogMod } from '../../../api/validated/modCatalog';
import { updateMod } from '../../../api/validated/mod';
import type { ModCatalogEntry } from '../../../lib/schemas/modCatalog';
import { getErrorText } from '../../../lib/http';
import { message } from '../../../lib/feedback';
import styles from './index.module.css';

interface ModCatalogProps {
    onInstalled?: () => void | Promise<void>;
}

export default function ModCatalog({ onInstalled }: ModCatalogProps) {
    const { t, i18n } = useTranslation();
    const [entries, setEntries] = useState<ModCatalogEntry[]>([]);
    const [warnings, setWarnings] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [installing, setInstalling] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');

    const load = useCallback(async (refresh = false, showLoading = false) => {
        if (showLoading) setLoading(true);
        try {
            const result = await getModCatalog(refresh);
            setEntries(result.entries);
            setWarnings(result.warnings ?? []);
            setError(null);
        } catch (err) {
            setError(getErrorText(err, t('mod.catalog.error')));
        } finally {
            if (showLoading) setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (!cancelled) void load(false, true);
        });
        return () => {
            cancelled = true;
        };
    }, [load]);

    const categories = useMemo(
        () => Array.from(new Set(entries.map((entry) => entry.category).filter(Boolean))).sort(),
        [entries],
    );

    const filtered = useMemo(() => {
        const keyword = search.trim().toLowerCase();
        return entries.filter((entry) => {
            if (category && entry.category !== category) return false;
            if (!keyword) return true;
            return [entry.name, entry.modId, entry.description, entry.category, ...(entry.tags ?? [])]
                .some((value) => value.toLowerCase().includes(keyword));
        });
    }, [entries, search, category]);

    const handleInstall = async (entry: ModCatalogEntry) => {
        setInstalling(entry.modId);
        try {
            if (entry.installed && entry.updateAvailable) {
                await updateMod(i18n.language, entry.modId);
                message.success(t('mod.catalog.updateOk'));
            } else {
                const result = await installCatalogMod(entry.modId, i18n.language);
                message.success(t('mod.catalog.installOk', { name: result.name || entry.name }));
            }
            await load(false);
            await onInstalled?.();
        } catch (err) {
            message.error(getErrorText(err, t('mod.catalog.actionError')));
        } finally {
            setInstalling(null);
        }
    };

    const columns: TableColumnsType<ModCatalogEntry> = [
        {
            title: t('mod.catalog.column.name'),
            key: 'name',
            render: (_value, entry) => (
                <Space orientation="vertical" size={0}>
                    <Typography.Text strong>{entry.name}</Typography.Text>
                    <Typography.Text type="secondary">{entry.modId}</Typography.Text>
                </Space>
            ),
        },
        {
            title: t('mod.catalog.column.category'),
            dataIndex: 'category',
            key: 'category',
            width: 130,
            render: (value: string) => (value ? <Tag>{value}</Tag> : '—'),
        },
        {
            title: t('mod.catalog.column.description'),
            key: 'description',
            render: (_value, entry) => (
                <Space orientation="vertical" size={4}>
                    <Typography.Text>{entry.description || '—'}</Typography.Text>
                    {entry.tags?.length ? (
                        <Space wrap size={4}>
                            {entry.tags.map((tag) => <Tag key={tag}>{tag}</Tag>)}
                        </Space>
                    ) : null}
                </Space>
            ),
        },
        {
            title: t('mod.catalog.column.status'),
            key: 'status',
            width: 170,
            render: (_value, entry) => (
                <Space wrap size={4}>
                    {entry.installed ? <Tag color="success">{t('mod.catalog.installed')}</Tag> : null}
                    {entry.updateAvailable ? <Tag color="warning">{t('mod.update')}</Tag> : null}
                    <Tag>{entry.source === 'remote' ? t('mod.catalog.remote') : t('mod.catalog.builtin')}</Tag>
                </Space>
            ),
        },
        {
            title: t('mod.catalog.column.actions'),
            key: 'actions',
            width: 130,
            render: (_value, entry) => (
                <Button
                    size="small"
                    type={entry.installed && !entry.updateAvailable ? 'default' : 'primary'}
                    disabled={entry.installed && !entry.updateAvailable}
                    loading={installing === entry.modId}
                    onClick={() => void handleInstall(entry)}
                >
                    {entry.installed
                        ? (entry.updateAvailable ? t('mod.catalog.update') : t('mod.catalog.installed'))
                        : t('mod.catalog.install')}
                </Button>
            ),
        },
    ];

    return (
        <Space orientation="vertical" size="middle" className={styles.container}>
            <Space wrap className={styles.toolbar}>
                <Space wrap>
                    <Input.Search
                        allowClear
                        className={styles.searchInput}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder={t('mod.catalog.searchPlaceholder')}
                    />
                    <Select
                        allowClear
                        className={styles.categorySelect}
                        value={category || undefined}
                        placeholder={t('mod.catalog.categoryPlaceholder')}
                        onChange={(value) => setCategory(value ?? '')}
                        options={categories.map((item) => ({ value: item, label: item }))}
                    />
                </Space>
                <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(true, true)}>
                    {t('mod.catalog.refresh')}
                </Button>
            </Space>
            {error ? <Alert type="error" showIcon title={error} /> : null}
            {warnings.map((warning) => <Alert key={warning} type="warning" showIcon title={warning} />)}
            <Card styles={{ body: { padding: 0 } }}>
                <Table<ModCatalogEntry>
                    rowKey={(entry) => entry.modId}
                    columns={columns}
                    dataSource={filtered}
                    loading={loading}
                    pagination={{ pageSize: 10, showSizeChanger: false }}
                    locale={{ emptyText: t('mod.catalog.empty') }}
                    scroll={{ x: 900 }}
                />
            </Card>
        </Space>
    );
}
