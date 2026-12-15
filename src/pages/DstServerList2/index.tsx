/* eslint-disable no-unused-vars */

import { useEffect, useState, type Key, type ReactNode } from 'react';
import {useTranslation} from "react-i18next";

import {Table, type TableColumnsType} from 'antd';
import {Button, Modal, Image, Skeleton} from 'antd';
import {dstHomeListApi2, dstHomeDetailApi2} from '../../api/dstApi.tsx';

import HomeDetail, {type DstHome2Info} from './home/index.tsx';

import style from "./index.module.css"


interface DstHome2Row {
    RowId: string | number;
    Name: string;
    Connected: number;
    MaxConnections: number;
    Mode: string;
    Season: string;
    Password: boolean;
    Mods: boolean;
    Region: string;
    connected?: number;
    [key: string]: unknown;
}

interface DstHome2ListResult {
    List: DstHome2Row[];
    AllCount: number;
}

interface EnumEntry {
    key: string;
    text: string;
    status: boolean;
}

interface ColumnConfig {
    title: string;
    dataIndex?: string;
    key: string;
    valueEnum?: Record<string, EnumEntry>;
    disable?: boolean;
    filters?: boolean;
    onFilter?: boolean;
    valueType?: string;
    copyable?: boolean;
    ellipsis?: boolean;
    width?: number;
    align?: string;
    sorter?: (a: DstHome2Row, b: DstHome2Row) => number;
    render?: (text: unknown, record: DstHome2Row, index: number) => ReactNode;
}

