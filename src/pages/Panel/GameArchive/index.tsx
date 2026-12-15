import { Alert, Card, Descriptions, Space, Tag, Tooltip } from 'antd';

import {QuestionCircleOutlined} from '@ant-design/icons';
import { useEffect, useState } from 'react';

import {useTranslation} from "react-i18next";
import {useParams} from "react-router-dom";
import {archiveApi} from '../../../api/gameApi.tsx';

import style from "../../DstServerList/index.module.css";
import HiddenText from "../../Home/HiddenText/HiddenText";
import {dstSeason, dstSegs, getDstMod} from "../../../utils/dst.ts";
import {usePlayerListStore} from "../../../store/usePlayerListStore.tsx";
import OpBtnGroup from "../OpBtnGroup/index.tsx";
import {readDstConfigSync} from "../../../api/dstConfigApi.tsx";


export default () => {

    const {t} = useTranslation()

    const {cluster} = useParams()
    const [archive, setArchive] = useState<any>({})

    const playerList = usePlayerListStore((state: any) => state.playerList)

    useEffect(() => {
        archiveApi(cluster)
            .then((data: any) => {
                setArchive(data.data)
            }).catch((error: any) => console.log(error))

    }, [])

    function getTimeStatus(daysElapsedInSeason: any, daysLeftInSeason: any) {
        const totalDays = daysElapsedInSeason + daysLeftInSeason;
        const thresholdEarly = totalDays / 3;

        if (daysElapsedInSeason <= thresholdEarly) {
            return t('panel.dayPhase.early');
        }
        if (daysLeftInSeason < thresholdEarly) {
            return t('panel.dayPhase.late');
        }
        return '';
    }

    const [dstConfig, setDstConfig] = useState<any>({})
    useEffect(() => {
        // 获取配置文件
        readDstConfigSync()
            .then((data: any) => {
                setDstConfig(data.data)
            })
    }, [])

    function getSeasonInfo() {
        return (
            <span translate="no">
                {t('panel.archive.dayCount', {day: archive?.meta?.Clock?.Cycles + 1})}/{dstSegs[archive?.meta?.Clock?.Phase]} {getTimeStatus(archive?.meta?.Seasons?.ElapsedDaysInSeason, archive?.meta?.Seasons?.RemainingDaysInSeason)}{dstSeason[archive?.meta?.Seasons?.Season]}({archive?.meta?.Seasons?.ElapsedDaysInSeason}/{archive?.meta?.Seasons?.ElapsedDaysInSeason + archive?.meta?.Seasons?.RemainingDaysInSeason})
            </span>
        )
    }

    return (
        <>
            <Card title={t('panel.serverInfo')}>
                <OpBtnGroup/>
                <br/>
                {dstConfig.beta !== 1 && archive?.version !== archive?.lastVersion && archive?.version !== 0 &&
                    <Alert
                        action={[
                            <>
                                <a target={'_blank'}
                                   href={'https://forums.kleientertainment.com/game-updates/dst/'}
                                   key="list-loadmore-edit"
                                   rel="noreferrer">
                                    {t('panel.new.version.read')}
                                </a>
                            </>
                        ]}
                        message={t('panel.has.new.version')} type="warning" showIcon closable/>}
                {archive?.version === 0 &&
                    <Alert
                        action={[]}
                        message={t('panel.dst.install.fail')} type="warning" showIcon closable/>
                }

                <Descriptions column={{xs: 1, sm: 2}}>
                    <Descriptions.Item label={t('panel.roomName')}>
                        <span className={style.icon}>
                            {dstConfig.beta === 1 && <Tag color={'orange'}>{t('panel.beta')}</Tag>}{archive.clusterName}
                        </span>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('panel.gameMod')}>{getDstMod(archive.gameMod)}</Descriptions.Item>
                    <Descriptions.Item label={t('panel.mods')}>{archive.mods || 0}</Descriptions.Item>
                    <Descriptions.Item label={t('panel.dayProgress')}>{getSeasonInfo()}</Descriptions.Item>
                    <Descriptions.Item label={t('panel.playerCount')}>
                        <span>{`${playerList?.length}/${archive.maxPlayers}`}</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('panel.version')}>
                        {archive.version || "--"} / {archive.lastVersion || "--"}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('panel.ipConnect')}>
                        <Space size={8}>
                            <HiddenText text={archive.ipConnect}/>
                            <Tooltip placement="topLeft" title={t('panel.portTooltip', {port: archive.port})}>
                                <QuestionCircleOutlined/>
                            </Tooltip>
                        </Space>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('panel.password')}>
                        <HiddenText text={archive?.clusterPassword}/>
                    </Descriptions.Item>
                </Descriptions>
            </Card>
        </>
    )
}