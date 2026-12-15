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
import type {ApiResponse} from "../../../type";

interface ArchiveSeason {
    ElapsedDaysInSeason?: number;
    RemainingDaysInSeason?: number;
    Season?: string;
}

interface ArchiveClock {
    Cycles?: number;
    Phase?: string;
}

interface ArchiveData {
    clusterName?: string;
    gameMod?: string;
    mods?: number | string;
    maxPlayers?: number;
    version?: number;
    lastVersion?: number;
    port?: number;
    ipConnect?: string;
    clusterPassword?: string;
    meta?: {
        Clock?: ArchiveClock;
        Seasons?: ArchiveSeason;
    };
}

interface DstConfig {
    beta?: number;
    [key: string]: unknown;
}

export default () => {

    const {t} = useTranslation()

    const {cluster} = useParams()
    const [archive, setArchive] = useState<ArchiveData>({})

    const playerList = usePlayerListStore((state) => state.playerList)

    useEffect(() => {
        archiveApi(cluster)
            .then((data: ApiResponse<ArchiveData>) => {
                setArchive(data.data ?? {})
            }).catch((error: unknown) => console.log(error))

    }, [])

    function getTimeStatus(daysElapsedInSeason: number, daysLeftInSeason: number) {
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

    const [dstConfig, setDstConfig] = useState<DstConfig>({})
    useEffect(() => {
        // 获取配置文件
        readDstConfigSync()
            .then((data: ApiResponse<DstConfig>) => {
                setDstConfig(data.data ?? {})
            })
    }, [])

    function getSeasonInfo() {
        const clock = archive?.meta?.Clock
        const seasons = archive?.meta?.Seasons
        const cycles = clock?.Cycles ?? 0
        const phase = clock?.Phase ?? ''
        const elapsed = seasons?.ElapsedDaysInSeason ?? 0
        const remaining = seasons?.RemainingDaysInSeason ?? 0
        const season = seasons?.Season ?? ''
        return (
            <span translate="no">
                {t('panel.archive.dayCount', {day: cycles + 1})}/{dstSegs[phase]} {getTimeStatus(elapsed, remaining)}{dstSeason[season]}({elapsed}/{elapsed + remaining})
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
                    <Descriptions.Item label={t('panel.gameMod')}>{getDstMod(archive.gameMod ?? '')}</Descriptions.Item>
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
                            <HiddenText text={archive.ipConnect ?? ''}/>
                            <Tooltip placement="topLeft" title={t('panel.portTooltip', {port: archive.port})}>
                                <QuestionCircleOutlined/>
                            </Tooltip>
                        </Space>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('panel.password')}>
                        <HiddenText text={archive?.clusterPassword ?? ''}/>
                    </Descriptions.Item>
                </Descriptions>
            </Card>
        </>
    )
}