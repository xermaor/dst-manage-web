import type { WorldState } from '../monitor/schemas';
import type { GameGlyphName } from '../../shared/ui/GameGlyph';

export function phaseGlyph(phase: string): GameGlyphName {
    switch (phase.trim().toLowerCase()) {
        case 'dusk':
            return 'dusk';
        case 'night':
            return 'moon';
        default:
            return 'sun';
    }
}

export function seasonGlyph(season: string): GameGlyphName {
    switch (season.trim().toLowerCase()) {
        case 'spring':
            return 'season-spring';
        case 'summer':
            return 'season-summer';
        case 'autumn':
            return 'season-autumn';
        case 'winter':
            return 'season-winter';
        default:
            return 'world';
    }
}

export function moonGlyph(moon: string): GameGlyphName {
    switch (moon.trim().toLowerCase()) {
        case 'new':
            return 'moon-new';
        case 'quarter':
            return 'moon-quarter';
        case 'half':
            return 'moon-half';
        case 'threequarter':
            return 'moon-threequarter';
        case 'full':
            return 'moon-full';
        default:
            return 'moon';
    }
}

export function weatherGlyphs(world: WorldState): GameGlyphName[] {
    const out: GameGlyphName[] = [];
    if (world.isRaining) out.push('weather-rain');
    if (world.isSnowing) out.push('weather-snow');
    if (world.isLunarHailing) out.push('weather-moonstorm');
    if (world.isAcidRaining) out.push('weather-storm');
    if (world.isAlterAwake) out.push('weather-moonstorm');
    if (out.length === 0) {
        const precipitation = world.precipitation.trim().toLowerCase();
        if (precipitation && precipitation !== 'none') {
            out.push(precipitation.includes('snow') ? 'weather-snow' : 'weather-rain');
        } else {
            out.push('weather-clear');
        }
    }
    if (world.isSnowCovered && !out.includes('weather-snow')) out.push('weather-snow');
    return Array.from(new Set(out));
}

export function worldClockPhase(world?: WorldState | null): 'day' | 'dusk' | 'night' {
    const phase = world?.phase?.trim().toLowerCase();
    if (phase === 'dusk') return 'dusk';
    if (phase === 'night') return 'night';
    return 'day';
}
