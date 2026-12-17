import { Tooltip } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../app/providers/useWorkspace';
import { useMonitorSnapshot } from '../features/monitor/hooks';
import { hasWorldEnvironmentInfo, seasonLabel } from '../entities/world/environment';
import { phaseGlyph, seasonGlyph, worldClockPhase } from '../entities/world/gameIcons';
import { tr } from '../shared/i18n/tr';
import GameGlyph from '../shared/ui/GameGlyph';
import styles from './GameClockBadge.module.css';

export default function GameClockBadge() {
    const navigate = useNavigate();
    const { currentWorld } = useWorkspace();
    const snapshotQuery = useMonitorSnapshot({ refetchInterval: 15000 });
    const worlds = snapshotQuery.data?.worlds ?? [];
    if (worlds.length === 0) return null;

    const world = (currentWorld?.uuid
        ? worlds.find((item) => item.uuid === currentWorld.uuid)
        : undefined)
        ?? worlds.find((item) => item.running && item.isMaster)
        ?? worlds.find((item) => item.running)
        ?? worlds[0];
    if (!world || !world.running || !hasWorldEnvironmentInfo(world)) return null;

    const day = Math.max(1, Math.floor(world.day || 1));
    const season = seasonLabel(world.season);
    const worldName = world.name || world.uuid;
    const label = `${worldName} · ${tr('世界状态')}`;

    return (
        <Tooltip title={label}>
            <button
                type="button"
                className={styles.badge}
                data-phase={worldClockPhase(world)}
                aria-label={label}
                onClick={() => navigate('/dashboard')}
            >
                <GameGlyph name={phaseGlyph(world.phase)} size={16} />
                <span className={styles.day}>{tr('第')} {day} {tr('天')}</span>
                <span className={styles.separator} aria-hidden="true" />
                <GameGlyph name={seasonGlyph(world.season)} size={15} />
                <span className={styles.season}>{season || '—'}</span>
                <span className={styles.separator} aria-hidden="true" />
                <span className={styles.online}>
                    <GameGlyph name="survivors" size={14} />
                    {world.playersOnline}
                </span>
            </button>
        </Tooltip>
    );
}
