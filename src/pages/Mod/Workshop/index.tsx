
import {useEffect, useState, type Dispatch, type SetStateAction} from 'react';
import {App, Row, Col, Card, Input, Pagination, Button, Empty, Spin, Select} from 'antd';
import {StarFilled} from '@ant-design/icons';

import {useTranslation} from "react-i18next";

import {getModInfo, searchMods} from '../../../api/validated/mod';
import {getErrorText} from "../../../lib/http";
import {format} from "../../../utils/dateUitls";
import {fShortenNumber} from "../../../utils/formatNumber";
import type {ModInfo, WorkshopModInfo} from "../types";
import styles from './index.module.css';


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
            className={styles.modCard}
            cover={<div className={styles.cardCover}>
                <a
                    target={'_blank'}
                    href={workshopUrl}
                    rel="noreferrer"
                    onClick={(event) => event.stopPropagation()}>
                    <img alt="example" className={styles.cardImage} src={modinfo.img} onError={(e) => {
                        e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="160"%3E%3Crect fill="%23f0f0f0" width="160" height="160"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" fill="%23999"%3ENo Image%3C/text%3E%3C/svg%3E';
                    }}/>
                </a>
            </div>}
        >
            <Meta
                title={<div className={styles.modTitle}>{modinfo.name}</div>}
                className={styles.cardMeta}
            />

            <div className={styles.authorRow}>
                {t('mod.author')}: {authorText}
            </div>

            {modinfo.vote && (
                <div className={styles.metaRow}>
                    <StarFilled className={styles.starIcon}/>
                    {modinfo.vote.star} <span className={styles.voteCount}>({fShortenNumber(modinfo.vote.num)})</span>
                </div>
            )}

            <div className={styles.metaRow}>
                {t('mod.subscriptions')}: {fShortenNumber(modinfo.sub)}
            </div>

            <div className={styles.metaRow}>
                ⭐ {t('mod.favorites')}: {fShortenNumber(favoriteCount)}
            </div>

            <div className={styles.lastMetaRow}>
                {format(modinfo.time * 1000)}
            </div>

            <div className={styles.cardAction}>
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

    const { message } = App.useApp();

    useEffect(() => {
        updateModList("", 1, pageSize, "hot")
    }, [])

    const subscribe = (
        modId: string,
        modName: string,
        addModList: Dispatch<SetStateAction<ModInfo[]>>,
        setLoading: Dispatch<SetStateAction<boolean>>
    ) => {
        message.open({
            type: 'loading',
            content: `${t('mod.subscribing')} ${modName}`,
            duration: 0,
        });
        setLoading(true)
        // message.info(`正在订阅 ${modName}`)
        getModInfo(lang, modId).then((modData) => {
            const data = modData as unknown as ModInfo
            data.installed = true
            addModList((current) => {
                const newData: ModInfo[] = []
                current.forEach((item)=>{
                    if (item.modid !== data.modid) {
                        newData.push(item)
                    }
                })
                newData.push(data)
                return [... newData]
            })

            // Dismiss manually and asynchronously
            setTimeout(message.destroy, 1);
            message.success(`${t('mod.subscribe.ok')} ${modName}`)
            setLoading(false)
        }).catch((error: unknown) => {
            setTimeout(message.destroy, 1);
            message.warning(`${t('mod.subscribe.error')} ${modName}`)
            setLoading(false)
            console.log(error)
        })
    }

    const updateModList = (text: string, page: number, pageSize: number, sortBy: string = sort) => {
        setSearching(true)
        searchMods(lang, text, page, pageSize, sortBy).then((result) => {
            setModList(result.data as unknown as WorkshopModInfo[])
            setPage(result.page)
            setPageSize(result.size)
            setTotal(result.total)
        }).catch((error: unknown) => {
            console.log(error)
            message.error(`${t('mod.search.error')}: ${getErrorText(error)}`)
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
            <div className={styles.toolbar}>
                <Search
                    placeholder={t('mod.search.placeholder')}
                    allowClear
                    enterButton
                    loading={searching}
                    onSearch={onSearch}
                    className={styles.searchInput}
                />
                <Select
                    value={sort}
                    onChange={onSortChange}
                    className={styles.sortSelect}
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
                        className={styles.emptyState}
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
                                className={styles.pagination}
                            />
                        )}
                    </>
                )}
            </Spin>
        </>
    );
};
