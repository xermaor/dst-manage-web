import { tr } from "../../shared/i18n/tr.ts";
import { Typography } from 'antd';
import { vitalPercent, vitalTone } from '../../entities/player/helpers';
import type { PlayerSnapshot } from '../../entities/player/schemas';
import GameIcon from '../../shared/ui/GameIcon';
import styles from './PlayersPage.module.css';
export interface PlayerVitalsProps {
    snapshot: PlayerSnapshot;
}
const VITAL_ITEMS = [
    { key: 'health', label: tr("\u751F\u547D"), glyph: 'heart' as const, artwork: 'icon_health' },
    { key: 'hunger', label: tr("\u9965\u997F"), glyph: 'hunger' as const, artwork: 'icon_hunger' },
    { key: 'sanity', label: tr("\u7406\u667A"), glyph: 'sanity' as const, artwork: 'icon_sanity' },
] as const;
export default function PlayerVitals({ snapshot }: PlayerVitalsProps) {
    const unavailableFields = Object.entries(snapshot.fields ?? {})
        .filter(([, state]) => state.availability === 'unavailable')
        .map(([name, state]) => `${name}${state.reason ? `(${state.reason})` : ''}`);
    return (<div className={styles.vitals}>
            {VITAL_ITEMS.map(({ key, label, glyph, artwork }) => {
            const vital = snapshot[key];
            const available = typeof vital.current === 'number' && typeof vital.max === 'number' && typeof vital.percent === 'number';
            const percent = available ? vitalPercent(vital) : 0;
            const tone = available ? vitalTone(percent) : 'normal';
            return (<div key={key} className={styles.vitalRow}>
                        <span className={styles.vitalLabel}><GameIcon glyph={glyph} artwork={artwork} size={15}/>{label}</span>
                        <div className={styles.vitalTrack} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
                            <div className={styles.vitalFill} data-tone={tone} style={{ width: `${percent}%` }}/>
                        </div>
                        <span className={styles.vitalValue} data-tone={tone}>
                            {available
                    ? `${Math.round(vital.current as number)} / ${Math.round(vital.max as number)}（${Math.round(percent)}%）`
                    : '—'}
                        </span>
                    </div>);
        })}
            <div className={styles.vitalMeta}>
                <Typography.Text type="secondary"><GameIcon glyph="temperature" artwork={typeof snapshot.temperature === 'number' && snapshot.temperature <= 5 ? 'icon_cold' : typeof snapshot.temperature === 'number' && snapshot.temperature >= 28 ? 'icon_heat' : undefined} size={14}/> {tr("\u4F53\u6E29\uFF1A")}{typeof snapshot.temperature === 'number' ? `${snapshot.temperature.toFixed(1)}` : '—'} ℃
                </Typography.Text>
                <Typography.Text type="secondary"><GameIcon glyph="weather-rain" artwork="icon_wetness" size={14}/> {tr("\u6F6E\u6E7F\uFF1A")}{typeof snapshot.moisture === 'number' ? `${Math.round(vitalPercent({ current: snapshot.moisture, max: 100, percent: snapshot.moisture * 100 }))}%` : '—'}
                </Typography.Text>
                <Typography.Text type="secondary">{tr("\u4F4D\u7F6E\uFF1AX")}{snapshot.fields?.position?.availability === 'unavailable' ? '—' : `${snapshot.position.x.toFixed(1)} / Z ${snapshot.position.z.toFixed(1)}`}
                </Typography.Text>
            </div>
            {unavailableFields.length > 0 ? (<Typography.Text type="secondary">{tr("\u5B57\u6BB5\u4E0D\u53EF\u7528\uFF1A")}{unavailableFields.join('、')}</Typography.Text>) : null}
        </div>);
}
