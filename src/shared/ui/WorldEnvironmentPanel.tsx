import type { ReactNode } from 'react';
import { Space, Tag, Typography } from 'antd';
import type { WorldState } from '../../entities/monitor/schemas';
import { formatBytes, formatDateTime, formatDuration, formatPercent } from '../../entities/monitor/helpers';
import {
    formatWorldTemperature,
    hasWorldEnvironmentInfo,
    moonSummary,
    nightmarePhaseLabel,
    phaseSummary,
    ratioPercent,
    seasonSummary,
    worldWeatherLabels,
} from '../../entities/world/environment';
import { tr } from '../i18n/tr';
import styles from './WorldEnvironmentPanel.module.css';

export interface WorldEnvironmentPanelProps {
    world?: WorldState | null;
    showProcess?: boolean;
}

function Metric({ label, value, children }: { label: string; value?: ReactNode; children?: ReactNode }) {
    return (
        <div className={styles.metric}>
            <span className={styles.label}>{label}</span>
            {value !== undefined ? <span className={styles.value}>{value}</span> : null}
            {children}
        </div>
    );
}

function ProgressBar({ percent }: { percent: number }) {
    return (
        <div className={styles.bar}>
            <div className={styles.barFill} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
        </div>
    );
}

export default function WorldEnvironmentPanel({ world, showProcess = true }: WorldEnvironmentPanelProps) {
    if (!world) {
        return <div className={styles.empty}>{tr('暂无世界实时数据')}</div>;
    }
    if (!world.running) {
        return <div className={styles.empty}>{tr('世界未运行，暂无实时信息')}</div>;
    }
    if (!hasWorldEnvironmentInfo(world)) {
        return <div className={styles.empty}>{tr('等待采集世界环境信息')}</div>;
    }

    const weather = worldWeatherLabels(world);
    const nightmare = nightmarePhaseLabel(world.nightmarePhase);
    const day = Math.max(1, Math.floor(world.day || 1));

    return (
        <div className={styles.root}>
            {showProcess ? (
                <div className={styles.processRow}>
                    <Tag color={world.isCave ? 'purple' : 'green'}>{world.isCave ? tr('洞穴') : tr('地面')}</Tag>
                    <Tag>{tr('在线')} {world.playersOnline}</Tag>
                    <Tag>CPU {formatPercent(world.cpuPercent)}</Tag>
                    <Tag>RSS {formatBytes(world.rssBytes)}</Tag>
                    <Tag>{tr('运行')} {formatDuration(world.uptimeSec)}</Tag>
                </div>
            ) : null}
            <div className={styles.grid}>
                <Metric label={tr('游戏天数')} value={`${tr('第')} ${day} ${tr('天')}`} />
                <Metric label={tr('季节')} value={seasonSummary(world)}>
                    <ProgressBar percent={ratioPercent(world.seasonProgress)} />
                </Metric>
                <Metric label={tr('昼夜阶段')} value={phaseSummary(world)}>
                    <ProgressBar percent={ratioPercent(world.phaseProgress)} />
                </Metric>
                <Metric label={tr('当日进度')} value={`${ratioPercent(world.dayProgress)}%`}>
                    <ProgressBar percent={ratioPercent(world.dayProgress)} />
                </Metric>
                <Metric label={tr('月相')} value={moonSummary(world)} />
                <Metric label={tr('环境温度')} value={formatWorldTemperature(world.temperature)} />
                <Metric label={tr('天气')}>
                    <span className={styles.weather}>
                        {weather.map((item) => (
                            <Tag key={item} color={item === tr('晴朗') ? 'green' : 'blue'}>
                                {item}
                            </Tag>
                        ))}
                    </span>
                </Metric>
                <Metric label={tr('空气湿度')} value={`${ratioPercent(world.moisture)}%`} />
                <Metric label={tr('地表潮湿度')} value={`${ratioPercent(world.wetness)}%`}>
                    <ProgressBar percent={ratioPercent(world.wetness)} />
                </Metric>
                <Metric label={tr('积雪厚度')} value={`${ratioPercent(world.snowLevel)}%`}>
                    <ProgressBar percent={ratioPercent(world.snowLevel)} />
                </Metric>
                {nightmare ? <Metric label={tr('噩梦阶段')} value={nightmare} /> : null}
            </div>
            <div className={styles.footer}>
                <span>
                    <Space size={6}>
                        <Typography.Text type="secondary">{tr('实时采集')}</Typography.Text>
                        {world.isCave ? <Typography.Text type="secondary">{tr('洞穴')}</Typography.Text> : null}
                    </Space>
                </span>
                {world.worldInfoTs ? <span>{tr('更新于')} {formatDateTime(world.worldInfoTs)}</span> : null}
            </div>
        </div>
    );
}