const DstServerList = () => {
    const {t} = useTranslation()


    const [isModalOpen, setIsModalOpen] = useState(false);

    // 对话框的loading
    const [loading, setLoading] = useState(true);

    // 房间信息
    const [homeInfo, setHomeInfo] = useState<DstHome2Info>({});
    const [rows, setRows] = useState<DstHome2Row[]>([]);
    const [tableLoading, setTableLoading] = useState(false);
    const [pagination, setPagination] = useState({current: 1, pageSize: 10, total: 0});
    const loadRows = async (current: number = 1, pageSize: number = 10) => {
        setTableLoading(true);
        try {
            const result = await dstHomeListApi2({current, pageSize}) as DstHome2ListResult;
            setRows(result.List);
            setPagination({current, pageSize, total: result.AllCount});
        } finally {
            setTableLoading(false);
        }
    };

    useEffect(() => {
        loadRows();
    }, []);

    const handleOk = () => {
        setIsModalOpen(false);
    };
    const handleCancel = () => {
        setIsModalOpen(false);
        setLoading(true)
    };

    const viewHomeDetail = (record: DstHome2Row) => {
        console.log(record.RowId)
        console.log(record.Region)

        setIsModalOpen(true);

        dstHomeDetailApi2(record.RowId).then((response: DstHome2Info) => {
            setLoading(false)
            console.log("response", response)
            setHomeInfo(response)

        })
    }

    const columns: ColumnConfig[] = [
        {
            title: t('dstServerList.column.name'),
            dataIndex: 'Name',
            key: 'Name',
            copyable: true,
            width: 300,
            render: (_text, record) => {
                return (<div className={style.icon}>{record.Name}</div>)
            }
        },
        {
            title: t('dstServerList.column.players'),
            key: 'Maxconnections',
            render: (_text, record) => (
                <div>{record.Connected}/{record.MaxConnections}
                    <Image
                        preview={false}
                        width={20}
                        src="https://dst.liuyh.com/static/img/dstui/icon/players.png"
                    />

                </div>
            ),
            sorter: (a, b) => Number(b.connected) - Number(a.connected),
            align: 'right '
        },
        {
            title: t('dstServerList.column.mode'),
            key: 'Mode',
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>{record.Mode}</div>),
        },
        {
            title: t('dstServerList.column.season'),
            key: 'Season',
            dataIndex: 'Season',
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>
                {record.Season === '春' && (
                    // <div>春季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="https://dst.liuyh.com/static/img/dstui/icon/spring.png"
                    />
                )}
                {record.Season === '夏' && (
                    // <div>夏季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="https://dst.liuyh.com/static/img/dstui/icon/summer.png"
                    />
                )}
                {record.Season === '秋' && (
                    // <div>秋季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="https://dst.liuyh.com/static/img/dstui/icon/autumn.png"
                    />
                )}
                {record.Season === '冬' && (
                    // <div>冬季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="https://dst.liuyh.com/static/img/dstui/icon/winter.png"
                    />
                )}

            </div>),
        },
        {
            disable: true,
            title: t('dstServerList.column.password'),
            key: 'Password',
            dataIndex: 'Password',
            filters: true,
            onFilter: true,
            ellipsis: true,
            valueType: 'select',
            valueEnum: {
                open: {
                    key: '1111',
                    text: t('dstServerList.password.yes'),
                    status: true,
                },
                closed: {
                    key: '1112',
                    text: t('dstServerList.password.no'),
                    status: false,
                },
            },
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>
                {record.Password === true && (
                    <Image
                        preview={false}
                        width={28}
                        src="https://dst.liuyh.com/static/img/dstui/icon/password.png"
                    />

                    // <LockOutlined />
                )}
            </div>),
        },
        {
            disable: true,
            title: t('dstServerList.column.mods'),
            key: 'Mods',
            dataIndex: 'Mods',
            filters: true,
            onFilter: true,
            ellipsis: true,
            valueType: 'select',
            valueEnum: {
                false: {
                    key: '1113',
                    text: t('dstServerList.mods.no'),
                    status: false,
                },
                true: {
                    key: '1114',
                    text: t('dstServerList.mods.yes'),
                    status: true,
                },

            },
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>
                {record.Mods === true && (
                    <Image
                        preview={false}
                        width={28}
                        src="https://dst.liuyh.com/static/img/dstui/icon/mods.png"
                    />

                    // <LockOutlined />
                )}
            </div>),
        },
        {
            title: t('dstServerList.column.action'),
            valueType: 'option',
            key: 'option',
            render: (_, record) => [
                // eslint-disable-next-line react/jsx-key
                (<div>
                    <Button type="link" onClick={() => {
                        viewHomeDetail(record)
                    }} key={record.RowId}>{t('dstServerList.viewDetail')}</Button>

                </div>)
            ],
        },
    ];
    const tableColumns: TableColumnsType<DstHome2Row> = columns.map((column) => {
        const {valueEnum, valueType, disable, filters, onFilter, align, render, ...tableColumn} = column;
        const filterOptions = filters
            ? Object.entries(valueEnum || {}).map(([value, entry]) => ({
                value: entry.status ?? value,
                text: entry.text || value,
            }))
            : undefined;
        return {
            ...tableColumn,
            ...(align ? {align: align as 'left' | 'center' | 'right'} : {}),
            render: render ?? undefined,
            filters: filterOptions,
            onFilter: filterOptions
                ? (value: Key | boolean, record: DstHome2Row) => String(record[tableColumn.dataIndex || tableColumn.key]) === String(value)
                : undefined,
        };
    });


    return (
        <>
            <Modal
                getContainer={false}
                open={isModalOpen}
                footer={null}
                onOk={handleOk}
                onCancel={handleCancel}

            >
                <Skeleton title loading={loading} active>
                    <div style={{
                        height: 500
                    }}>
                        <HomeDetail home={homeInfo}/>
                    </div>
                </Skeleton>
            </Modal>

            <div style={{marginBottom: 16, fontWeight: 600}}>{t('dstServerList.title')}</div>
            <Table
                columns={tableColumns}
                dataSource={rows}
                loading={tableLoading}
                scroll={{x: 600}}
                rowKey="RowId"
                pagination={{
                    ...pagination,
                    showSizeChanger: true,
                    onChange: (current: number, pageSize: number) => loadRows(current, pageSize),
                }}
            />
        </>
    );

};

export default DstServerList
