/* eslint-disable no-unused-vars */

import { useEffect, useState, type Key, type ReactNode } from 'react';

import {Table, type TableColumnsType} from 'antd';
import { Button, Modal, Image, Skeleton, ConfigProvider } from 'antd';
import { message } from '../../lib/feedback';

import i18n from "i18next";
import {useTranslation} from "react-i18next";


import {dstHomeListApi, dstHomeDetailApi} from '../../api/validated/lobby.ts';

import HomeDetail, {type DstHomeInfo} from './home/index.tsx';

import style from "./index.module.css"
import {getAntdLocale} from "../../locales/antdLocale";


const PlayerPercentEnum = {
    ">0": ">0",
    "<1": "<1",
}

interface ServerRow {
    __rowId: string;
    name: string;
    connected: number;
    maxconnections: number;
    mode: string;
    season: string;
    password: number;
    mods: number;
    region: string;
    [key: string]: unknown;
}

interface ServerListResult {
    data: ServerRow[];
    total: number;
}

type EnumEntry = string | { key?: string; text: string; status?: number | boolean };

interface ColumnConfig {
    title: string;
    dataIndex?: string;
    key: string;
    valueEnum?: Record<string, EnumEntry>;
    hideInTable?: boolean;
    disable?: boolean;
    filters?: boolean;
    onFilter?: boolean;
    valueType?: string;
    copyable?: boolean;
    ellipsis?: boolean;
    width?: number;
    align?: string;
    sorter?: (a: ServerRow, b: ServerRow) => number;
    render?: ((text: unknown, record: ServerRow, index: number) => ReactNode) | null;
}

