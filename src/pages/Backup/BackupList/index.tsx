/* eslint-disable no-unused-vars */
/* eslint-disable jsx-a11y/no-static-element-interactions */
import {Alert, Button, Input, message, Modal, Space, Table, Upload, type InputRef, type TableColumnsType} from 'antd';
import { useEffect, useRef, useState } from 'react';
import {useParams} from "react-router-dom";
import {UploadOutlined} from '@ant-design/icons';
import axios from 'axios';
import {useTranslation} from "react-i18next";

import {
    deleteBackupApi,
    getBackupApi,
    renameBackupApi,
    restoreBackupApi
} from '../../../api/backupApi.tsx';
import BackupStatistic from "./Statistic/index.tsx";
import CreateBackUpBtn from "../../Panel/OpBtnGroup/CreateBackUpBtn.tsx";

import style from "../../DstServerList/index.module.css";

const MyUploadFile = ({reload}: any) => {
    const {t} = useTranslation()

    const [fileList, setFileList] = useState<any[]>([]);
    const [uploading, setUploading] = useState(false);

    const handleUpload = () => {
        const formData = new FormData();
        fileList.forEach((file: any) => {
            formData.append('file', file);
        });

        setUploading(true);
        // 发送上传请求
        // 这里使用了axios库，你可以使用你喜欢的库
        axios.post('/api/game/backup/upload', formData)
            .then((response: any) => {
                console.log(response.data);
                if (response?.data?.code === 200) {
                    message.success(t('backup.upload.ok'))
                }
                setFileList([]);
                setUploading(false);
                reload()
            })
            .catch((error: any) => {
                message.error(error.response?.data?.msg || error.message);
                if (error.response?.status === 409) reload();
                setUploading(false);
            });
    };

    const handleRemove = (file: any) => {
        const index = fileList.indexOf(file);
        const newFileList = fileList.slice();
        newFileList.splice(index, 1);
        setFileList(newFileList);
    };

    const handleBeforeUpload = (file: any) => {
        setFileList([...fileList, file]);
        return false;
    };

    return (
        <div>
            <Space>
                <Upload
                    fileList={fileList}
                    beforeUpload={handleBeforeUpload}
                    onRemove={handleRemove}
                >
                    <Button icon={<UploadOutlined/>}>{t('backup.select.File')}</Button>
                </Upload>
                <Button
                    type="primary"
                    onClick={handleUpload}
                    disabled={fileList.length === 0 || uploading}
                    loading={uploading}
                    // style={{ marginTop: 16 }}
                >
                    {uploading ? t('backup.uploading') : t('backup.upload')}
                </Button>
            </Space>
        </div>
    );
};


