import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Modal, Skeleton, Switch, Table, Tag, Tooltip, type TableColumnsType } from 'antd';
import { message } from '../../../lib/feedback';
import { DeleteOutlined, PlayCircleOutlined, PoweroffOutlined } from '@ant-design/icons';
import PageShell from '../../../components/ui/PageShell';
import { ErrorState } from '../../../components/ui/StateView';
import { getErrorText } from '../../../lib/http';
import { useQuery } from '../../../lib/query';
import {
    cleanLevel,
    getLevelStatuses,
    setAllLevelsEnabled,
    setLevelEnabled,
} from '../../../api/validated/game';
import { useLevelsStore, type Level } from '../../../store/useLevelsStore';
import type { LevelStatus } from '../../../lib/schemas';
import styles from './index.module.css';

type PendingAction = 'starting' | 'stopping';

export default function GameLevels() {
    const { t } = useTranslation();
    const setLevels = useLevelsStore((state) => state.setLevels);
    const [modal, modalContext] = Modal.useModal();
    const [pending, setPending] = useState<Record<string, PendingAction | undefined>>({});
    const [bulkPending, setBulkPending] = useState(false);

    const statusQuery = useQuery({
        queryKey: ['panel', 'levels', 'status'],
        queryFn: getLevelStatuses,
        staleTime: 0,
        refetchInterval: 3000,
        onError: (error) => {
            message.error(getErrorText(error, t('panel.refreshLevelStatus.error')));
        },
    });

    const levels = statusQuery.data ?? [];

    useEffect(() => {
        if (!statusQuery.data) return;
        const mapped: Level[] = statusQuery.data.map((level) => ({
            key: level.uuid,
            uuid: level.uuid,
            levelName: level.levelName,
            status: level.status,
            leveldataoverride: level.leveldataoverride ?? undefined,
            modoverrides: level.modoverrides ?? undefined,
            ps: level.ps,
            Ps: level.Ps,
            location: level.isMaster ? 'master' : undefined,
        }));
        setLevels(mapped);
    }, [statusQuery.data, setLevels]);

    const setPendingAction = (uuid: string, action: PendingAction | null) => {
        setPending((prev) => {
            const next = { ...prev };
            if (action) next[uuid] = action;
            else delete next[uuid];
            return next;
        });
    };

    const waitForStatus = async (uuid: string, expected: boolean): Promise<boolean> => {
        for (let attempt = 0; attempt < 12; attempt += 1) {
            const data = await getLevelStatuses();
            const target = data.find((item) => item.uuid === uuid);
            if (target?.status === expected) return true;
            const { promise, resolve } = Promise.withResolvers<void>();
            window.setTimeout(resolve, 1000);
            await promise;
        }
        return false;
    };

    const toggleLevel = async (level: LevelStatus, checked: boolean) => {
        const action: PendingAction = checked ? 'starting' : 'stopping';
        const prefix = checked ? t('panel.start.up') : t('panel.start.down');
        setPendingAction(level.uuid, action);
        try {
            await setLevelEnabled(level.uuid, checked);
            const confirmed = await waitForStatus(level.uuid, checked);
            if (confirmed) {
                message.success(`${prefix} ${level.levelName}`);
            } else {
                message.error(`${prefix} ${level.levelName}${t('panel.failed')}：${t('panel.processStatusUnconfirmed')}`);
            }
        } catch (error) {
            message.error(`${prefix} ${level.levelName}${t('panel.failed')} ${getErrorText(error)}`);
        } finally {
            setPendingAction(level.uuid, null);
            void statusQuery.refetch();
        }
    };

    const toggleAll = (enabled: boolean) => {
        const title = enabled ? t('panel.start.all') : t('panel.stop.all');
        void modal.confirm({
            title,
            content: enabled ? t('panel.startAll.confirm') : t('panel.stopAll.confirm'),
            okText: t('panel.y'),
            cancelText: t('panel.n'),
            onOk: async () => {
                setBulkPending(true);
                try {
                    await setAllLevelsEnabled(enabled);
                    message.success(enabled ? t('panel.startAll.success') : t('panel.stopAll.success'));
                    await statusQuery.refetch();
                } catch (error) {
                    message.error(getErrorText(error, enabled ? t('panel.startAll.error') : t('panel.stopAll.error')));
                } finally {
                    setBulkPending(false);
                }
            },
        });
    };

    const clearLevel = (level: LevelStatus) => {
        void modal.confirm({
            title: t('panel.clearLevel.confirm.title', { levelName: level.levelName }),
            content: t('panel.clearLevel.confirm.desc'),
            okText: t('panel.y'),
            cancelText: t('panel.n'),
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await cleanLevel(level.uuid);
                    message.success(t('panel.clear.success'));
                    await statusQuery.refetch();
                } catch (error) {
                    message.error(getErrorText(error, t('panel.clear.error')));
                }
            },
        });
    };

    const columns = useMemo<TableColumnsType<LevelStatus>>(() => [
        {
            title: t('panel.levelName'),
            dataIndex: 'levelName',
            key: 'levelName',
            render: (name: string, record) => (
                <div>
                    <Tag color={record.status ? 'green' : 'default'} variant="filled">{name}</Tag>
                    <div className={styles.levelMem}>
                        {Math.round(((record.Ps?.RSS ?? 0) / 1024) * 100) / 100} MB
                    </div>
                </div>
            ),
        },
        {
            title: t('panel.cpuUsage'),
            key: 'cpu',
            render: (_, record) => <span>{Number(record.Ps?.cpuUage ?? 0).toFixed(1)}%</span>,
        },
        {
            title: t('panel.mem'),
            key: 'mem',
            render: (_, record) => <span>{Number(record.Ps?.memUage ?? 0).toFixed(1)}%</span>,
        },
        {
            title: t('panel.status'),
            key: 'status',
            render: (_, record) => {
                const action = pending[record.uuid];
                return (
                    <Switch
                        checked={action ? action === 'starting' : record.status}
                        loading={Boolean(action)}
                        disabled={Boolean(action)}
                        checkedChildren={action === 'starting' ? t('panel.starting') : t('panel.run')}
                        unCheckedChildren={action === 'stopping' ? t('panel.stopping') : t('panel.stop')}
                        onChange={(checked) => void toggleLevel(record, checked)}
                    />
                );
            },
        },
        {
            title: t('panel.action'),
            key: 'action',
            width: 140,
            render: (_, record) => (
                <Tooltip title={t('panel.clearLevel.confirm.desc')}>
                    <Button
                        danger
                        size="small"
                        type="text"
                        icon={<DeleteOutlined />}
                        disabled={Boolean(pending[record.uuid]) || !record.status}
                        onClick={() => clearLevel(record)}
                    >
                        {t('panel.clear')}
                    </Button>
                </Tooltip>
            ),
        },
    ], [pending, t]);

    return (
        <PageShell maxWidth="fluid">
            {modalContext}
            <Card
                title={t('panel.levelList')}
                extra={(
                    <div className={styles.actionBar}>
                        <Button
                            type="primary"
                            icon={<PlayCircleOutlined />}
                            loading={bulkPending}
                            onClick={() => toggleAll(true)}
                        >
                            {t('panel.start.all')}
                        </Button>
                        <Button
                            icon={<PoweroffOutlined />}
                            loading={bulkPending}
                            onClick={() => toggleAll(false)}
                        >
                            {t('panel.stop.all')}
                        </Button>
                    </div>
                )}
            >
                {statusQuery.error && !statusQuery.data ? (
                    <ErrorState
                        title={t('panel.refreshLevelStatus.error')}
                        description={getErrorText(statusQuery.error)}
                        onRetry={() => void statusQuery.refetch()}
                    />
                ) : statusQuery.loading && !statusQuery.data ? (
                    <Skeleton active paragraph={{ rows: 4 }} />
                ) : (
                    <Table
                        rowKey="uuid"
                        size="middle"
                        columns={columns}
                        dataSource={levels}
                        pagination={levels.length > 10 ? { pageSize: 10, showSizeChanger: true } : false}
                        scroll={{ x: 520 }}
                    />
                )}
            </Card>
        </PageShell>
    );
}
