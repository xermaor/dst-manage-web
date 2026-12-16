import { tr } from "../../shared/i18n/tr.ts";
import { useMemo } from 'react';
import { Tabs } from 'antd';
import { useLocation, useSearchParams } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import RuntimeTab from './RuntimeTab';
import ConfigTab from './ConfigTab';
import AccessTab from './AccessTab';
import HealthTab from './HealthTab';
import JoinTab from './JoinTab';
import InitGuide from './InitGuide';
import { useRoomConfigQuery, useRoomOverviewQuery } from './hooks';
import styles from './RoomPage.module.css';
const ROOM_TABS = ['runtime', 'config', 'access', 'health', 'join'] as const;
type RoomTab = (typeof ROOM_TABS)[number];
const DEFAULT_TAB: RoomTab = 'runtime';
function parseRoomTab(value: string | null): RoomTab {
    if (value && (ROOM_TABS as readonly string[]).includes(value)) {
        return value as RoomTab;
    }
    return DEFAULT_TAB;
}
/**
 * Room page (/room). Default export; also exported as named `RoomPage`.
 * Query param `tab`: runtime | config | access | health | join (default runtime).
 */
export function RoomPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const isAccessPath = location.pathname.startsWith('/room/access');
    const activeTab = isAccessPath ? 'access' : parseRoomTab(searchParams.get('tab'));
    const overviewQuery = useRoomOverviewQuery();
    const configQuery = useRoomConfigQuery(false);
    const setActiveTab = (key: string) => {
        const nextTab = parseRoomTab(key);
        const next = new URLSearchParams(searchParams);
        if (nextTab === DEFAULT_TAB) {
            next.delete('tab');
        }
        else {
            next.set('tab', nextTab);
        }
        setSearchParams(next, { replace: true });
    };
    const overview = overviewQuery.data;
    const configReady = Boolean(configQuery.data) && !configQuery.isError;
    const showInitGuide = useMemo(() => {
        if (!overview)
            return false;
        const noWorlds = overview.worlds.length === 0 || overview.totalWorlds === 0;
        const configMissing = configQuery.isError;
        return noWorlds || configMissing;
    }, [overview, configQuery.isError]);
    const items = [
        {
            key: 'runtime',
            label: tr("\u6982\u89C8\u4E0E\u542F\u52A8"),
            children: <RuntimeTab />,
        },
        {
            key: 'config',
            label: tr("\u914D\u7F6E"),
            children: <ConfigTab />,
        },
        {
            key: 'access',
            label: tr("\u8BBF\u95EE\u63A7\u5236"),
            children: <AccessTab />,
        },
        {
            key: 'health',
            label: tr("\u623F\u95F4\u5065\u5EB7"),
            children: <HealthTab />,
        },
        {
            key: 'join',
            label: tr("\u52A0\u5165\u4FE1\u606F"),
            children: <JoinTab />,
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u623F\u95F4\u7BA1\u7406")} description={tr("\u96C6\u4E2D\u7BA1\u7406\u623F\u95F4\u542F\u52A8\u63A7\u5236\u3001cluster.ini \u914D\u7F6E\u3001\u8BBF\u95EE\u540D\u5355\u4E0E\u5065\u5EB7\u68C0\u67E5\u3002")}/>

            <div className={styles.tabsCard}>
                <Tabs activeKey={activeTab} onChange={setActiveTab} items={items} destroyOnHidden={false}/>
            </div>

            {showInitGuide ? (<InitGuide overview={overview} configReady={configReady} configLoading={configQuery.isLoading} onOpenConfig={() => setActiveTab('config')}/>) : null}
        </div>);
}
export default RoomPage;