const DstServerList = () => {
    const {t} = useTranslation()

    const currentLocale = getAntdLocale(i18n.resolvedLanguage || 'en');

    const SortWayEnum = {
        1: t('dstServerList.sort.desc'),
        2: t('dstServerList.sort.asc'),
    }

    const SortTypeEnum = {
        connected: t('dstServerList.sortType.byPlayers'),
        name: t('dstServerList.sortType.byName'),
        maxconnections: t('dstServerList.sortType.byMaxPlayers'),
        v: t('dstServerList.sortType.byVersion'),
    }

    const PasswordEnum = {
        '-1': t('dstServerList.password.any'),
        0: t('dstServerList.password.notRequired'),
        1: t('dstServerList.password.required'),
    }

    const SeasonsEnum = {
        spring: t('dstServerList.season.spring'),
        summer: t('dstServerList.season.summer'),
        autumn: t('dstServerList.season.autumn'),
        winter: t('dstServerList.season.winter'),
    }

    const GameModEnum = {
        relaxed: t('dstServerList.mode.relaxed'),
        endless: t('dstServerList.mode.endless'),
        survival: t('dstServerList.mode.survival'),
        wilderness: t('dstServerList.mode.wilderness'),
        lightsout: t('dstServerList.mode.lightsout'),
        lavaarena: t('dstServerList.mode.lavaarena'),
        quagmire: t('dstServerList.mode.quagmire'),
        OceanFishing: t('dstServerList.mode.oceanFishing'),
        starvingfloor: t('dstServerList.mode.starvingFloor')
    }

    const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
    const onSelectChange = (newSelectedRowKeys: Key[]) => {
        console.log('selectedRowKeys changed: ', newSelectedRowKeys);
        setSelectedRowKeys(newSelectedRowKeys);
    };
    const rowSelection = {
        selectedRowKeys,
        onChange: onSelectChange,
    };
    const _hasSelected = selectedRowKeys.length > 0;; void _hasSelected;

    const [rows, setRows] = useState<ServerRow[]>([]);
    const [tableLoading, setTableLoading] = useState(true);
    const [pagination, setPagination] = useState({current: 1, pageSize: 10, total: 0});
    const loadRows = async (current: number = 1, pageSize: number = 10) => {
        try {
            const result = await dstHomeListApi({current, pageSize}) as ServerListResult;
            setRows(result.data);
            setPagination({current, pageSize, total: result.total});
        } finally {
            setTableLoading(false);
        }
    };

    useEffect(() => {
        loadRows();
    }, []);

    // 对话框的loading
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // 房间信息
    const [homeInfo, setHomeInfo] = useState<DstHomeInfo>({});

    const handleOk = () => {
        setIsModalOpen(false);
    };
    const handleCancel = () => {
        setIsModalOpen(false);
        setLoading(true)
    };

    const viewHomeDetail = (record: ServerRow) => {
        console.log(record.__rowId)
        console.log(record.region)

        setIsModalOpen(true);

        dstHomeDetailApi({
            rowId: record.__rowId,
            region: record.region
        }).then((response: string) => {
            setLoading(false)
            const responseData = JSON.parse(response) as DstHomeInfo
            const {success} = responseData
            if (success) {
                setHomeInfo(responseData)
            } else {
                message.warning(t('dstServerList.kleiTimeout'))
                setIsModalOpen(false)
            }

        })
    }

    const columns: ColumnConfig[] = [
        {
            title: t('dstServerList.column.name'),
            dataIndex: 'name',
            key: 'name',
            copyable: true,
            // ellipsis: true,
            width: 300,
            render: (_text, record) => {
                return (<div className={style.icon}>{record.name}</div>)
            }
        },
        {
            title: t('dstServerList.column.players'),
            key: 'maxconnections',
            valueEnum: PlayerPercentEnum,
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (
                <div>{record.connected}/{record.maxconnections}
                    <Image
                        preview={false}
                        width={20}
                        src="./assets/dst/players.png"
                    />

                </div>
            ),
            sorter: (a, b) => b.connected - a.connected,
            align: 'right '
        },
        {
            title: t('dstServerList.column.sortWay'),
            key: 'sort_way',
            dataIndex: 'sort_way',
            valueEnum: SortWayEnum,
            hideInTable: true,
            render: null,
        },
        {
            title: t('dstServerList.column.sortType'),
            key: 'sort_type',
            dataIndex: 'sort_type',
            valueEnum: SortTypeEnum,
            hideInTable: true,
            render: null,
        },
        {
            title: t('dstServerList.column.mode'),
            key: 'mode',
            valueEnum: GameModEnum,
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>{record.mode}</div>),
        },
        {
            title: t('dstServerList.column.season'),
            key: 'season',
            dataIndex: 'season',
            valueEnum: SeasonsEnum,
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>
                {record.season === 'spring' && (
                    // <div>春季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="./assets/dst/spring.png"
                    />
                )}
                {record.season === 'summer' && (
                    // <div>夏季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="./assets/dst/summer.png"
                    />
                )}
                {record.season === 'autumn' && (
                    // <div>秋季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="./assets/dst/autumn.png"
                    />
                )}
                {record.season === 'winter' && (
                    // <div>冬季</div>
                    <Image
                        preview={false}
                        width={28}
                        src="./assets/dst/winter.png"
                    />
                )}

            </div>),
        },
        {
            disable: true,
            title: t('dstServerList.column.password'),
            key: 'password',
            dataIndex: 'password',
            filters: true,
            onFilter: true,
            ellipsis: true,
            valueEnum: PasswordEnum,
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>
                {record.password === 1 && (
                    <Image
                        preview={false}
                        width={28}
                        src="./assets/dst/password.png"
                    />

                    // <LockOutlined />
                )}
            </div>),
        },
        {
            disable: true,
            title: t('dstServerList.column.mods'),
            key: 'mod',
            dataIndex: 'mods',
            filters: true,
            onFilter: true,
            ellipsis: true,
            valueType: 'select',
            valueEnum: {
                "": {
                    key: '1115',
                    text: t('dstServerList.mods.any'),
                    status: -1,
                },
                "0": {
                    key: '1113',
                    text: t('dstServerList.mods.no'),
                    status: 0,
                },
                "1": {
                    key: '1114',
                    text: t('dstServerList.mods.yes'),
                    status: 1,
                },

            },
            // eslint-disable-next-line no-unused-vars
            render: (_text, record) => (<div>
                {record.mods === 1 && (
                    <Image
                        preview={false}
                        width={28}
                        src="./assets/dst/mods.png"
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
                (<div key="action">
                    <Button type="link" onClick={() => {
                        viewHomeDetail(record)
                    }} key={record.__rowId}>{t('dstServerList.viewDetail')}</Button>

                </div>)
            ],
        },
    ];
    const tableColumns: TableColumnsType<ServerRow> = columns
        .filter((column) => !column.hideInTable)
        .map((column) => {
            const {valueEnum, filters, align, render, ...tableColumn} = column;
            const filterOptions = filters
                ? Object.entries(valueEnum || {}).map(([value, entry]) => ({
                    value,
                    text: typeof entry === 'string' ? entry : entry.text || value,
                }))
                : undefined;
            return {
                ...tableColumn,
                ...(align ? {align: align as 'left' | 'center' | 'right'} : {}),
                render: render ?? undefined,
                filters: filterOptions,
                onFilter: filterOptions
                    ? (value: Key | boolean, record: ServerRow) => String(record[tableColumn.dataIndex || tableColumn.key]) === String(value)
                    : undefined,
            };
        });


    return (
        <ConfigProvider locale={currentLocale}>
            <>
                <Modal
                    getContainer={false}
                    open={isModalOpen}
                    footer={null}
                    onOk={handleOk}
                    onCancel={handleCancel}
                    width={800}
                >
                    <Skeleton title loading={loading} active>
                        <div
                            style={{height: 600}}>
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
                    rowKey="__rowId"
                    pagination={{
                        ...pagination,
                        showSizeChanger: true,
                        onChange: (current: number, pageSize: number) => {
                            setTableLoading(true);
                            void loadRows(current, pageSize);
                        },
                    }}
                    rowSelection={{type: 'radio', ...rowSelection}}
                />
            </>
        </ConfigProvider>
    );

};

export default DstServerList
