import { Button, Space, Tag, Typography } from 'antd';
import type { MonitorPlayer } from '../../entities/monitor/helpers';
import type { WorldState } from '../../entities/monitor/schemas';
import {
    formatWorldTemperature,
    hasWorldEnvironmentInfo,
    moonSummary,
    phaseSummary,
    ratioPercent,
    seasonSummary,
    worldWeatherLabels,
} from '../../entities/world/environment';
import { moonGlyph, phaseGlyph, seasonGlyph, weatherGlyphs, worldClockPhase } from '../../entities/world/gameIcons';
import { tr } from '../../shared/i18n/tr';
import GameGlyph from '../../shared/ui/GameGlyph';
import GameIcon from '../../shared/ui/GameIcon';
import PrefabTag from '../../shared/ui/PrefabTag';
import StateView from '../../shared/ui/StateView';
import styles from './WorldSurvivalStrip.module.css';

export interface WorldSurvivalStripProps {
    world?: WorldState | null;
    worldName?: string;
    players: MonitorPlayer[];
    loading?: boolean;
    onOpenWorld?: () => void;
}

const DIAL_RADIUS = 34;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

export default function WorldSurvivalStrip({ world, worldName, players, loading, onOpenWorld }: WorldSurvivalStripProps) {
    if (loading && !world) {
        return (
            <section className={styles.strip}>
                <div className={styles.loading}><StateView status="loading" compact rows={2} /></div>
            </section>
        );
    }
    if (!world) return null;

    const live = world.running && hasWorldEnvironmentInfo(world);
    const displayName = world.name || worldName || tr('世界状态');
    if (!live) {
        return (
            <section className={`${styles.strip} ${styles.idle}`}>
                <div className={styles.idleMain}>
                    <span className={styles.idleGlyph}><GameGlyph name={world.isCave ? 'cave' : 'forest'} size={26} /></span>
                    <div>
                        <Typography.Text strong className={styles.worldName}>{displayName}</Typography.Text>
                        <div className={styles.idleHint}>{world.running ? tr('等待采集世界环境信息') : tr('世界未运行，暂无实时信息')}</div>
                    </div>
                </div>
                {onOpenWorld ? <Button size="small" onClick={onOpenWorld}>{tr('世界工作台')}</Button> : null}
            </section>
        );
    }

    const day = Math.max(1, Math.floor(world.day || 1));
    const dayPercent = ratioPercent(world.dayProgress);
    const dash = `${(dayPercent / 100) * DIAL_CIRCUMFERENCE} ${DIAL_CIRCUMFERENCE}`;
    const currentPhase = worldClockPhase(world);
    const weather = worldWeatherLabels(world);
    const weatherIcons = weatherGlyphs(world);
    const temperatureArtwork = world.temperature <= 5 ? 'icon_cold' : world.temperature >= 28 ? 'icon_heat' : undefined;
    const worldPlayers = players.filter((player) => !player.worldUuid || player.worldUuid === world.uuid).slice(0, 4);
    const onlineCount = Math.max(world.playersOnline || 0, players.filter((player) => !player.worldUuid || player.worldUuid === world.uuid).length);

    return (
        <section className={styles.strip} data-phase={currentPhase}>
            <div className={styles.dayDial} aria-label={`${tr('游戏天数')} ${day}`}>
                <svg viewBox="0 0 80 80" width="88" height="88" className={styles.dialSvg} aria-hidden="true">
                    <circle cx="40" cy="40" r={DIAL_RADIUS} className={styles.dialTrack} />
                    <circle
                        cx="40"
                        cy="40"
                        r={DIAL_RADIUS}
                        className={styles.dialProgress}
                        strokeDasharray={dash}
                        transform="rotate(-90 40 40)"
                    />
                </svg>
                <span className={styles.dialContent}>
                    <GameGlyph name={phaseGlyph(world.phase)} size={20} />
                    <strong>{day}</strong>
                    <span>{tr('天')}</span>
                </span>
            </div>

            <div className={styles.main}>
                <div className={styles.titleRow}>
                    <Space size={6} wrap>
                        <GameGlyph name={world.isCave ? 'cave' : 'forest'} size={18} className={styles.worldGlyph} />
                        <Typography.Text strong className={styles.worldName}>{displayName}</Typography.Text>
                        <Tag color={world.isCave ? 'purple' : 'green'}>{world.isCave ? tr('洞穴') : tr('地面')}</Tag>
                        {world.isMaster ? <Tag color="gold">{tr('主世界')}</Tag> : null}
                        <Tag className={styles.phaseTag} data-phase={currentPhase}>{phaseSummary(world)}</Tag>
                    </Space>
                    {onOpenWorld ? <Button size="small" onClick={onOpenWorld}>{tr('世界工作台')}</Button> : null}
                </div>

                <div className={styles.stats}>
                    <div className={styles.stat}>
                        <span className={styles.statLabel}><GameGlyph name={seasonGlyph(world.season)} size={15} />{tr('季节')}</span>
                        <strong className={styles.statValue}>{seasonSummary(world)}</strong>
                        <div className={styles.track}>
                            <span className={styles.fillMoss} style={{ width: `${ratioPercent(world.seasonProgress)}%` }} />
                        </div>
                    </div>
                    <div className={styles.stat}>
                        <span className={styles.statLabel}><GameGlyph name={phaseGlyph(world.phase)} size={15} />{tr('昼夜阶段')}</span>
                        <strong className={styles.statValue}>{phaseSummary(world)}</strong>
                        <div className={styles.track}>
                            <span className={styles.fillDay} style={{ width: `${ratioPercent(world.dayProgress)}%` }} />
                        </div>
                    </div>
                    <div className={styles.stat}>
                        <span className={styles.statLabel}><GameIcon glyph={moonGlyph(world.moonPhase)} artwork="icon_moonaligned" size={15} />{tr('月相')}</span>
                        <strong className={styles.statValue}>{moonSummary(world)}</strong>
                    </div>
                    <div className={styles.stat}>
                        <span className={styles.statLabel}><GameGlyph name={weatherIcons[0] ?? 'weather-clear'} size={15} />{tr('天气')}</span>
                        <strong className={styles.statValue}>{weather.join(' / ')}</strong>
                    </div>
                    <div className={styles.stat}>
                        <span className={styles.statLabel}><GameIcon glyph="temperature" artwork={temperatureArtwork} size={15} />{tr('环境温度')}</span>
                        <strong className={styles.statValue}>{formatWorldTemperature(world.temperature)}</strong>
                    </div>
                    <div className={`${styles.stat} ${styles.survivorStat}`}>
                        <span className={styles.statLabel}><GameGlyph name="survivors" size={15} />{tr('在线玩家')} {onlineCount}</span>
                        <div className={styles.survivors}>
                            {worldPlayers.length > 0 ? (
                                <>
                                    {worldPlayers.map((player, index) => (
                                        <PrefabTag
                                            key={`${player.kuId || player.name}-${index}`}
                                            prefab={player.prefab}
                                            label={player.name || player.kuId || tr('未知玩家')}
                                        />
                                    ))}
                                    {onlineCount > worldPlayers.length ? (
                                        <Tag className={styles.moreTag}>+{onlineCount - worldPlayers.length}</Tag>
                                    ) : null}
                                </>
                            ) : (
                                <Typography.Text type="secondary">{tr('暂无在线玩家')}</Typography.Text>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
