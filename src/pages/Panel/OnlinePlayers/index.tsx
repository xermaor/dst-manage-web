/* eslint-disable no-unused-vars */

import {useEffect, useState} from "react";
import {useTranslation} from "react-i18next";

import { Image, Skeleton, Button, Space, Spin, Select, List, Tag } from 'antd';

import {dstRoles} from '../../../utils/dst';
import style from "../../DstServerList/index.module.css";
import HiddenText from "../../Home/HiddenText/HiddenText";
import {useLevelsStore} from "../../../store/useLevelsStore.tsx";
import {usePlayerListStore} from "../../../store/usePlayerListStore.tsx";
import {getOnlinePlayers} from "../../../api/validated/game";
import {getErrorText} from "../../../lib/http";
import {message} from "antd";
import PlayerBtn from "./PlayerBtn.tsx";
import PlayerDetailDrawer from "./PlayerDetailDrawer.tsx";
import {Card} from "antd";
import type {Player} from "../../../types";

interface LevelInfo {
    key: string;
    levelName: string;
    status?: boolean;
    [key: string]: unknown;
}

const Online = () => {
    const {t} = useTranslation()

    const [loading, setLoading] = useState(true)
    const [spin, setSpin] = useState(false)

    const levels = useLevelsStore((state) => state.levels) as unknown as LevelInfo[]
    const playerList = usePlayerListStore((state) => state.playerList)
    const setPlayerList = usePlayerListStore((state) => state.setPlayerList)

    const notHasLevels = levels === undefined || levels === null || levels.length === 0
    const [levelName, setLevelName] = useState("")
    const activeLevelName = levelName || levels[0]?.key || ""
    const [detailPlayer, setDetailPlayer] = useState<Player | null>(null)

    useEffect(() => {
        getOnlinePlayers()
            .then((players) => {
                setPlayerList(players as unknown as Player[])
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error))
            })
            .finally(() => {
                setLoading(false)
            })
    }, [setPlayerList])

    const queryPlayers = async () => {
        setSpin(true)
        try {
            const players = await getOnlinePlayers(activeLevelName)
            setPlayerList(players as unknown as Player[])
        } catch (error) {
            message.error(getErrorText(error))
        } finally {
            setSpin(false)
        }
    }

    const queryAllPlayers = async () => {
        setSpin(true)
        try {
            const players = await getOnlinePlayers()
            setPlayerList(players as unknown as Player[])
        } catch (error) {
            message.error(getErrorText(error))
        } finally {
            setSpin(false)
        }
    }

    const handleChange = (value: string) => {
        setLevelName(value)
    }

    return (
        <Card
            title={t('panel.playerList')}
            extra={<Space size={8}>
                <Select
                    style={{
                        width: 120,
                    }}
                    onChange={handleChange}
                    value={activeLevelName || undefined}
                    options={levels.map((level: LevelInfo) => ({
                        value: level.key,
                        label: level.levelName,
                    }))}
                />
                <Button type={'primary'} size={'small'} onClick={() => void queryPlayers()}>{t('panel.query')}</Button>
                <Button type={'primary'} size={'small'} onClick={() => void queryAllPlayers()}>{t('panel.query_all')}</Button>
                <Tag color={'green'}>{playerList.length}</Tag>
            </Space>}>
            {notHasLevels && (
                <span>{t('panel.noLevelsAvailable')}</span>
            )}

            {!notHasLevels && (
                <Spin spinning={spin}>
                    <Skeleton loading={loading} active>
                        <List
                            pagination={{
                                position: "bottom",
                                align: "end",
                                showSizeChanger: true,
                                total: playerList.length,
                                pageSizeOptions: [5, 10, 20, 50, 100]
                            }}
                            dataSource={playerList}
                            renderItem={(item: Player) => (
                                <List.Item>
                                    <Space align="center" size={'middle'}>
                                        <div>
                                            <Image preview={false} width={48}
                                                   src={dstRoles[item.role] || dstRoles.mod}/>
                                        </div>
                                        <div className={style.icon}>
                                            {item.name}
                                        </div>
                                        <div>
                                                <span style={{color: '#1677ff'}}>
                                                    <HiddenText text={item.kuId}/>
                                                </span>
                                        </div>
                                    </Space>
                                    <div>{item.day}{t('panel.day')}</div>
                                    <Space>
                                        <PlayerBtn player={item} levelName={activeLevelName}/>
                                        <Button type="default" size="small" onClick={() => setDetailPlayer(item)}>
                                            {t('panel.playerDetails')}
                                        </Button>
                                    </Space>

                                </List.Item>
                            )}
                        />
                    </Skeleton>
                </Spin>
            )}

            <PlayerDetailDrawer
                player={detailPlayer}
                visible={!!detailPlayer}
                onClose={() => setDetailPlayer(null)}
                levelName={activeLevelName}
            />

        </Card>

    )
}

export default Online