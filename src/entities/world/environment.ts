import { tr } from '../../shared/i18n/tr.ts';
import type { WorldState } from '../monitor/schemas';

const SEASON_LABELS: Record<string, string> = {
    spring: tr('春'),
    summer: tr('夏'),
    autumn: tr('秋'),
    winter: tr('冬'),
};

const PHASE_LABELS: Record<string, string> = {
    day: tr('白天'),
    dusk: tr('黄昏'),
    night: tr('夜晚'),
};

const MOON_LABELS: Record<string, string> = {
    new: tr('新月'),
    quarter: tr('弦月'),
    half: tr('半月'),
    threequarter: tr('凸月'),
    full: tr('满月'),
};

const NIGHTMARE_LABELS: Record<string, string> = {
    calm: tr('平静'),
    warn: tr('预警'),
    wild: tr('狂暴'),
    dawn: tr('黎明'),
};

export function seasonLabel(season: string): string {
    const key = season.trim().toLowerCase();
    if (!key) return '';
    return SEASON_LABELS[key] ?? season;
}

export function phaseLabel(phase: string): string {
    const key = phase.trim().toLowerCase();
    if (!key) return '';
    return PHASE_LABELS[key] ?? phase;
}

export function moonPhaseLabel(moon: string): string {
    const key = moon.trim().toLowerCase();
    if (!key) return '';
    return MOON_LABELS[key] ?? moon;
}

export function nightmarePhaseLabel(phase: string): string {
    const key = phase.trim().toLowerCase();
    if (!key || key === 'none') return '';
    return NIGHTMARE_LABELS[key] ?? phase;
}

export function worldWeatherLabels(world: WorldState): string[] {
    const labels: string[] = [];
    if (world.isRaining) labels.push(tr('下雨'));
    if (world.isSnowing) labels.push(tr('下雪'));
    if (world.isLunarHailing) labels.push(tr('月雹'));
    if (world.isAcidRaining) labels.push(tr('酸雨'));
    if (world.isAlterAwake) labels.push(tr('月熠风暴'));
    if (labels.length === 0) {
        const precipitation = world.precipitation.trim().toLowerCase();
        if (precipitation && precipitation !== 'none') labels.push(precipitation);
        else labels.push(tr('晴朗'));
    }
    if (world.isSnowCovered) labels.push(tr('积雪覆盖'));
    return labels;
}

export function hasWorldEnvironmentInfo(world?: WorldState | null): boolean {
    if (!world || !world.running) return false;
    return Boolean(world.worldInfoTs || world.season || world.phase || world.moonPhase || world.day > 0);
}

export function ratioPercent(value: number): number {
    if (!Number.isFinite(value) || value <= 0) return 0;
    const percent = value <= 1 ? value * 100 : value;
    return Math.max(0, Math.min(100, Math.round(percent)));
}

export function formatWorldTemperature(value: number): string {
    if (!Number.isFinite(value)) return '—';
    return `${value.toFixed(1)}°C`;
}

export function seasonSummary(world: WorldState): string {
    const season = seasonLabel(world.season);
    if (!season) return '—';
    const remaining = Math.max(0, Math.ceil(world.remainingDaysInSeason));
    return remaining > 0 ? `${season} · ${tr('剩余')}${remaining}${tr('天')}` : season;
}

export function phaseSummary(world: WorldState): string {
    const phase = phaseLabel(world.phase);
    if (!phase) return '—';
    return `${phase} · ${ratioPercent(world.phaseProgress)}%`;
}

export function moonSummary(world: WorldState): string {
    const moon = moonPhaseLabel(world.moonPhase);
    if (!moon) return '—';
    if (world.isFullMoon) return `${moon} · ${tr('满月之夜')}`;
    if (world.isNewMoon) return `${moon} · ${tr('新月之夜')}`;
    return world.isWaxingMoon ? `${moon} · ${tr('盈')}` : moon;
}

export function worldEnvironmentLine(world: WorldState): string {
    if (!hasWorldEnvironmentInfo(world)) return '';
    const parts: string[] = [];
    if (world.day > 0) parts.push(`${tr('第')} ${Math.floor(world.day)} ${tr('天')}`);
    if (world.season) parts.push(seasonSummary(world));
    if (world.phase) parts.push(phaseSummary(world));
    if (world.moonPhase) parts.push(moonSummary(world));
    parts.push(formatWorldTemperature(world.temperature));
    parts.push(worldWeatherLabels(world).join('/'));
    return parts.join(' · ');
}
