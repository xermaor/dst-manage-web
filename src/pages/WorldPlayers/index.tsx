import { useTranslation } from 'react-i18next';
import { Tabs, type TabsProps } from 'antd';
import { useSearchParams } from 'react-router-dom';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import Adminlist from '../Home/Adminlist';
import Whitelist from '../Home/Whitelist';
import Blacklist from '../Home/Blacklist';
import PlayerInventory from './PlayerInventory';

const TAB_KEYS = ['admin', 'whitelist', 'blacklist', 'inventory'] as const;
type TabKey = (typeof TAB_KEYS)[number];

export default function WorldPlayers() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const queryTab = searchParams.get('tab');
    const activeKey: TabKey = TAB_KEYS.includes(queryTab as TabKey) ? (queryTab as TabKey) : 'admin';

    const items: TabsProps['items'] = [
        { key: 'admin', label: t('menu.home.adminlist'), children: <Adminlist /> },
        { key: 'whitelist', label: t('menu.home.whitelist'), children: <Whitelist /> },
        { key: 'blacklist', label: t('menu.home.blacklist'), children: <Blacklist /> },
        { key: 'inventory', label: t('player.inventory'), children: <PlayerInventory active={activeKey === 'inventory'} /> },
    ];

    return (
        <PageShell>
            <PageHeader
                title={t('nav.world.players')}
                description={t('nav.world.players.desc')}
            />
            <Tabs
                activeKey={activeKey}
                onChange={(key) => setSearchParams({ tab: key }, { replace: true })}
                items={items}
            />
        </PageShell>
    );
}
