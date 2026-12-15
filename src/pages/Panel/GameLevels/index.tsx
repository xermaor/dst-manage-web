import { useEffect, useState } from 'react';
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {
    Avatar, Button,
    Card,
    Flex,
    List,
    message,
    Popconfirm,
    Progress,
    Space,
    Spin,
    Switch,
    Tag,
    Tooltip
} from 'antd';
import {ClearOutlined, PlayCircleOutlined, PoweroffOutlined} from '@ant-design/icons';

import {parse} from "lua-json";

import {cleanLevelApi, getLevelStatusApi, startAllLevelApi, startLevelApi} from "../../../api/level.tsx";
import {useLevelsStore} from "../../../store/useLevelsStore.tsx";
import type {Level as StoreLevel} from "../../../store/useLevelsStore.tsx";
import {useThemeConfigStore} from "../../../store/useThemeConfigStore.tsx";
import type {TableColumnsType} from "antd";
import type {ApiResponse} from "../../../type";

interface ProcessStat {
    RSS?: number;
    VSZ?: number;
    memUage?: number;
    cpuUage?: number;
    [key: string]: unknown;
}

interface LevelStatusRecord {
    uuid: string;
    levelName: string;
    leveldataoverride?: string;
    ps?: ProcessStat;
    Ps?: ProcessStat;
    status: boolean;
    modoverrides?: string;
}

interface LevelInfo {
    key: string;
    uuid: string;
    levelName: string;
    location?: string;
    ps?: ProcessStat;
    Ps?: ProcessStat;
    status: boolean;
    leveldataoverride?: string;
    modoverrides?: string;
    [key: string]: unknown;
}

type PendingAction = 'starting' | 'stopping';

function formatData(data: number | string, num: number) {
    const numValue = Number(data)
    return Number.isFinite(numValue) ? numValue.toFixed(num) : (0).toFixed(num)
}

function roundTo(value: number | string | undefined, digits: number = 1) {
    const numValue = Number(value)
    if (!Number.isFinite(numValue)) return 0
    const factor = 10 ** digits
    return Math.round(numValue * factor) / factor
}


