/* eslint-disable react/prop-types */
import {useEffect, useState, type Dispatch, type SetStateAction} from 'react';
import {Row, Col, Card, Input, Pagination, Button, message, Empty, Spin, Select} from 'antd';
import {StarFilled} from '@ant-design/icons';
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";

import {getModInfo, searchMod} from '../../../api/modApi.tsx';
import {format} from "../../../utils/dateUitls";
import {fShortenNumber} from "../../../utils/formatNumber";
import type {ApiResult, ModInfo, WorkshopModInfo, WorkshopSearchPage} from "../types";


const {Search} = Input;
const {Meta} = Card;

const extractAuthorId = (authorUrl?: string) => {
    if (!authorUrl) return '';
    const match = authorUrl.match(/profiles\/(\d+)/);
    return match ? match[1] : '';
};

interface ModCard2Props {
    modinfo: WorkshopModInfo;
    addModList: Dispatch<SetStateAction<ModInfo[]>>;
    subscribe: (modId: string, modName: string, addModList: Dispatch<SetStateAction<ModInfo[]>>, setLoading: Dispatch<SetStateAction<boolean>>) => void;
}

const ModCard2 = ({modinfo, addModList, subscribe}: ModCard2Props) => {

    const { t } = useTranslation()

    const [loading, setLoading] = useState(false)
    const workshopUrl = `https://steamcommunity.com/sharedfiles/filedetails/?id=${modinfo.id}`
    const openWorkshop = () => window.open(workshopUrl, '_blank', 'noopener,noreferrer')
    const authorId = extractAuthorId(modinfo.author);
    const authorText = authorId || modinfo.author || '-'
    const favoriteCount = modinfo?.vote?.num ?? modinfo?.favorited ?? modinfo?.favorite ?? 0

    return (
        <Card
            key={modinfo.id}
            hoverable
            onClick={openWorkshop}
            style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
            }}
            cover={<div style={{padding: '12px 12px 0 12px'}}>
                <a
                    target={'_blank'}
                    href={workshopUrl}
                    rel="noreferrer"
                    onClick={(event) => event.stopPropagation()}>
                    <img alt="example" style={{
                        height: 160,
                        objectFit: 'cover',
                        width: '100%'
                    }} src={modinfo.img} onError={(e) => {
                        e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="160"%3E%3Crect fill="%23f0f0f0" width="160" height="160"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" fill="%23999"%3ENo Image%3C/text%3E%3C/svg%3E';
                    }}/>
                </a>
            </div>}
        >
            <Meta
                title={<div style={{
                    fontSize: '14px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                }}>{modinfo.name}</div>}
                style={{marginBottom: 8}}
            />

            <div style={{
                fontSize: '12px',
                color: '#999',
                marginBottom: 4,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
            }}>
                {t('mod.author')}: {authorText}
            </div>

            {modinfo.vote && (
                <div style={{
                    fontSize: '12px',
                    color: '#999',
                    marginBottom: 4,
                }}>
                    <StarFilled style={{color: '#faad14', marginRight: 4, fontSize: '10px'}}/>
                    {modinfo.vote.star} <span style={{marginLeft: 4}}>({fShortenNumber(modinfo.vote.num)})</span>
                </div>
            )}

            <div style={{
                fontSize: '12px',
                color: '#999',
                marginBottom: 4,
            }}>
                {t('mod.subscriptions')}: {fShortenNumber(modinfo.sub)}
            </div>

            <div style={{
                fontSize: '12px',
                color: '#999',
                marginBottom: 4,
            }}>
                ⭐ {t('mod.favorites')}: {fShortenNumber(favoriteCount)}
            </div>

            <div style={{
                fontSize: '12px',
                color: '#999',
                marginBottom: 12,
            }}>
                {format(modinfo.time * 1000)}
            </div>

            <div style={{marginTop: 'auto'}}>
                <Button
                    loading={loading}
                    type="primary"
                    size={'small'}
                    block
                    onClick={(event) => {
                        event.stopPropagation()
                        subscribe(modinfo.id, modinfo.name, addModList, setLoading)
                    }}
                >
                    {t('mod.subscribe')}
                </Button>
            </div>
        </Card>
    )
}

export default ({addModList}: {addModList: Dispatch<SetStateAction<ModInfo[]>>}) => {

    const { t } = useTranslation()
    const { i18n } = useTranslation();
    const lang = i18n.language;

    const [modList, setModList] = useState<WorkshopModInfo[]>([])
    const [pageSize, setPageSize] = useState(20)
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [text, setText] = useState("")
    const [sort, setSort] = useState('hot')
    const [searching, setSearching] = useState(false)

    const [messageApi, contextHolder] = message.useMessage();
    const {cluster} = useParams()

    useEffect(() => {
        updateModList("", 1, pageSize, "hot")
    }, [])

    const subscribe = (
        modId: string,
        modName: string,
        addModList: Dispatch<SetStateAction<ModInfo[]>>,
        setLoading: Dispatch<SetStateAction<boolean>>
    ) => {
        messageApi.open({
            type: 'loading',
            content: `${t('mod.subscribing')} ${modName}`,
            duration: 0,
        });
        setLoading(true)
        // message.info(`正在订阅 ${modName}`)
        getModInfo(lang, cluster, modId).then((data: ApiResult<ModInfo>) => {
            data.data.installed = true
            addModList((current) => {
                const newData: ModInfo[] = []
                current.forEach((item)=>{
                    if (item.modid !== data.data.modid) {
                        newData.push(item)
                    }
                })
                newData.push(data.data)
                return [... newData]
            })

            // Dismiss manually and asynchronously
            setTimeout(messageApi.destroy, 1);
            message.success(`${t('mod.subscribe.ok')} ${modName}`)
            setLoading(false)
        }).catch((error: unknown) => {
            setTimeout(messageApi.destroy, 1);
            message.warning(`${t('mod.subscribe.error')} ${modName}`)
            setLoading(false)
            console.log(error)
        })
    }

    const updateModList = (text: string, page: number, pageSize: number, sortBy: string = sort) => {
        setSearching(true)
        searchMod(lang, cluster, text, page, pageSize, sortBy).then((data: ApiResult<WorkshopSearchPage>) => {
            setModList(data.data.data)
            setPage(data.data.page)
            setPageSize(data.data.size)
            setTotal(data.data.total)
        }).catch((error: unknown) => {
            console.log(error)
            message.error(`${t('mod.search.error')}: ${error instanceof Error ? error.message : String(error)}`)
        }).finally(() => {
            setSearching(false)
        })
    }

    const onSearch = (text: string) => {
        setText(text)
        updateModList(text, 1, pageSize)
    }

    const onShowSizeChange = (current: number, pageSize: number) => {
        setPageSize(pageSize)
        setPage(current)
        updateModList(text, current, pageSize, sort)
    }

    const onChange = (page: number) => {
        setPage(page)
        updateModList(text, page, pageSize, sort)
    }

    const onSortChange = (value: string) => {
        setSort(value)
        setPage(1)
        updateModList(text, 1, pageSize, value)
    }

    return (
        <>
            {contextHolder}

            <div style={{display: 'flex', gap: '12px', marginBottom: '24px'}}>
                <Search
                    placeholder={t('mod.search.placeholder')}
                    allowClear
                    enterButton
                    loading={searching}
                    onSearch={onSearch}
                    style={{flex: 1}}
                />
                <Select
                    value={sort}
                    onChange={onSortChange}
                    style={{width: 150}}
                    options={[
                        {value: 'hot', label: t('mod.sort.hot')},
                        {value: 'subscribed', label: t('mod.sort.subscribed')},
                        {value: 'updated', label: t('mod.sort.updated')},
                        {value: 'newest', label: t('mod.sort.newest')},
                    ]}
                />
            </div>

            <Spin spinning={searching}>
                {modList.length === 0 && !searching ? (
                    <Empty
                        description={t('mod.empty')}
                        style={{marginTop: '100px'}}
                    />
                ) : (
                    <>
                        <Row gutter={[16, 16]}>
                            {modList.map((modinfo) => (
                                <Col key={modinfo.id} xs={24} sm={8} md={8} lg={4} xl={4}>
                                    <ModCard2 modinfo={modinfo} addModList={addModList} subscribe={subscribe}/>
                                </Col>
                            ))}
                        </Row>

                        {modList.length > 0 && (
                            <Pagination
                                onShowSizeChange={onShowSizeChange}
                                current={page}
                                pageSize={pageSize}
                                pageSizeOptions={['10', '20', '50', '100']}
                                showSizeChanger
                                showQuickJumper
                                onChange={onChange}
                                total={total}
                                style={{marginTop: '32px', marginBottom: '24px'}}
                            />
                        )}
                    </>
                )}
            </Spin>
        </>
    );
};
