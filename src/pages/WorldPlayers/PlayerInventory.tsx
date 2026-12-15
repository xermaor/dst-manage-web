import { useState } from 'react';
import { Alert, Button, Card, Descriptions, Input, Select, Space, Table, Tag, Typography, type TableColumnsType } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { getLevels } from '../../api/validated/game';
import { getPlayerInventory, type PlayerInventoryParams } from '../../api/validated/playerInventory';
import type { InventoryItem, PlayerInventoryResult } from '../../lib/schemas';
import { getErrorText } from '../../lib/http';
import { useQuery } from '../../lib/query';
import styles from './PlayerInventory.module.css';

interface PlayerInventoryProps {
    active?: boolean;
}

function flattenContents(items: InventoryItem[] | undefined, depth = 0): { slot: string; prefab: string; name?: string; count?: number; depth: number }[] {
    if (!items?.length || depth > 4) return [];
    const rows: { slot: string; prefab: string; name?: string; count?: number; depth: number }[] = [];
    for (const item of items) {
        rows.push({ slot: item.slot, prefab: item.prefab, name: item.name, count: item.count, depth });
        if (item.contents?.length) rows.push(...flattenContents(item.contents, depth + 1));
    }
    return rows;
}

export default function PlayerInventory({ active = true }: PlayerInventoryProps) {
    const { t } = useTranslation();
    const [selectedLevel, setSelectedLevel] = useState('');
    const [kuId, setKuId] = useState('');
    const [session, setSession] = useState('');
    const [submitted, setSubmitted] = useState<PlayerInventoryParams | null>(null);
    const [requestSeq, setRequestSeq] = useState(0);

    const levelsQuery = useQuery({
        queryKey: ['playerInventory', 'levels'],
        queryFn: getLevels,
        enabled: active,
        staleTime: 60_000,
    });
    const levels = levelsQuery.data ?? [];
    const levelName = selectedLevel || levels[0]?.uuid || '';

    const inventoryQuery = useQuery({
        queryKey: ['playerInventory', 'result', submitted?.levelName, submitted?.kuId, submitted?.session, requestSeq],
        queryFn: () => submitted ? getPlayerInventory(submitted) : Promise.reject(new Error('missing params')),
        enabled: active && submitted !== null,
        staleTime: 0,
    });

    const handleQuery = () => {
        if (!levelName || !kuId.trim()) return;
        setSubmitted({
            levelName,
            kuId: kuId.trim(),
            session: session.trim() || undefined,
        });
        setRequestSeq((value) => value + 1);
    };

    const result: PlayerInventoryResult | undefined = inventoryQuery.data;
    const indentClasses = [styles.indent0, styles.indent1, styles.indent2, styles.indent3, styles.indent4];

    const itemColumns: TableColumnsType<{ slot: string; prefab: string; name?: string; count?: number; depth: number }> = [
        {
            title: t('player.inventory.slot'),
            dataIndex: 'slot',
            key: 'slot',
            width: 140,
            render: (slot: string, row) => (
                <span className={indentClasses[Math.min(row.depth, indentClasses.length - 1)]}>
                    {row.depth > 0 ? '↳ ' : ''}{slot || '—'}
                </span>
            ),
        },
        {
            title: t('player.inventory.item'),
            key: 'item',
            render: (_v, row) => (
                <Space>
                    <Typography.Text>{row.name || row.prefab}</Typography.Text>
                    {row.name && row.name !== row.prefab ? <Typography.Text type="secondary">{row.prefab}</Typography.Text> : null}
                </Space>
            ),
        },
        {
            title: t('player.inventory.count'),
            dataIndex: 'count',
            key: 'count',
            width: 90,
            render: (count?: number) => (count === undefined ? '1' : String(count)),
        },
    ];

    return (
        <Space orientation="vertical" size="middle" className={styles.container}>
            <Space wrap>
                <Select
                    className={styles.levelSelect}
                    value={levelName || undefined}
                    loading={levelsQuery.loading}
                    onChange={setSelectedLevel}
                    options={levels.map((level) => ({
                        value: level.uuid,
                        label: level.levelName || level.uuid,
                    }))}
                />
                <Input
                    className={styles.kuIdInput}
                    value={kuId}
                    onChange={(event) => setKuId(event.target.value)}
                    placeholder={t('player.inventory.kuId.placeholder')}
                />
                <Input
                    className={styles.sessionInput}
                    value={session}
                    onChange={(event) => setSession(event.target.value)}
                    placeholder={t('player.inventory.session.placeholder')}
                />
                <Button type="primary" loading={inventoryQuery.loading} disabled={!levelName || !kuId.trim()} onClick={handleQuery}>
                    {t('player.inventory.query')}
                </Button>
                <Button
                    icon={<ReloadOutlined />}
                    disabled={!submitted}
                    loading={inventoryQuery.loading}
                    onClick={() => void inventoryQuery.refetch()}
                >
                    {t('panel.refresh')}
                </Button>
            </Space>
            {inventoryQuery.error ? (
                <Alert
                    type="error"
                    showIcon
                    title={t('player.inventory.error')}
                    description={getErrorText(inventoryQuery.error)}
                />
            ) : null}
            {!submitted && !inventoryQuery.error ? (
                <Alert type="info" showIcon title={t('player.inventory.desc')} />
            ) : null}
            {result ? (
                <>
                    {result.partial ? <Alert type="warning" showIcon title={t('player.inventory.partial')} /> : null}
                    {result.warnings.length > 0 ? (
                        <Alert
                            type="warning"
                            showIcon
                            title={t('player.inventory.warnings')}
                            description={<Space orientation="vertical">{result.warnings.map((w) => <span key={w}>• {w}</span>)}</Space>}
                        />
                    ) : null}
                    <Card>
                        <Descriptions bordered size="small" column={2}>
                            <Descriptions.Item label={t('player.inventory.character')}>
                                {result.character || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('player.inventory.capturedAt')}>
                                {result.capturedAt || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('player.inventory.sessionId')}>
                                {result.sessionId || '—'}
                            </Descriptions.Item>
                            <Descriptions.Item label={t('player.inventory.source')}>
                                <Space>
                                    <Tag>{result.source || '—'}</Tag>
                                    {result.partial ? <Tag color="warning">{t('player.inventory.partialTag')}</Tag> : null}
                                </Space>
                            </Descriptions.Item>
                        </Descriptions>
                    </Card>
                    {result.activeItem ? (
                        <Card title={t('player.inventory.activeItem')} size="small">
                            <Table
                                size="small"
                                pagination={false}
                                rowKey={(row) => `active-${row.slot}-${row.prefab}`}
                                columns={itemColumns}
                                dataSource={[{ slot: result.activeItem.slot, prefab: result.activeItem.prefab, name: result.activeItem.name, count: result.activeItem.count, depth: 0 }]}
                            />
                        </Card>
                    ) : null}
                    <Card title={t('player.inventory.equipment')} size="small">
                        <Table
                            size="small"
                            pagination={false}
                            rowKey={(row, index) => `eq-${index}-${row.slot}-${row.prefab}`}
                            columns={itemColumns}
                            dataSource={flattenContents(result.equipment)}
                            locale={{ emptyText: t('player.inventory.empty') }}
                        />
                    </Card>
                    <Card title={t('player.inventory.inventory')} size="small">
                        <Table
                            size="small"
                            pagination={false}
                            rowKey={(row, index) => `inv-${index}-${row.slot}-${row.prefab}`}
                            columns={itemColumns}
                            dataSource={flattenContents(result.inventory)}
                            locale={{ emptyText: t('player.inventory.empty') }}
                        />
                    </Card>
                </>
            ) : null}
        </Space>
    );
}