export default () => {

    const levels = useLevelsStore((state) => state.levels) as unknown as LevelInfo[]
    const setLevels = useLevelsStore((state) => state.setLevels)

    const normalizeLevels = (data: LevelStatusRecord[]): LevelInfo[] => {
        return data.map((level: LevelStatusRecord) => {
            const item: LevelInfo = {
                key: level.uuid,
                uuid: level.uuid,
                levelName: level.levelName,
                location: '未知' as string | undefined,
                ps: level.ps,
                Ps: level.Ps,
                status: level.status
            }
            try {
                const parsed = parse(level.leveldataoverride ?? '') as { location?: string }
                item.location = parsed.location
            } catch (error: unknown) {
                console.log(error)
            }
            return item
        })
    }

    const refreshLevelStatus = () => {
        return getLevelStatusApi(undefined)
                .then((resp: ApiResponse<LevelStatusRecord[]>) => {
                    if (resp.code === 200) {
                        const items = normalizeLevels(resp.data ?? [])
                        setLevels(items as unknown as StoreLevel[])
                        return items
                    }
                    return []
                })
                .catch((error: unknown) => {
                    console.log(error)
                    message.error(t('panel.refreshLevelStatus.error'))
                    return []
                })
    }

    useEffect(() => {
        refreshLevelStatus()
        const timerId = setInterval(() => {
            refreshLevelStatus()
        }, 3000)

        return () => {
            clearInterval(timerId); // 组件卸载时清除定时器
        };
    }, [])

    const {cluster} = useParams()
    const [spin, setSpin] = useState(false)
    const [pendingActions, setPendingActions] = useState<Record<string, PendingAction | undefined>>({})
    const {t} = useTranslation()

    const setLevelPending = (uuid: string, action: PendingAction | null) => {
        setPendingActions((prev) => {
            const next = {...prev}
            if (action) {
                next[uuid] = action
            } else {
                delete next[uuid]
            }
            return next
        })
    }

    const waitForLevelStatus = async (uuid: string, expectedStatus: boolean, attempts: number = 12) => {
        for (let i = 0; i < attempts; i++) {
            const items = await refreshLevelStatus()
            const level = items.find((item) => item.uuid === uuid)
            if (level && level.status === expectedStatus) {
                return true
            }
            await new Promise<void>((resolve) => setTimeout(resolve, 1000))
        }
        return false
    }

    const statusOnClick = async (checked: boolean, _event: unknown, levelName: string, uuid: string) => {
        const prefix = checked ? t('panel.start.up') : t('panel.start.down')
        setLevelPending(uuid, checked ? 'starting' : 'stopping')
        try {
            const resp = await startLevelApi(cluster || "", uuid, checked)
            if (resp.code !== 200) {
                message.error(`${prefix} ${levelName}${t('panel.failed')} ${resp.msg || ''}`)
                await refreshLevelStatus()
                return
            }

            const ok = await waitForLevelStatus(uuid, checked)
            if (ok) {
                message.success(`${prefix} ${levelName}`)
            } else {
                message.error(`${prefix} ${levelName}${t('panel.failed')}：${t('panel.processStatusUnconfirmed')}`)
            }
        } catch (error: unknown) {
            console.log(error)
            message.error(`${prefix} ${levelName}${t('panel.failed')}`)
            await refreshLevelStatus()
        } finally {
            setLevelPending(uuid, null)
        }
    }

    const _columns: Array<TableColumnsType<LevelInfo>[number] & { hideInSearch?: boolean }> = [
        {
            title: t('panel.levelName'),
            dataIndex: 'levelName',
            key: 'levelName',
            hideInSearch: true,
            render: (text: string, record: LevelInfo) => (
                <div style={{wordWrap: 'break-word', wordBreak: 'break-word'}}>
                    <Tooltip placement="rightTop"
                             title={(<div>
                                 <div>
                                     <Space size={8}>
                                         <span>{`${t('panel.mem')}: ${formatData((record.Ps?.RSS ?? 0) / 1024, 2)}MB`}</span>
                                         <span>{t('panel.virtualMem', {n: formatData((record.Ps?.VSZ ?? 0) / 1024, 2)})}</span>
                                     </Space>
                                     <Progress percent={roundTo(record.Ps?.memUage, 1)} size={'small'}/>
                                 </div>
                                 <div>
                                     {t('panel.cpuUsage')}: <Progress type="circle" percent={roundTo(record.Ps?.cpuUage, 1)} size={40}/>
                                 </div>
                             </div>)}>
                        {record.status && <Tag color={'green'}>{text}</Tag>}
                        {!record.status && <Tag color={'default'}>{text}</Tag>}
                    </Tooltip>
                </div>
            ),
        },
        {
            title: t('panel.mem'),
            dataIndex: 'mem',
            key: 'mem',
            render: (_: unknown, record: LevelInfo) => (
                <>
                    <span>{`${formatData((record.Ps?.RSS ?? 0) / 1024, 2)}MB`}</span>
                </>
            ),
        },
        {
            title: t('panel.action'),
            key: 'action',
            hideInSearch: true,
            render: (_: unknown, record: LevelInfo) => (
                <Space size="middle" wrap>
                    <Popconfirm
                        title={t('panel.clearLevel.confirm.title', {levelName: record.levelName})}
                        description={t('panel.clearLevel.confirm.desc')}
                        onConfirm={() => {
                            const levels: string[] = []
                            levels.push(record.uuid)
                            cleanLevelApi(cluster, levels)
                                .then((resp: ApiResponse<void>) => {
                                    if (resp.code === 200) {
                                        message.success(t('panel.clear.success'))
                                    } else {
                                        message.error(t('panel.clear.error'))
                                    }
                                })
                                .catch((error: unknown) => {
                                    console.log(error)
                                    message.error(t('panel.clear.error'))
                                })
                        }}
                        onCancel={() => {

                        }}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                    >
                        <Button icon={<ClearOutlined/>} danger size={'small'}>{t('panel.clear')}</Button>
                    </Popconfirm>

                    <Switch checked={pendingActions[record.uuid] === 'starting' ? true : pendingActions[record.uuid] === 'stopping' ? false : record.status}
                            loading={Boolean(pendingActions[record.uuid])}
                            disabled={Boolean(pendingActions[record.uuid])}
                            checkedChildren={pendingActions[record.uuid] === 'starting' ? t('panel.starting') : t('panel.run')}
                            unCheckedChildren={pendingActions[record.uuid] === 'stopping' ? t('panel.stopping') : t('panel.stop')}
                            onClick={(checked, event) => {
                                statusOnClick(checked, event, record.levelName, record.uuid)
                            }}
                    />
                </Space>
            ),
        },
    ];; void _columns;


    function getLevelObject(value: string): { location?: string } {
        value = value.replace(/\n/g, "")
        try {
            return parse(value) as { location?: string }
        } catch (error: unknown) {
            return {}
        }
    }

    const {themeConfig} = useThemeConfigStore();

    function GetLevelIcon(level: LevelInfo) {

        const levelObject = getLevelObject(level?.leveldataoverride || '');
        const location = levelObject?.location
        if (location === 'forest') {
            return(
                <Avatar
                    style={{
                        backgroundColor: "#2E7D32",
                    }}
                    shape="square"
                    size={32}
                >
                    🌲
                </Avatar>
            )
        } else if (location === 'cave') {
            return(
                <Avatar
                    style={{
                        backgroundColor: "#ECEFF1",
                    }}
                    size={32}
                >
                    🕳️
                </Avatar>
            )
        }
        return (
            <Avatar
                style={{
                    backgroundColor: themeConfig.colorPrimary,
                }}
                shape="square"
                size={32}
            >
                {level.levelName[0]}
            </Avatar>
        )
    }

    return (
        <Card title={t('panel.levelList')}
                 extra={<Space wrap>
                     <Popconfirm
                         title={t('panel.start.all')}
                         onConfirm={() => {
                             setSpin(true)
                            startAllLevelApi("", true)
                                .then((resp: ApiResponse<void>) => {
                                     if (resp.code === 200) {
                                         message.success(t('panel.startAll.success'))
                                     } else {
                                         message.error(t('panel.startAll.error'))
                                     }
                                     setSpin(false)
                                     setTimeout(refreshLevelStatus, 800)
                                 })
                                .catch((error: unknown) => {
                                    console.log(error)
                                    message.error(t('panel.startAll.error'))
                                     setSpin(false)
                                     setTimeout(refreshLevelStatus, 800)
                                 })
                         }}
                         onCancel={() => {
                         }}
                         okText={t('panel.y')}
                         cancelText={t('panel.n')}
                     >
                         <Button
                             type="primary"
                             icon={<PlayCircleOutlined/>}
                         >
                             {t('panel.start.all')}
                         </Button>
                     </Popconfirm>

                     <Popconfirm
                         title={t('panel.stop.all')}
                         onConfirm={() => {
                             setSpin(true)
                            startAllLevelApi("", false)
                                .then((resp: ApiResponse<void>) => {
                                     if (resp.code === 200) {
                                         message.success(t('panel.stopAll.success'))
                                     } else {
                                         message.error(t('panel.stopAll.error'))
                                     }
                                     setSpin(false)
                                     setTimeout(refreshLevelStatus, 800)
                                 })
                                .catch((error: unknown) => {
                                    console.log(error)
                                    message.error(t('panel.stopAll.error'))
                                     setSpin(false)
                                     setTimeout(refreshLevelStatus, 800)
                                 })
                         }}
                         onCancel={() => {
                         }}
                         okText={t('panel.y')}
                         cancelText={t('panel.n')}
                     >
                         <Button
                             type="primary"
                             icon={<PoweroffOutlined/>}
                         >
                             {t('panel.stop.all')}
                         </Button>
                     </Popconfirm>
                 </Space>}
        >

            <Spin spinning={spin}>
                <List
                    pagination={{
                        position: "bottom",
                        align: "end",
                        showSizeChanger: true,
                        total: levels?.length,
                        pageSizeOptions: [5, 10, 20, 50, 100]
                    }}
                    dataSource={levels}
                    renderItem={(record: LevelInfo) => (
                        <List.Item>
                            <Card style={{width: '100%'}} className={'dst'}>
                                <div>
                                    <Flex justify={"space-between"}>
                                        <div>
                                            <Space>
                                                <div>
                                                    <Tooltip placement="rightTop"
                                                             title={(<div>
                                                                 <div>
                                                                     <Space size={8}>
                                                                         <span>{`${t('panel.mem')}: ${formatData((record.Ps?.RSS ?? 0) / 1024, 2)}MB`}</span>
                                                                         <span>{t('panel.virtualMem', {n: formatData((record.Ps?.VSZ ?? 0) / 1024, 2)})}</span>
                                                                     </Space>
                                                                     <Progress percent={record.Ps?.memUage ?? 0}
                                                                               size={'small'}/>
                                                                 </div>
                                                                 <div>
                                                                     {t('panel.cpuUsage')}: <Progress type="circle"
                                                                                    percent={record.Ps?.cpuUage ?? 0}
                                                                                    size={40}/>
                                                                 </div>
                                                             </div>)}>
                                                        {GetLevelIcon(record)}
                                                    </Tooltip>
                                                </div>
                                                <div>
                                                    {record.status && <Tag color={'green'} bordered={false}>{record.levelName}</Tag>}
                                                    {!record.status && <Tag color={'default'} bordered={false}>{record.levelName}</Tag>}
                                                    <div style={{fontSize: 12}}>
                                                        <>
                                                            <span>{`${formatData((record.Ps?.RSS ?? 0) / 1024, 2)}MB`}</span>
                                                        </>
                                                    </div>
                                                </div>
                                            </Space>
                                        </div>
                                        <div>
                                            <Space size="middle" wrap>
                                                <Popconfirm
                                                    title={t('panel.clearLevel.confirm.title', {levelName: record.levelName})}
                                                    description={t('panel.clearLevel.confirm.desc')}
                                                    onConfirm={() => {
                                                        const levels: string[] = []
                                                        levels.push(record.uuid)
                                                        cleanLevelApi(cluster, levels)
                                                            .then((resp: ApiResponse<void>) => {
                                                                if (resp.code === 200) {
                                                                    message.success(t('panel.clear.success'))
                                                                } else {
                                                                    message.error(t('panel.clear.error'))
                                                                }
                                                            })
                                                            .catch((error: unknown) => {
                                                                console.log(error)
                                                                message.error(t('panel.clear.error'))
                                                            })
                                                    }}
                                                    onCancel={() => {

                                                    }}
                                                    okText={t('panel.y')}
                                                    cancelText={t('panel.n')}
                                                >
                                                    <Button icon={<ClearOutlined/>} danger
                                                            type={'text'}>{t('panel.clear')}</Button>
                                                </Popconfirm>

                                                <Switch checked={pendingActions[record.uuid] === 'starting' ? true : pendingActions[record.uuid] === 'stopping' ? false : record.status}
                                                        loading={Boolean(pendingActions[record.uuid])}
                                                        disabled={Boolean(pendingActions[record.uuid])}
                                                        checkedChildren={pendingActions[record.uuid] === 'starting' ? t('panel.starting') : t('panel.run')}
                                                        unCheckedChildren={pendingActions[record.uuid] === 'stopping' ? t('panel.stopping') : t('panel.stop')}
                                                        onClick={(checked, event) => {
                                                            statusOnClick(checked, event, record.levelName, record.uuid)
                                                        }}
                                                />
                                            </Space>
                                        </div>
                                    </Flex>
                                </div>
                            </Card>
                        </List.Item>
                    )}
                />
            </Spin>
        </Card>
    )
}