import { useEffect, useState } from "react";
import {useTranslation} from "react-i18next";

import { Alert, Button, Image, Popconfirm, Select, Skeleton, Space, Spin, Table, Tag, type TableColumnsType } from "antd";
import { message } from '../../../lib/feedback';

import {deleteUgcModAcfFile, getUgcModAcf} from "../../../api/validated/mod";
import {getLevelStatuses} from "../../../api/validated/game";
import {getErrorText} from "../../../lib/http";
import {formatTimestamp} from "../../../utils/dateUitls";

interface UgcModWorkshop {
    img: string;
    name: string;
    workshopId: string;
    timeupdated: number;
    timelast: number;
    [key: string]: unknown;
}


export default () => {
    const { t } = useTranslation()


    const [acfworkshops, setAcfworkshops] = useState<UgcModWorkshop[]>([])
    const [levels, setLevels] = useState<Array<{key: string; uuid: string; levelName: string}>>([{key: "Master", uuid: "Master", levelName: "Master"}])
    const notHasLevels = levels === undefined || levels === null || levels.length === 0
    const [levelName, setLevelName] = useState(notHasLevels?"":levels[0].levelName)

    const [spin, setSpin] = useState(false)
    const [loading, setLoading] = useState(false)

    async function init() {
        setLoading(true)
        try {
            const statuses = await getLevelStatuses()
            setLevels(statuses.map((level) => ({
                key: level.uuid,
                uuid: level.uuid,
                levelName: level.levelName,
            })))
            const workshops = await getUgcModAcf(levelName)
            setAcfworkshops(workshops as unknown as UgcModWorkshop[])
        } catch (error) {
            message.error(getErrorText(error, t('mod.fetch.error')))
        } finally {
            setLoading(false)
        }
    }

    function queryAcf() {
        setSpin(true)
        void getUgcModAcf(levelName)
            .then((workshops) => {
                setAcfworkshops(workshops as unknown as UgcModWorkshop[])
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error, t('mod.fetch.error')))
            })
            .finally(() => setSpin(false))
    }

    useEffect( () => {
        init()
    }, [])

    const handleChange = (value: string) => {
        console.log(value)
        setLevelName(value)
    }

    const columns: TableColumnsType<UgcModWorkshop> = [
        {
            title: t('mod.ugc.image'),
            dataIndex: 'img',
            key: 'img',
            render:  (_: unknown, record: UgcModWorkshop) => (<Image preview={false} width={48} src={record.img} />),
        },
        {
            title: t('mod.ugc.name'),
            dataIndex: 'name',
            key: 'name',
        },
        {
            title: t('mod.ugc.workshopId'),
            dataIndex: 'workshopId',
            key: 'workshopId',
            render: (_: unknown, record: UgcModWorkshop) => (
                <a
                    target={'_blank'}
                    href={`https://steamcommunity.com/sharedfiles/filedetails/?id=${record.workshopId}`}
                    rel="noreferrer"
                >
                    {record.workshopId}
                </a>
            )
        },
        {
            title: t('mod.ugc.timeUpdated'),
            dataIndex: 'timeupdated',
            key: 'timeupdated',
            render: (_: unknown, record: UgcModWorkshop)=>(
                <>{formatTimestamp(record.timeupdated)}</>
            )
        },
        {
            title: t('mod.ugc.timeLast'),
            dataIndex: 'timelast',
            key: 'timelast',
            render: (_: unknown, record: UgcModWorkshop)=>(
                <>{formatTimestamp(record.timelast)}</>
            )
        },
        {
            title: t('mod.ugc.needUpdate'),
            key: 'tags',
            dataIndex: 'tags',
            render: (_: unknown,  record: UgcModWorkshop) => (
                <>
                    {record.timelast > record.timeupdated && (
                        <Tag color={'red'}>
                            <span>{t('panel.y')}</span>
                        </Tag>
                    )}
                    {record.timelast <= record.timeupdated && (
                        <Tag >
                            <span>{t('panel.n')}</span>
                        </Tag>
                    )}
                </>
            ),
        },
        {
            title: t('panel.action'),
            key: 'action',
            render: (_: unknown, record: UgcModWorkshop) => (
                <Space size="middle">
                    <Popconfirm
                        title={t('mod.ugc.delete.title')}
                        description={t('mod.ugc.delete.desc')}
                        onConfirm={() => {
                            void deleteUgcModAcfFile(levelName, record.workshopId)
                                .then(() => {
                                    message.success(t('mod.ugc.delete.success'))
                                    queryAcf()
                                })
                                .catch((error: unknown) => {
                                    message.warning(getErrorText(error, t('mod.delete.error')))
                                })
                        }}
                        onCancel={()=>{}}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                    >
                        <Button type="link">{t('mod.ugc.delete.title')}</Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ]

    return (
        <>
            <Skeleton loading={loading}>

                {notHasLevels && (
                    <span>{t('mod.ugc.no.levels')}</span>
                ) }

                {!notHasLevels && (
                    <Spin spinning={spin}>
                        <Skeleton loading={loading} active>
                            <Alert style={{
                                marginBottom: '4px'
                            }} title={t('mod.ugc.restart.tips')} type="info" showIcon closable />
                            <br/>
                            <Space size={8}>
                                <span>{t('mod.ugc.level')}</span>
                                <Select
                                    style={{
                                        width: 120,
                                    }}
                                    onChange={handleChange}
                                    defaultValue={notHasLevels?"":levels[0].levelName}
                                    options={levels.map((level)=>({
                                            value: level.key,
                                            label: level.levelName,
                                        }))}
                                />
                                <Button type={'primary'} onClick={() => queryAcf()}>{t('panel.query')}</Button>
                            </Space>
                            <br/><br/>
                            <Table scroll={{x: 500}} columns={columns} dataSource={acfworkshops} />
                        </Skeleton>
                    </Spin>
                )}
            </Skeleton>
        </>
    )
}