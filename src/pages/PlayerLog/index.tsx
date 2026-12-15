import {useParams} from "react-router-dom";
import { useEffect, useState } from 'react';
import {Table, type TableColumnType} from 'antd';
import {Button, ConfigProvider, Image, message, Popconfirm, Space, Tag} from 'antd';

import {useTranslation} from "react-i18next";
import i18n from "i18next";
import type {Key} from "react";

import {deleteLogs, getPlayerLog} from '../../api/playerLogApi.tsx';
import {dstRoles, dstRolesMap} from '../../utils/dst.ts';
import {addBlackListPlayerListApi} from "../../api/playerApi.tsx";
import style from "../DstServerList2/index.module.css";
import HiddenText from "../Home/HiddenText/HiddenText";
import {getAntdLocale} from "../../locales/antdLocale";
import type {ApiResponse} from "../../types";

interface PlayerLogRecord {
    ID: string | number;
    name: string;
    role: string;
    kuId: string;
    steamId: string;
    CreatedAt: string;
    ip: string;
    action: string;
    actionDesc: string;
}

interface PlayerLogListResponse {
    data: PlayerLogRecord[];
    total: number;
}

type PlayerLogColumn = TableColumnType<PlayerLogRecord> & {
    copyable?: boolean;
    valueEnum?: Record<string, string>;
    search?: boolean;
    valueType?: string;
};


