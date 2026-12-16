import { tr } from "../../shared/i18n/tr.ts";
import { Space, Tag } from 'antd';
import { playerBadges } from '../../entities/player/helpers';
import type { PlayerSnapshot } from '../../entities/player/schemas';
export interface PlayerBadgesProps {
    snapshot?: PlayerSnapshot | null;
    identityRoles?: readonly string[];
    online?: boolean;
}
export default function PlayerBadges({ snapshot, identityRoles, online }: PlayerBadgesProps) {
    const badges = playerBadges(snapshot, identityRoles ?? []);
    const isOnline = online ?? badges.online;
    return (<Space size={4} wrap>
            <Tag color={isOnline ? 'green' : 'default'}>{isOnline ? tr("\u5728\u7EBF") : tr("\u79BB\u7EBF")}</Tag>
            {badges.ghost ? <Tag color="purple">{tr("\u5E7D\u7075")}</Tag> : null}
            {badges.invincible ? <Tag color="gold">{tr("\u65E0\u654C")}</Tag> : null}
            {badges.admin ? <Tag color="blue">{tr("\u7BA1\u7406\u5458")}</Tag> : null}
            {badges.whitelisted ? <Tag color="cyan">{tr("\u767D\u540D\u5355")}</Tag> : null}
            {badges.banned ? <Tag color="red">{tr("\u5C01\u7981")}</Tag> : null}
        </Space>);
}
