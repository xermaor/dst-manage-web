import { useMemo, useState, type Key } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Image, Input, Modal, Popconfirm, Space, Table, Tag, Typography, type TableColumnsType } from 'antd';
import { message } from '../../lib/feedback';
import { DeleteOutlined, ReloadOutlined, UserAddOutlined } from '@ant-design/icons';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import { ErrorState } from '../../components/ui/StateView';
import HiddenText from '../Home/HiddenText/HiddenText';
import { deletePlayerLogs, getPlayerLogs } from '../../api/validated/playerLog';
import { getNameList, saveNameList } from '../../api/validated/game';
import { getErrorText } from '../../lib/http';
import { useQuery } from '../../lib/query';
import type { PlayerLogRecord } from '../../lib/schemas';
import { dstRoles } from '../../utils/dst';
import styles from './index.module.css';

const ACTION_TAG: Record<string, { color: string; key: string }> = {
    '[JoinAnnouncement]': { color: 'magenta', key: 'player.log.tag.join' },
    '[LeaveAnnouncement]': { color: 'default', key: 'player.log.tag.leave' },
    '[DeathAnnouncement]': { color: 'red', key: 'player.log.tag.death' },
    '[ResurrectAnnouncement]': { color: 'green', key: 'player.log.tag.resurrect' },
    '[Say]': { color: 'gold', key: 'player.log.tag.chat' },
    '[Announcement]': { color: 'geekblue', key: 'player.log.tag.system' },
};