export default ()=> {

    const {t} = useTranslation()

    const playerActionEnum = {
        "[LeaveAnnouncement]": t('player.log.action.leave'),
        "[JoinAnnouncement]": t('player.log.action.join'),
        "[Say]": t('player.log.action.chat'),
        "[DeathAnnouncement]": t('player.log.action.death'),
        "[ResurrectAnnouncement]": t('player.log.action.resurrect'),
        "[Announcement]": t('player.log.action.system'),
    }

    const {cluster} = useParams()
    const currentLocale = getAntdLocale(i18n.resolvedLanguage || 'en');

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [data, setData] = useState<PlayerLogRecord[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
    const rowSelection = {
        selectedRowKeys,
        onChange: (selectedRowKeys: Key[], selectedRows: PlayerLogRecord[]) => {
            console.log(`selectedRowKeys: ${selectedRowKeys}`, 'selectedRows: ', selectedRows)
            setSelectedRowKeys(selectedRowKeys)
        },
    }
    const loadLogs = async (current: number = currentPage, size: number = pageSize) => {
        setLoading(true);
        try {
            const response = await getPlayerLog(cluster || "", {current, pageSize: size}) as ApiResponse<PlayerLogListResponse>;
            setData(response.data.data);
            setTotal(response.data.total);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadLogs();
    }, [cluster, currentPage, pageSize]);

    const columns: PlayerLogColumn[] = [
        {
            title: t('player.log.column.name'),
            dataIndex: 'name',
            key: 'name',
            copyable: true,
            render: (_text: unknown, record: PlayerLogRecord) => {
                return (<div className={style.icon}>{record.name}</div>)
            }
        },
        {
            title: t('player.log.column.role'),
            dataIndex: 'role',
            key: 'role',
            ellipsis: true,
            valueEnum: dstRolesMap,
            // eslint-disable-next-line no-unused-vars
            render: (_text: unknown, record: PlayerLogRecord) => (<div>
                <Image preview={false} width={36.8} src={dstRoles[record.role] || dstRoles.mod}/>
            </div>)
        },
        {
            title: t('player.log.column.kuId'),
            dataIndex: 'kuId',
            key: 'kuId',
            ellipsis: true,
            // <Text>{`${record.kuId.slice(0, 3)}***${record.kuId.slice(record.kuId.length - 2)}`}</Text>
            render: (_text: unknown, record: PlayerLogRecord) => <HiddenText text={record.kuId}/>
        },
        {
            title: t('player.log.column.steamId'),
            dataIndex: 'steamId',
            key: 'steamId',
            // ellipsis: true,
            align: 'left',
            // <span>{`${record.steamId.slice(0, 5)}***${record.steamId.slice(record.steamId.length - 2)}  `}</span>
            // eslint-disable-next-line no-unused-vars
            render: (_text: unknown, record: PlayerLogRecord) => (<div>
                <Space size={4}>
                    <HiddenText text={record.steamId}/>
                    <a
                        target={'_blank'}
                        href={`https://steamcommunity.com/profiles/${record.steamId}`}
                        style={{
                            background: 'url(./assets/dst/icon_button_normal.png)'
                        }} rel="noreferrer">
                        <Image preview={false} width={22}
                               src={'./assets/dst/steam_btn.png'}/>
                    </a>
                </Space>
            </div>)

        },
        {
            title: t('player.log.column.date'),
            render: (_text: unknown, record: PlayerLogRecord) => new Date(record.CreatedAt).toLocaleString(),
        },
        {
            title: t('player.log.column.ip'),
            dataIndex: 'ip',
            key: 'ip',
            valueType: 'string',
            render: (_text: unknown, record: PlayerLogRecord) => <HiddenText text={record.ip}/>
        },
        {
            title: t('panel.action'),
            dataIndex: 'action',
            key: 'action',
            valueEnum: playerActionEnum,
            // eslint-disable-next-line no-unused-vars
            render: (_text: unknown, record: PlayerLogRecord) => (<div>
                {record.action === '[JoinAnnouncement]' && <Tag color="magenta">{t('player.log.tag.join')}</Tag>}
                {record.action === '[LeaveAnnouncement]' && <Tag>{t('player.log.tag.leave')}</Tag>}
                {record.action === '[DeathAnnouncement]' && <Tag color="red">{t('player.log.tag.death')}</Tag>}
                {record.action === '[ResurrectAnnouncement]' && <Tag color="green">{t('player.log.tag.resurrect')}</Tag>}
                {record.action === '[Say]' && <Tag color="gold">{t('player.log.tag.chat')}</Tag>}
                {record.action === '[Announcement]' && <Tag color="geekblue">{t('player.log.tag.system')}</Tag>}
            </div>)
        },
        {
            title: t('player.log.column.actionDesc'),
            search: false,
            dataIndex: 'actionDesc',
            key: 'actionDesc',
            render: (text: string, _record: PlayerLogRecord) => (
                <div className={style.icon} style={{wordWrap: 'break-word', wordBreak: 'break-word'}}>
                    {text}
                </div>
            ),
        },
        {
            title: t('panel.action'),
            key: 'index',
            search: false,
            render: (_text: unknown, record: PlayerLogRecord) => (
                <div>
                    <Popconfirm
                        title={t('player.log.block.title')}
                        onConfirm={() => {
                            addBlackListPlayerListApi(cluster || "", [record.kuId])
                                .then((resp: ApiResponse<unknown>) => {
                                    if (resp.code === 200) {
                                        message.success(t('player.log.block.ok'))
                                    }
                                })
                        }}
                        onCancel={() => {
                        }}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                    >
                        <Button size={'small'} type={'primary'} danger disabled={record.action === '[Announcement]'}>{t('player.log.block')}</Button>
                    </Popconfirm>
                </div>)
        },
    ];


    return (
        <ConfigProvider locale={currentLocale}>
            <div style={{marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <strong>{t('player.log.title')}</strong>
                <Button type="primary" danger onClick={() => {
                    deleteLogs("", {ids: selectedRowKeys.filter((key): key is string | number => typeof key === 'string' || typeof key === 'number')}).then(async (response: ApiResponse<unknown>) => {
                        if (response.code === 200) {
                            message.success(t('player.log.delete.ok'));
                            setSelectedRowKeys([]);
                            await loadLogs();
                        }
                    });
                }}>
                    {t('player.log.delete')}
                </Button>
            </div>
            <Table
                scroll={{x: 500}}
                columns={columns}
                dataSource={data}
                loading={loading}
                rowKey="ID"
                rowSelection={rowSelection}
                pagination={{
                    current: currentPage,
                    pageSize,
                    total,
                    showSizeChanger: true,
                    onChange: (page: number, size: number) => {
                        setCurrentPage(page);
                        setPageSize(size);
                    },
                }}
            />
        </ConfigProvider>
    )
}
