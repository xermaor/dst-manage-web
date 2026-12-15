import { Alert, Card, Descriptions, Space, Tag, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDstConfig, getGameArchive } from '../../../api/validated/game';
import { getErrorText } from '../../../lib/http';
import HiddenText from '../../Home/HiddenText/HiddenText';
import { dstSeason, dstSegs, getDstMod } from '../../../utils/dst';
import { usePlayerListStore } from '../../../store/usePlayerListStore';
import OpBtnGroup from '../OpBtnGroup';
import styles from './index.module.css';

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

export default function GameArchive() {
    const { t } = useTranslation();
    const [archive, setArchive] = useState<ArchiveData>({});
    const [dstConfig, setDstConfig] = useState<{ beta?: number }>({});
    const [error, setError] = useState('');
    const playerList = usePlayerListStore((state) => state.playerList);

    useEffect(() => {
        let active = true;
        void getGameArchive()
            .then((data) => {
                if (active) {
                    setArchive(data as unknown as ArchiveData);
                    setError('');
                }
            })
            .catch((err) => {
                if (active) setError(getErrorText(err));
            });
        void getDstConfig()
            .then((data) => {
                if (active) setDstConfig(data as { beta?: number });
            })
            .catch(() => {
                // 配置文件读取失败不阻塞服务器信息展示
            });
        return () => {
            active = false;
        };
    }, []);

    const getTimeStatus = (elapsed: number, left: number) => {
        const total = elapsed + left;
        const threshold = total / 3;
        if (elapsed <= threshold) return t('panel.dayPhase.early');
        if (left < threshold) return t('panel.dayPhase.late');
        return '';
    };

    const getSeasonInfo = () => {
        const clock = archive.meta?.Clock;
        const seasons = archive.meta?.Seasons;
        const cycles = clock?.Cycles ?? 0;
        const phase = clock?.Phase ?? '';
        const elapsed = seasons?.ElapsedDaysInSeason ?? 0;
        const remaining = seasons?.RemainingDaysInSeason ?? 0;
        const season = seasons?.Season ?? '';
        return (
            <span translate="no">
                {t('panel.archive.dayCount', { day: cycles + 1 })}/{dstSegs[phase]} {getTimeStatus(elapsed, remaining)}
                {dstSeason[season]}({elapsed}/{elapsed + remaining})
            </span>
        );
    };

    return (
        <Card title={t('panel.serverInfo')}>
            <OpBtnGroup />
            <div className={styles.spacer} />
            {error ? <Alert type="error" showIcon title={error} className={styles.errorAlert} /> : null}
            {dstConfig.beta !== 1 && archive.version !== archive.lastVersion && archive.version !== 0 && archive.version !== undefined ? (
                <Alert
                    action={(
                        <a target="_blank" href="https://forums.kleientertainment.com/game-updates/dst/" rel="noreferrer">
                            {t('panel.new.version.read')}
                        </a>
                    )}
                    title={t('panel.has.new.version')}
                    type="warning"
                    showIcon
                    closable
                />
            ) : null}
            {archive.version === 0 ? (
                <Alert title={t('panel.dst.install.fail')} type="warning" showIcon closable />
            ) : null}
            <Descriptions column={{ xs: 1, sm: 2 }}>
                <Descriptions.Item label={t('panel.roomName')}>
                    <Space size={6}>
                        {dstConfig.beta === 1 ? <Tag color="orange">{t('panel.beta')}</Tag> : null}
                        <span>{archive.clusterName}</span>
                    </Space>
                </Descriptions.Item>
                <Descriptions.Item label={t('panel.gameMod')}>{getDstMod(archive.gameMod ?? '')}</Descriptions.Item>
                <Descriptions.Item label={t('panel.mods')}>{archive.mods || 0}</Descriptions.Item>
                <Descriptions.Item label={t('panel.dayProgress')}>{getSeasonInfo()}</Descriptions.Item>
                <Descriptions.Item label={t('panel.playerCount')}>
                    {`${playerList?.length ?? 0}/${archive.maxPlayers ?? '--'}`}
                </Descriptions.Item>
                <Descriptions.Item label={t('panel.version')}>
                    {archive.version || '--'} / {archive.lastVersion || '--'}
                </Descriptions.Item>
                <Descriptions.Item label={t('panel.ipConnect')}>
                    <Space size={8}>
                        <HiddenText text={archive.ipConnect ?? ''} />
                        <Tooltip placement="topLeft" title={t('panel.portTooltip', { port: archive.port })}>
                            <QuestionCircleOutlined />
                        </Tooltip>
                    </Space>
                </Descriptions.Item>
                <Descriptions.Item label={t('panel.password')}>
                    <HiddenText text={archive.clusterPassword ?? ''} />
                </Descriptions.Item>
            </Descriptions>
        </Card>
    );
}
