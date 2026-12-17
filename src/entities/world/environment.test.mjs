import test from 'node:test';
import assert from 'node:assert/strict';
import {
    formatWorldTemperature,
    hasWorldEnvironmentInfo,
    moonPhaseLabel,
    moonSummary,
    nightmarePhaseLabel,
    phaseLabel,
    phaseSummary,
    ratioPercent,
    seasonLabel,
    seasonSummary,
    worldEnvironmentLine,
    worldWeatherLabels,
} from './environment.ts';

const baseWorld = {
    running: true,
    season: 'winter',
    remainingDaysInSeason: 12,
    phase: 'dusk',
    phaseProgress: 0.25,
    moonPhase: 'full',
    isFullMoon: true,
    isWaxingMoon: false,
    temperature: -3.5,
    precipitation: '',
    isRaining: false,
    isSnowing: false,
    isLunarHailing: false,
    isAcidRaining: false,
    isAlterAwake: false,
    isSnowCovered: false,
    day: 12,
    worldInfoTs: '2026-01-01T00:00:00Z',
};

test('world environment labels translate common DST values', () => {
    assert.equal(seasonLabel('winter'), '冬');
    assert.equal(seasonLabel('custom'), 'custom');
    assert.equal(phaseLabel('day'), '白天');
    assert.equal(moonPhaseLabel('threequarter'), '凸月');
    assert.equal(nightmarePhaseLabel('none'), '');
    assert.equal(nightmarePhaseLabel('wild'), '狂暴');
});

test('world environment summaries include live progress and remaining days', () => {
    assert.equal(seasonSummary(baseWorld), '冬 · 剩余12天');
    assert.equal(phaseSummary(baseWorld), '黄昏 · 25%');
    assert.equal(moonSummary(baseWorld), '满月 · 满月之夜');
    assert.equal(formatWorldTemperature(baseWorld.temperature), '-3.5°C');
    assert.equal(ratioPercent(0.255), 26);
    assert.equal(ratioPercent(42), 42);
});

test('world weather labels priority flags over precipitation', () => {
    assert.deepEqual(worldWeatherLabels({ ...baseWorld, isSnowing: true, isSnowCovered: true }), ['下雪', '积雪覆盖']);
    assert.deepEqual(worldWeatherLabels({ ...baseWorld }), ['晴朗']);
    assert.deepEqual(worldWeatherLabels({ ...baseWorld, precipitation: 'rain', isRaining: true, isAcidRaining: true }), ['下雨', '酸雨']);
});

test('worldEnvironmentLine combines day, season, phase, moon, temperature and weather', () => {
    const line = worldEnvironmentLine(baseWorld);
    assert.match(line, /第 12 天/);
    assert.match(line, /冬 · 剩余12天/);
    assert.match(line, /黄昏 · 25%/);
    assert.match(line, /满月 · 满月之夜/);
    assert.match(line, /-3\.5°C/);
    assert.match(line, /晴朗/);
    assert.equal(worldEnvironmentLine({ ...baseWorld, running: false }), '');
});

test('hasWorldEnvironmentInfo requires a running world with sampled data', () => {
    assert.equal(hasWorldEnvironmentInfo(baseWorld), true);
    assert.equal(hasWorldEnvironmentInfo({ ...baseWorld, running: false }), false);
    assert.equal(hasWorldEnvironmentInfo({ ...baseWorld, worldInfoTs: undefined, season: '', phase: '', moonPhase: '', day: 0 }), false);
});