const Backup = ({showStatistic, active = true}: any) => {

    const {t} = useTranslation()
    const {cluster} = useParams()
    const actionRef = useRef<any>(null);

    const [, setLoading] = useState(true)

    // 选中的备份文件
    const [selectBackup, setSelectBackup] = useState<any>({})
    const [selectedRowKeys, setSelectedRowKeys] = useState<any[]>([]);

    const [backupData, setBackupData] = useState<any[]>([])

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [deleteBackup, setDeleteBackup] = useState<any>({});

    const [confirmLoading, setConfirmLoading] = useState(false);

    const inputRef = useRef<InputRef>(null);

    const updateBackupData = () => {
        getBackupApi(cluster)
            .then((data: any) => {
                const backupList = data.data || []
                // eslint-disable-next-line no-plusplus
                for (let i = 0; i < backupList.length; i++) {
                    backupList[i].key = i
                }
                backupList.sort((a: any, b: any) => {
                    return b.createTime < a.createTime ? -1 : 1
                })
                setBackupData(backupList)
                setData(backupList)
                setLoading(false)
            })
    }

    useEffect(() => {
        if (active) updateBackupData()
    }, [active, cluster])

    const rowSelection = {
        selectedRowKeys,
        onChange: (selectedRowKeys: any, selectedRows: any) => {
            console.log(`selectedRowKeys: ${selectedRowKeys}`, 'selectedRows: ', selectedRows)
            setSelectedRowKeys(selectedRowKeys)
            setSelectBackup(selectedRows)
        },
    }

    const deleteSelectBackup = () => {
        const {length} = selectBackup
        if (length < 1) {
            message.warning(t('backup.select.empty'))
            return
        }
        const fileNames = selectBackup.map((item: any) => item.fileName)
        deleteBackupApi(cluster, fileNames)
            .then((data: any) => {
                console.log(data);
                message.success(t("backup.delete.ok"))

                setSelectBackup([])
                setSelectedRowKeys([])
                updateBackupData()
            })
    }

    const deletBackupItem = (value: any) => {
        setConfirmLoading(true);
        const oldBackupData = backupData
        const newBackupData = oldBackupData.filter((item: any) => value.key !== item.key)

        const newData = data.filter((item: any) => value.key !== item.key)

        deleteBackupApi(cluster, [value.fileName])
            .then((data: any) => {
                if (data.code === 200) {
                    setTimeout(() => {
                        message.success(t("backup.delete.ok"))
                        setConfirmLoading(false);
                        setIsDeleteModalOpen(false)
                        setBackupData(newBackupData)

                        setData(newData)
                    }, 100);

                }
            })
    }

    const renameBackupItem = (value: any) => {
        setConfirmLoading(true);
        const data = {
            fileName: value.fileName,
            newName: `${inputRef.current?.input?.value || ''}.zip`
        }
        renameBackupApi(cluster, data)
            .then((data: any) => {
                if (data.code === 200) {
                    setTimeout(() => {
                        message.success(t("backup.rename.ok"))
                        updateBackupData()
                    }, 1000);
                }
            }).catch((_error: any) => {
            message.error(t("backup.rename.error"))
        }).finally(() => {
            setConfirmLoading(false);
            setIsEditModalOpen(false)
        });
    }

    const restoreArchive = (fileName: any) => {
        restoreBackupApi(cluster, fileName)
            .then((data: any) => {
                if (data.code === 200) {
                    message.success(t("backup.restore.ok"))
                }
            }).catch((error: any) => {
            console.log(error)
            message.error(t("backup.restore.error"))
        })
    }

    const columns = [
        {
            title: t('backup.fileName'),
            dataIndex: 'fileName',
            key: 'fileName',
            render: (text: any) => <Button type="link" className={style.icon}>{text}</Button>,
            editable: true,
        },
        {
            title: t('backup.fileSize'),
            dataIndex: 'fileSize',
            key: 'fileSize',
            render: (fileSize: any) => <span>{`${(fileSize / 1024 / 1024).toFixed(2)} MB`}</span>,
            sorter: (a: any, b: any) => b.fileSize - a.fileSize,
        },
        {
            title: t('backup.createTime'),
            dataIndex: 'createTime',
            key: 'createTime',
            render: (createTime: any) => <span>{new Date(createTime).toLocaleString()}</span>,
            sorter: (a: any, b: any) => b.createTime - a.createTime,
        },
        {
            title: t('backup.action'),
            key: 'action',
            align: 'right',
            render: (_: any, record: any) => (
                <Space size="middle" style={{ justifyContent: 'flex-end', display: 'flex', width: '100%' }}>
                    <Button type="link" onClick={() => {
                        Modal.confirm({
                            title: t('backup.restore.title'),
                            content: (
                                <div>
                                    <p><strong>{record.fileName}</strong></p>  {/* 显示备份文件名 */}
                                    <p>{t('backup.restore.desc')}</p>
                                    <CreateBackUpBtn/>
                                </div>
                            ),
                            okText: t('panel.y'),
                            cancelText: t('panel.n'),
                            onOk: () => restoreArchive(record.fileName),
                        });
                    }}>
                        {t('backup.restore')}
                    </Button>

                    <Button type="link" onClick={() => {
                        setIsEditModalOpen(true);
                        setDeleteBackup(record)
                    }}>{t('backup.edit')}</Button>

                    <Button type="link" onClick={() => {
                        window.location.href = `/api/game/backup/download?fileName=${record.fileName}`;
                    }}>{t('backup.download')}</Button>

                    <Button type="text" danger onClick={() => {
                        setIsDeleteModalOpen(true);
                        setDeleteBackup(record)
                    }}>{t('backup.delete')}</Button>
                </Space>
            ),
        },
    ] as TableColumnsType

    const HeaderTitle = () => (
        <Space wrap style={{
            paddingBottom: 12
        }}>
            <MyUploadFile reload={updateBackupData}/>
            <Button type="primary" danger onClick={deleteSelectBackup}>
                {t('backup.delete')}
            </Button>
            <Button onClick={updateBackupData}>
                {t('backup.refresh')}
            </Button>
            <CreateBackUpBtn/>
        </Space>

    )

    const EditModal = () => (
        <Modal title={t('backup.edit.title')}
               open={isEditModalOpen}
               confirmLoading={confirmLoading}
               getContainer={false}
               onOk={() => {
                   renameBackupItem(deleteBackup)
               }}
               onCancel={() => {
                   setIsEditModalOpen(false)
               }}>
            <br/>
            <div>{t('backup.cur.filename')}: </div>
            <div>
                {deleteBackup.fileName}
            </div>
            <br/>
            <Input allowClear placeholder={t('backup.newBackupName')} ref={inputRef}/>
        </Modal>
    )

    const DeletetModal = () => (
        <Modal title={t('backup.delete.title')}
               open={isDeleteModalOpen}
               confirmLoading={confirmLoading}
               getContainer={false}
               onOk={() => {
                   deletBackupItem(deleteBackup)
               }}
               onCancel={() => {
                   setIsDeleteModalOpen(false)
               }}>
            <p>{t('backup.cur.filename')}</p>
            <p>{deleteBackup.fileName || ""}</p>
        </Modal>
    )

    const backupDataSize = (backupData
        .map((backup: any) => backup.fileSize)
        // eslint-disable-next-line no-restricted-globals
        .reduce((prev: any, curr: any) => !isNaN(Number(curr)) ? prev + curr : prev, 0) / 1024 / 1024 / 1024).toFixed(4)

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [data, setData] = useState<any[]>([]);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;

    const dataSource = data.slice(startIndex, endIndex);

    return (
        <>
            <DeletetModal/>
            <div style={{
                paddingBottom: 12
            }}>
                <Alert message={t('backup.tips1')} type="info" showIcon/>
            </div>

            {showStatistic && <BackupStatistic size={backupData.length} data={backupDataSize}/>}
            <HeaderTitle/>
            <Table
                ref={actionRef}
                rowSelection={rowSelection}
                scroll={{
                    x: 600,
                }}
                columns={columns}
                dataSource={dataSource}
                pagination={{
                    current: currentPage,
                    pageSize,
                    total: data.length,
                    onChange: setCurrentPage,
                    showSizeChanger: true,
                    onShowSizeChange: (_current: any, size: any) => setPageSize(size),
                }}
            />

            <EditModal/>
        </>
    )
};
export default Backup;