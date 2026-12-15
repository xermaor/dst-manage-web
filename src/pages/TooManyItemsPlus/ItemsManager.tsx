import {useEffect, useState, useMemo} from "react";
import { Alert, Col, Image, Input, InputNumber, Row, Select, Space, Tabs, Skeleton, Empty } from "antd";
import { message } from '../../lib/feedback';
import {useTranslation} from "react-i18next";
import ItemsList from "./ItemsList";
import {getCategoryLabel} from "../../utils/translate.ts";
import {usePlayerListStore} from "../../store/usePlayerListStore.tsx";
import {getOnlinePlayers} from "../../api/validated/game";
import {getErrorText} from "../../lib/http";
import type {Player} from "../../types";
import {dstRoles} from "../../types/dst.ts";
import {Card} from "antd";
import {useLevelsStore} from "../../store/useLevelsStore.tsx";
import styles from './ItemsManager.module.css';

const EMPTY_FILTER_CATEGORIES: string[] = [];

interface ItemsManagerProps {
    /** 物品数据 */
    dataSource: Record<string, Record<string, string>>;
    /** 需要过滤掉的分类名称列表 */
    filterCategories?: string[];
    /** 警告提示信息 */
    warningMessage?: string;
    /** 数据加载状态 */
    isLoading?: boolean;
}

export default function ItemsManager({
    dataSource,
    filterCategories = EMPTY_FILTER_CATEGORIES,
    warningMessage,
    isLoading = false
}: ItemsManagerProps) {
    const {t} = useTranslation();


    const [keyword, setKeyword] = useState('');
    const [kuId, setKuId] = useState<string>();
    const [amount, setAmount] = useState<number>(1);
    const [isLoadingPlayers, setIsLoadingPlayers] = useState<boolean>(true);

    const playerList = usePlayerListStore((state) => state.playerList);
    const setPlayerList = usePlayerListStore((state) => state.setPlayerList);

    const levels = useLevelsStore((state) => state.levels)
    const notHasLevels = levels === undefined || levels === null || levels.length === 0
    const [levelName, setLevelName] = useState(notHasLevels?"":levels[0].key)

    // Fetch online players
    useEffect(() => {
        void getOnlinePlayers()
            .then((players) => {
                const list = players as unknown as Player[];
                setPlayerList(list);
                if (list.length > 0) {
                    setKuId(list[0].kuId);
                }
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error));
            })
            .finally(() => {
                setIsLoadingPlayers(false);
            });
    }, [setPlayerList]);

    const data = useMemo(() => {
        const next = { ...dataSource };
        filterCategories.forEach(name => delete next[name]);
        return next;
    }, [dataSource, filterCategories]);

    const filteredData = useMemo(() => {
        const trimmed = keyword.trim();
        if (!trimmed) return data;
        return Object.entries(data).reduce((acc, [key, items]) => {
            const filteredItems = Object.fromEntries(
                Object.entries(items).filter(([, value]) => value.includes(trimmed))
            );
            if (Object.keys(filteredItems).length > 0) {
                acc[key] = filteredItems;
            }
            return acc;
        }, {} as Record<string, Record<string, string>>);
    }, [data, keyword]);

    // Get selected player info
    const selectedPlayer = useMemo(() => {
        return playerList.find(player => player.kuId === kuId);
    }, [playerList, kuId]);

    const tabItems = useMemo(() => {
        return Object.keys(filteredData).map(key => ({
            key,
            label: getCategoryLabel(key),
            children: <ItemsList levelName={levelName ?? ""} items={filteredData[key]} kuId={kuId} amount={amount} />
        }));
    }, [filteredData, levelName, kuId, amount]);

    return (
        <Card>
            {isLoading ? (
                <Skeleton active paragraph={{ rows: 6 }} />
            ) : (
                <>
                    <Row gutter={[16, 16]}>
                        <Col xs={24} sm={12} md={12} lg={16} xl={16}>
                            <Space size={16} wrap>
                                {isLoadingPlayers ? (
                                    <>
                                        <Skeleton.Input active size="default" className={styles.skeletonField} />
                                        <Skeleton.Input active size="default" className={styles.skeletonField} />
                                        <Skeleton.Input active size="default" className={styles.skeletonField} />
                                    </>
                                ) : (
                                    <>
                                        <Select
                                            className={styles.field}
                                            onChange={value => setLevelName(value)}
                                            defaultValue={notHasLevels ? "" : levels[0].levelName}
                                            options={levels.map(level => ({
                                                value: level.key,
                                                label: level.levelName,
                                            }))}
                                            disabled={notHasLevels}
                                        />
                                        <Select
                                            value={kuId}
                                            className={styles.field}
                                            options={playerList.map(player => ({
                                                value: player.kuId,
                                                label: player.name
                                            }))}
                                            onChange={value => setKuId(value)}
                                            disabled={playerList.length === 0}
                                            notFoundContent={
                                                <Empty
                                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                                    description={t('tooManyItems.noOnlinePlayers')}
                                                />
                                            }
                                        />
                                        <InputNumber
                                            className={styles.field}
                                            min={1}
                                            max={99}
                                            defaultValue={1}
                                            onChange={value => setAmount(value || 1)}
                                            suffix={t('tooManyItems.unitCount')}
                                        />
                                        {selectedPlayer && (
                                            <>
                                                <span>day: {selectedPlayer.day || 0}</span>
                                                <Image
                                                    preview={false}
                                                    width={48}
                                                    src={dstRoles[`${selectedPlayer.role}`] || dstRoles.mod}
                                                    alt={selectedPlayer.name}
                                                />
                                            </>
                                        )}
                                    </>
                                )}
                            </Space>
                        </Col>
                        <Col xs={24} sm={12} md={12} lg={8} xl={8}>
                            <Input
                                placeholder={t('tooManyItems.filterPlaceholder')}
                                onChange={e => setKeyword(e.target.value)}
                                allowClear
                                disabled={isLoading}
                            />
                        </Col>
                    </Row>
                    <br/>
                    {warningMessage && (
                        <>
                            <Alert
                                type="info"
                                title={warningMessage}
                                showIcon
                                closable
                            />
                            <br />
                        </>
                    )}
                    {Object.keys(filteredData).length === 0 ? (
                        <Empty description={t('tooManyItems.noMatchingItems')} />
                    ) : (
                        <Tabs items={tabItems} tabPlacement="start" />
                    )}
                </>
            )}
        </Card>
    );
}