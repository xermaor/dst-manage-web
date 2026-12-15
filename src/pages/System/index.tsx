import { useTranslation } from 'react-i18next';
import { Card, Tabs, type TabsProps } from 'antd';
import { useSearchParams } from 'react-router-dom';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import DstConfigSetting from './DstConfigSetting';
import TimedTask from './TimedTask';
import AutoGameUpdate from './AutoGameUpdate';
import AutoGameDown from './AutoGameDown';
import AutoModUpdate from './AutoModUpdate';
import LuaJitSetting from './LuaJitSetting';
import SystemDiagnostics from './SystemDiagnostics';
import ContainerRuntime from './ContainerRuntime';
import ThemeSetting from './ThemeSetting';

const TAB_KEYS = ['config', 'tasks', 'autoUpdate', 'autoRestart', 'autoMod', 'luajit', 'diagnostics', 'container', 'theme'] as const;
type TabKey = (typeof TAB_KEYS)[number];

function isTabKey(value: string | null): value is TabKey {
    return Boolean(value && (TAB_KEYS as readonly string[]).includes(value));
}

export default function System() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const queryTab = searchParams.get('tab');
    const activeKey: TabKey = isTabKey(queryTab) ? queryTab : 'config';

    const items: TabsProps['items'] = [
        { key: 'config', label: t('setting.dstConfig'), children: <DstConfigSetting /> },
        { key: 'tasks', label: t('setting.timedTask'), children: <TimedTask active={activeKey === 'tasks'} /> },
        { key: 'autoUpdate', label: t('setting.autoGameUpdate'), children: <AutoGameUpdate /> },
        { key: 'autoRestart', label: t('setting.autoGameDown'), children: <AutoGameDown /> },
        { key: 'autoMod', label: t('setting.autoModUpdate'), children: <AutoModUpdate /> },
        { key: 'luajit', label: t('setting.luajit'), children: <LuaJitSetting /> },
        { key: 'diagnostics', label: t('setting.diagnostics'), children: <SystemDiagnostics active={activeKey === 'diagnostics'} /> },
        { key: 'container', label: t('setting.container'), children: <ContainerRuntime active={activeKey === 'container'} /> },
        { key: 'theme', label: t('setting.theme'), children: <ThemeSetting /> },
    ];

    return (
        <PageShell>
            <PageHeader title={t('menu.setting')} />
            <Card styles={{ body: { paddingTop: 8 } }}>
                <Tabs
                    activeKey={activeKey}
                    onChange={(key) => setSearchParams({ tab: key }, { replace: true })}
                    items={items}
                />
            </Card>
        </PageShell>
    );
}