export default function PlayerLog() {
    const { t } = useTranslation();
    const [modal, modalContext] = Modal.useModal();
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [searchInput, setSearchInput] = useState('');
    const [searchName, setSearchName] = useState('');
    const [selectedKeys, setSelectedKeys] = useState<Key[]>([]);

    const logsQuery = useQuery({
        queryKey: ['playerLogs', page, pageSize, searchName],
        queryFn: () => getPlayerLogs({
            current: page,
            pageSize,
            name: searchName || undefined,
        }),
        staleTime: 0,
    });

    const records = logsQuery.data?.data ?? [];
    const total = logsQuery.data?.total ?? 0;

    const selectedRecords = useMemo(
        () => records.filter((record) => selectedKeys.includes(record.ID)),
        [records, selectedKeys],
    );

    const handleDelete = (items: PlayerLogRecord[]) => {
        if (!items.length) {
            message.warning(t('player.log.delete.empty', { defaultValue: '请先选择日志' }));
            return;
        }
        void modal.confirm({
            title: t('player.log.delete'),
            content: t('player.log.delete.confirm', { count: items.length, defaultValue: `确认删除选中的 ${items.length} 条日志？` }),
            okText: t('panel.y'),
            cancelText: t('panel.n'),
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deletePlayerLogs(items.map((item) => item.ID));
                    message.success(t('player.log.delete.ok'));
                    setSelectedKeys([]);
                    await logsQuery.refetch();
                } catch (error) {
                    message.error(getErrorText(error));
                    throw error;
                }
            },
        });
    };

    const handleBlock = async (record: PlayerLogRecord) => {
        try {
            const current = await getNameList('blacklist');
            if (!current.includes(record.kuId)) {
                await saveNameList('blacklist', [...current, record.kuId]);
            }
            message.success(t('player.log.block.ok'));
        } catch (error) {
            message.error(getErrorText(error));
        }
    };

    const columns: TableColumnsType<PlayerLogRecord> = [
        {
            title: t('player.log.column.name'),
            dataIndex: 'name',
            key: 'name',
            width: 110,
            render: (name: string) => <Typography.Text strong>{name}</Typography.Text>,
        },
        {
            title: t('player.log.column.role'),
            dataIndex: 'role',
            key: 'role',
            width: 64,
            render: (role: string) => (
                <Image preview={false} width={32} src={dstRoles[role] || dstRoles.mod} />
            ),
        },
        {
            title: t('player.log.column.kuId'),
            dataIndex: 'kuId',
            key: 'kuId',
            width: 110,
            render: (kuId: string) => (kuId ? <HiddenText text={kuId} /> : '—'),
        },
        {
            title: t('player.log.column.steamId'),
            dataIndex: 'steamId',
            key: 'steamId',
            width: 150,
            render: (steamId: string) => steamId ? (
                <Space size={6}>
                    <HiddenText text={steamId} />
                    <a
                        target="_blank"
                        rel="noreferrer"
                        href={`https://steamcommunity.com/profiles/${steamId}`}
                    >
                        <Image preview={false} width={20} src="./assets/dst/steam_btn.png" />
                    </a>
                </Space>
            ) : '—',
        },
        {
            title: t('player.log.column.date'),
            dataIndex: 'CreatedAt',
            key: 'CreatedAt',
            width: 150,
            render: (value: string) => {
                const date = new Date(value);
                return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
            },
        },
        {
            title: t('player.log.column.ip'),
            dataIndex: 'ip',
            key: 'ip',
            width: 90,
            render: (ip: string) => (ip ? <HiddenText text={ip} /> : '—'),
        },
        {
            title: t('player.log.column.action'),
            dataIndex: 'action',
            key: 'action',
            width: 90,
            render: (action: string) => {
                const meta = ACTION_TAG[action];
                return meta ? <Tag color={meta.color}>{t(meta.key)}</Tag> : action;
            },
        },
        {
            title: t('player.log.column.actionDesc'),
            dataIndex: 'actionDesc',
            key: 'actionDesc',
            render: (text: string) => <span className={styles.breakWord}>{text}</span>,
        },
        {
            title: t('panel.action'),
            key: 'op',
            width: 100,
            render: (_, record) => (
                <Popconfirm
                    title={t('player.log.block.title')}
                    description={record.name}
                    okText={t('panel.y')}
                    cancelText={t('panel.n')}
                    disabled={record.action === '[Announcement]'}
                    onConfirm={() => handleBlock(record)}
                >
                    <Button
                        size="small"
                        danger
                        icon={<UserAddOutlined />}
                        disabled={record.action === '[Announcement]'}
                    >
                        {t('player.log.block')}
                    </Button>
                </Popconfirm>
            ),
        },
    ];

    return (
        <PageShell>
            {modalContext}
            <PageHeader
                title={t('player.log.title')}
                description={t('player.log.page.desc', { defaultValue: '查询、筛选与清理玩家行为日志' })}
                extra={(
                    <Space wrap>
                        <Button
                            danger
                            icon={<DeleteOutlined />}
                            disabled={!selectedKeys.length}
                            onClick={() => handleDelete(selectedRecords)}
                        >
                            {t('player.log.delete')}
                        </Button>
                        <Button icon={<ReloadOutlined />} loading={logsQuery.loading} onClick={() => void logsQuery.refetch()}>
                            {t('panel.refresh', { defaultValue: '刷新' })}
                        </Button>
                    </Space>
                )}
            />
            <Card>
                <Space wrap className={styles.toolbar}>
                    <Input.Search
                        allowClear
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        onSearch={(value) => {
                            setSearchName(value.trim());
                            setPage(1);
                            setSelectedKeys([]);
                        }}
                        placeholder={t('player.log.column.name')}
                        className={styles.searchInput}
                    />
                </Space>

                {logsQuery.error && !logsQuery.data ? (
                    <ErrorState
                        title={t('player.log.fetch.error', { defaultValue: '玩家日志加载失败' })}
                        description={getErrorText(logsQuery.error)}
                        onRetry={() => void logsQuery.refetch()}
                    />
                ) : (
                    <Table
                        rowKey="ID"
                        columns={columns}
                        dataSource={records}
                        loading={logsQuery.loading}
                        scroll={{ x: 920 }}
                        rowSelection={{
                            selectedRowKeys: selectedKeys,
                            onChange: (keys) => setSelectedKeys(keys),
                        }}
                        pagination={{
                            current: page,
                            pageSize,
                            total,
                            showSizeChanger: true,
                            showTotal: (count) => `${count}`,
                            onChange: (nextPage, nextSize) => {
                                setPage(nextPage);
                                setPageSize(nextSize);
                                setSelectedKeys([]);
                            },
                        }}
                    />
                )}
            </Card>
        </PageShell>
    );
}
