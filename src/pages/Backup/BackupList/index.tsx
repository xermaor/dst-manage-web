import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Empty, Form, Input, Modal, Popconfirm, Skeleton, Space, Table, Upload, type TableColumnsType, type UploadProps } from 'antd';
import { message } from '../../../lib/feedback';
import { DeleteOutlined, EditOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import {
    createBackup,
    deleteBackups,
    getBackups,
    renameBackup,
    restoreBackup,
    uploadBackup,
} from '../../../api/validated/backup';
import { getErrorText } from '../../../lib/http';
import { useQuery } from '../../../lib/query';
import type { BackupItem } from '../../../lib/schemas';
import BackupStatistic from './Statistic';
import styles from './index.module.css';

interface BackupListProps {
    showStatistic?: boolean;
    active?: boolean;
}

interface BackupTableItem extends BackupItem {
    key: number;
}

export default function BackupList({ showStatistic, active = true }: BackupListProps) {
    const { t } = useTranslation();
    const [modal, modalContext] = Modal.useModal();
    const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
    const [creating, setCreating] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [renameTarget, setRenameTarget] = useState<BackupTableItem | null>(null);
    const [renameForm] = Form.useForm<{ newName: string }>();

    const backupsQuery = useQuery({
        queryKey: ['backups'],
        queryFn: getBackups,
        enabled: active,
        staleTime: 0,
        onError: (error) => message.error(getErrorText(error, t('backup.fetch.error', { defaultValue: '获取备份列表失败' }))),
    });

    const backups = useMemo<BackupTableItem[]>(() => {
        const list = [...(backupsQuery.data ?? [])];
        list.sort((a, b) => b.createTime - a.createTime);
        return list.map((item, index) => ({ ...item, key: index }));
    }, [backupsQuery.data]);

    useEffect(() => {
        if (active) void backupsQuery.refetch();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active]);

    const selectedBackups = backups.filter((item) => selectedKeys.includes(item.key));

    const handleCreate = async () => {
        setCreating(true);
        try {
            await createBackup();
            message.success(t('panel.backup.success'));
            await backupsQuery.refetch();
        } catch (error) {
            message.error(getErrorText(error, t('panel.backup.error')));
        } finally {
            setCreating(false);
        }
    };

    const handleDelete = (items: BackupItem[]) => {
        if (!items.length) {
            message.warning(t('backup.select.empty'));
            return;
        }
        void modal.confirm({
            title: t('backup.delete.title'),
            content: (
                <div>
                    <p>{items.length === 1 ? items[0].fileName : `${items.length} 个备份`}</p>
                    <p>{t('backup.delete.desc', { defaultValue: '删除后无法恢复，请确认。' })}</p>
                </div>
            ),
            okText: t('panel.y'),
            cancelText: t('panel.n'),
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await deleteBackups(items.map((item) => item.fileName));
                    message.success(t('backup.delete.ok'));
                    setSelectedKeys([]);
                    await backupsQuery.refetch();
                } catch (error) {
                    message.error(getErrorText(error, t('backup.delete.error', { defaultValue: '删除备份失败' })));
                    throw error;
                }
            },
        });
    };

    const handleRestore = (item: BackupItem) => {
        void modal.confirm({
            title: t('backup.restore.title'),
            content: (
                <div>
                    <p><strong>{item.fileName}</strong></p>
                    <p>{t('backup.restore.desc')}</p>
                </div>
            ),
            okText: t('panel.y'),
            cancelText: t('panel.n'),
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    await restoreBackup(item.fileName);
                    message.success(t('backup.restore.ok'));
                } catch (error) {
                    message.error(getErrorText(error, t('backup.restore.error')));
                    throw error;
                }
            },
        });
    };

    const openRename = (item: BackupTableItem) => {
        setRenameTarget(item);
        const baseName = item.fileName.replace(/\.zip$/i, '');
        renameForm.setFieldsValue({ newName: baseName });
        setRenaming(true);
    };

    const submitRename = async () => {
        if (!renameTarget) return;
        try {
            const { newName } = await renameForm.validateFields();
            setRenaming(true);
            await renameBackup(renameTarget.fileName, newName.trim());
            message.success(t('backup.rename.ok'));
            setRenameTarget(null);
            await backupsQuery.refetch();
        } catch (error) {
            if (error && typeof error === 'object' && 'errorFields' in error) return;
            message.error(getErrorText(error, t('backup.rename.error')));
        } finally {
            setRenaming(false);
        }
    };

    const handleUpload: UploadProps['customRequest'] = (options) => {
        const file = options.file as File;
        setUploading(true);
        void uploadBackup(file)
            .then(() => {
                options.onSuccess?.('ok');
                message.success(t('backup.upload.ok'));
                return backupsQuery.refetch();
            })
            .catch((error) => {
                options.onError?.(error as Error);
                message.error(getErrorText(error, t('backup.upload.error', { defaultValue: '上传备份失败' })));
            })
            .finally(() => {
                setUploading(false);
            });
    };

    const columns: TableColumnsType<BackupTableItem> = [
        {
            title: t('backup.fileName'),
            dataIndex: 'fileName',
            key: 'fileName',
            ellipsis: true,
            render: (text: string) => <span>{text}</span>,
        },
        {
            title: t('backup.fileSize'),
            dataIndex: 'fileSize',
            key: 'fileSize',
            render: (fileSize: number) => `${(fileSize / 1024 / 1024).toFixed(2)} MB`,
            sorter: (a, b) => a.fileSize - b.fileSize,
        },
        {
            title: t('backup.createTime'),
            dataIndex: 'createTime',
            key: 'createTime',
            render: (createTime: number) => new Date(createTime).toLocaleString(),
            sorter: (a, b) => a.createTime - b.createTime,
        },
        {
            title: t('backup.action'),
            key: 'action',
            align: 'right',
            width: 300,
            render: (_, record) => (
                <Space size={4} wrap className={styles.actionSpace}>
                    <Button type="link" size="small" onClick={() => handleRestore(record)}>
                        {t('backup.restore')}
                    </Button>
                    <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openRename(record)}>
                        {t('backup.edit')}
                    </Button>
                    <Button
                        type="link"
                        size="small"
                        href={`/api/game/backup/download?fileName=${encodeURIComponent(record.fileName)}`}
                    >
                        {t('backup.download')}
                    </Button>
                    <Popconfirm
                        title={t('backup.delete.title')}
                        description={record.fileName}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                        onConfirm={() => handleDelete([record])}
                    >
                        <Button type="text" danger size="small" icon={<DeleteOutlined />}>
                            {t('backup.delete')}
                        </Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    const totalSize = (backups.reduce((sum, item) => sum + item.fileSize, 0) / 1024 / 1024 / 1024).toFixed(4);

    return (
        <div>
            {modalContext}
            <Alert title={t('backup.tips1')} type="info" showIcon className={styles.tipsAlert} />
            {showStatistic ? (
                <div className={styles.statisticWrap}>
                    <BackupStatistic size={backups.length} data={totalSize} />
                </div>
            ) : null}

            <Card
                title={t('backup.BackupList')}
                extra={(
                    <Space wrap>
                        <Upload accept=".zip" showUploadList={false} customRequest={handleUpload} disabled={uploading}>
                            <Button icon={<UploadOutlined />} loading={uploading}>
                                {t('backup.upload')}
                            </Button>
                        </Upload>
                        <Button type="primary" loading={creating} onClick={() => void handleCreate()}>
                            {t('panel.backup.create')}
                        </Button>
                        <Button icon={<ReloadOutlined />} onClick={() => void backupsQuery.refetch()} loading={backupsQuery.loading}>
                            {t('backup.refresh')}
                        </Button>
                        <Button danger disabled={!selectedKeys.length} onClick={() => handleDelete(selectedBackups)}>
                            {t('backup.delete')}
                        </Button>
                    </Space>
                )}
            >
                {backupsQuery.loading && !backupsQuery.data ? (
                    <Skeleton active paragraph={{ rows: 5 }} />
                ) : backups.length === 0 ? (
                    <Empty description={t('backup.empty', { defaultValue: '暂无备份' })} />
                ) : (
                    <Table
                        rowKey="key"
                        rowSelection={{
                            selectedRowKeys: selectedKeys,
                            onChange: (keys) => setSelectedKeys(keys),
                        }}
                        columns={columns}
                        dataSource={backups}
                        pagination={{
                            defaultPageSize: 10,
                            showSizeChanger: true,
                            pageSizeOptions: [10, 20, 50, 100],
                        }}
                        scroll={{ x: 760 }}
                    />
                )}
            </Card>

            <Modal
                title={t('backup.edit.title')}
                open={renaming && Boolean(renameTarget)}
                confirmLoading={renaming && Boolean(renameTarget)}
                onOk={() => void submitRename()}
                onCancel={() => {
                    setRenameTarget(null);
                    setRenaming(false);
                }}
            >
                <div className={styles.renameName}>{renameTarget?.fileName}</div>
                <Form form={renameForm} layout="vertical">
                    <Form.Item
                        name="newName"
                        rules={[{ required: true, message: t('backup.newBackupName') }]}
                    >
                        <Input suffix=".zip" placeholder={t('backup.newBackupName')} />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
}
