import type { ReactNode } from 'react';
import { Space, Tag, Typography } from 'antd';
import type { WorldState } from '../../entities/monitor/schemas';
import { formatBytes, formatDateTime, formatDuration, formatPercent } from '../../entities/monitor/helpers';
import {
    formatWorldTemperature,
    hasWorldEnvironmentInfo,
    moonSummary,
    nightmarePhaseLabel,
    phaseLabel,
    phaseSummary,
    ratioPercent,
    seasonSummary,
    worldWeatherLabels,
} from '../../entities/world/environment';
import { moonGlyph, phaseGlyph, seasonGlyph, weatherGlyphs, worldClockPhase } from '../../entities/world/gameIcons';
import { tr } from '../i18n/tr';
import GameGlyph, { type GameGlyphName } from './GameGlyph';
import GameIcon from './GameIcon';
import styles from './WorldEnvironmentPanel.module.css';

export interface WorldEnvironmentPanelProps {
    world?: WorldState | null;
    showProcess?: boolean;
}

function Metric({ label, value, icon, artwork, children }: {
    label: string;
    value?: ReactNode;
    icon?: GameGlyphName;
    artwork?: string;
    children?: ReactNode;
}) {
    return (
        <div className={styles.metric}>
            <span className={styles.label}>
                {icon ? <GameIcon glyph={icon} artwork={artwork} size={15} /> : null}
                {label}
            </span>
            {value !== undefined ? <span className={styles.value}>{value}</span> : null}
            {children}
        </div>
    );
}

function ProgressBar({ percent, tone = 'accent' }: { percent: number; tone?: 'accent' | 'day' | 'moss' | 'sky' }) {
    return (
        <div className={styles.bar}>
            <div className={styles.barFill} data-tone={tone} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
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
    const weatherIcons = weatherGlyphs(world);
    const nightmare = nightmarePhaseLabel(world.nightmarePhase);
    const day = Math.max(1, Math.floor(world.day || 1));
    const currentPhase = worldClockPhase(world);
    const temperatureArtwork = world.temperature <= 5 ? 'icon_cold' : world.temperature >= 28 ? 'icon_heat' : undefined;

    return (
        <div className={styles.root}>
            <div className={styles.headline}>
                <div className={styles.dayMedallion} data-phase={currentPhase}>
                    <span className={styles.dayGlyph}>
                        <GameGlyph name={phaseGlyph(world.phase)} size={26} />
                    </span>
                    <span className={styles.dayText}>
                        <span className={styles.dayLabel}>{tr('游戏天数')}</span>
                        <strong>{tr('第')} {day} {tr('天')}</strong>
                    </span>
                </div>
                <div className={styles.weatherRow}>
                    {weather.map((item, index) => (
                        <Tag key={`${item}-${index}`} color={item === tr('晴朗') ? 'gold' : 'blue'} className={styles.weatherTag}>
                            <GameGlyph name={weatherIcons[index] ?? weatherIcons[0] ?? 'weather-clear'} size={14} />
                            {item}
                        </Tag>
                    ))}
                    {nightmare ? <Tag color="purple" className={styles.weatherTag}><GameGlyph name="moon" size={14} />{nightmare}</Tag> : null}
                </div>
            </div>

            {showProcess ? (
                <div className={styles.processRow}>
                    <Tag color={world.isCave ? 'purple' : 'green'} icon={<GameGlyph name={world.isCave ? 'cave' : 'forest'} size={14} />}>
                        {world.isCave ? tr('洞穴') : tr('地面')}
                    </Tag>
                    <Tag icon={<GameGlyph name="survivors" size={14} />}>{tr('在线')} {world.playersOnline}</Tag>
                    <Tag>CPU {formatPercent(world.cpuPercent)}</Tag>
                    <Tag>RSS {formatBytes(world.rssBytes)}</Tag>
                    <Tag>{tr('运行')} {formatDuration(world.uptimeSec)}</Tag>
                </div>
            ) : null}

            <div className={styles.grid}>
                <Metric label={tr('季节')} value={seasonSummary(world)} icon={seasonGlyph(world.season)}>
                    <ProgressBar percent={ratioPercent(world.seasonProgress)} tone="moss" />
                </Metric>
                <Metric label={tr('昼夜阶段')} value={phaseSummary(world)} icon={phaseGlyph(world.phase)}>
                    <div className={styles.phaseSegments} data-phase={currentPhase}>
                        <span data-phase="day" className={currentPhase === 'day' ? styles.phaseActive : undefined}>{tr('白天')}</span>
                        <span data-phase="dusk" className={currentPhase === 'dusk' ? styles.phaseActive : undefined}>{tr('黄昏')}</span>
                        <span data-phase="night" className={currentPhase === 'night' ? styles.phaseActive : undefined}>{tr('夜晚')}</span>
                    </div>
                    <ProgressBar percent={ratioPercent(world.phaseProgress)} tone="day" />
                </Metric>
                <Metric label={tr('当日进度')} value={`${ratioPercent(world.dayProgress)}%`} icon="sun">
                    <ProgressBar percent={ratioPercent(world.dayProgress)} tone="day" />
                </Metric>
                <Metric label={tr('月相')} value={moonSummary(world)} icon={moonGlyph(world.moonPhase)} artwork="icon_moonaligned" />
                <Metric label={tr('环境温度')} value={formatWorldTemperature(world.temperature)} icon="temperature" artwork={temperatureArtwork} />
                <Metric label={tr('天气')} icon={weatherIcons[0] ?? 'weather-clear'}>
                    <span className={styles.weather}>
                        {weather.map((item, index) => (
                            <Tag key={`${item}-tag-${index}`} color={item === tr('晴朗') ? 'gold' : 'blue'}>
                                <GameGlyph name={weatherIcons[index] ?? weatherIcons[0] ?? 'weather-clear'} size={13} />
                                {item}
                            </Tag>
                        ))}
                    </span>
                </Metric>
                <Metric label={tr('空气湿度')} value={`${ratioPercent(world.moisture)}%`} icon="weather-rain" artwork="icon_wetness">
                    <ProgressBar percent={ratioPercent(world.moisture)} tone="sky" />
                </Metric>
                <Metric label={tr('地表潮湿度')} value={`${ratioPercent(world.wetness)}%`} icon="weather-rain" artwork="icon_wetness">
                    <ProgressBar percent={ratioPercent(world.wetness)} tone="sky" />
                </Metric>
                <Metric label={tr('积雪厚度')} value={`${ratioPercent(world.snowLevel)}%`} icon="weather-snow" artwork="icon_cold">
                    <ProgressBar percent={ratioPercent(world.snowLevel)} tone="sky" />
                </Metric>
                {nightmare ? <Metric label={tr('噩梦阶段')} value={nightmare} icon="alert" artwork="icon_shadowaligned" /> : null}
            </div>
            <div className={styles.footer}>
                <span>
                    <Space size={6}>
                        <Typography.Text type="secondary">{tr('实时采集')}</Typography.Text>
                        {world.isCave ? <Typography.Text type="secondary">{tr('洞穴')}</Typography.Text> : null}
                        <Typography.Text type="secondary">{phaseLabel(world.phase)}</Typography.Text>
                    </Space>
                </span>
                {world.worldInfoTs ? <span>{tr('更新于')} {formatDateTime(world.worldInfoTs)}</span> : null}
            </div>
        </div>
    );
}
