import { tr } from "../../shared/i18n/tr.ts";
import { Typography } from 'antd';
import { vitalPercent, vitalTone } from '../../entities/player/helpers';
import type { PlayerSnapshot } from '../../entities/player/schemas';
import styles from './PlayersPage.module.css';
export interface PlayerVitalsProps {
    snapshot: PlayerSnapshot;
}
const VITAL_ITEMS = [
    { key: 'health', label: tr("\u751F\u547D") },
    { key: 'hunger', label: tr("\u9965\u997F") },
    { key: 'sanity', label: tr("\u7406\u667A") },
] as const;
export default function PlayerVitals({ snapshot }: PlayerVitalsProps) {
    return (<div className={styles.vitals}>
            {VITAL_ITEMS.map(({ key, label }) => {
            const vital = snapshot[key];
            const percent = vitalPercent(vital);
            const tone = vitalTone(percent);
            return (<div key={key} className={styles.vitalRow}>
                        <span className={styles.vitalLabel}>{label}</span>
                        <div className={styles.vitalTrack} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
                            <div className={styles.vitalFill} data-tone={tone} style={{ width: `${percent}%` }}/>
                        </div>
                        <span className={styles.vitalValue} data-tone={tone}>
                            {Math.round(vital.current)} / {Math.round(vital.max)}（{Math.round(percent)}%）
                        </span>
                    </div>);
        })}
            <div className={styles.vitalMeta}>
                <Typography.Text type="secondary">{tr("\u4F53\u6E29\uFF1A")}{Number.isFinite(snapshot.temperature) ? snapshot.temperature.toFixed(1) : '—'} ℃
                </Typography.Text>
                <Typography.Text type="secondary">{tr("\u6F6E\u6E7F\uFF1A")}{Math.round(vitalPercent({ current: snapshot.moisture, max: 100, percent: snapshot.moisture * 100 }))}%
                </Typography.Text>
                <Typography.Text type="secondary">{tr("\u4F4D\u7F6E\uFF1AX")}{snapshot.position.x.toFixed(1)} / Z {snapshot.position.z.toFixed(1)}
                </Typography.Text>
            </div>
        </div>);
}
