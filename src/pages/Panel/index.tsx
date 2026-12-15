import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card, Tabs, type TabsProps } from 'antd';
import PageShell from '../../components/ui/PageShell';
import GameOperator from './GameOperator/index';
import RemoteControl from './RemoteControl/index';
import TooManyItemsPlus from '../TooManyItemsPlus/index';
import RenderCustomCommands from '../CustomCommands/RenderCustomCommands';
import CustomCommands from '../CustomCommands/index';
import OperationJobs from './OperationJobs/index';

const TAB_KEYS = ['panel', 'remote', 'tmi', 'commands', 'commandsEdit', 'operations'] as const;
type TabKey = (typeof TAB_KEYS)[number];

function isTabKey(value: string | null): value is TabKey {
    return Boolean(value && (TAB_KEYS as readonly string[]).includes(value));
}

export default function Panel() {
    const { t } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const initial = searchParams.get('tab');
    const activeKey: TabKey = isTabKey(initial) ? initial : 'panel';

    const items: TabsProps['items'] = [
        { key: 'panel', label: t('panel.panel'), children: <GameOperator /> },
        { key: 'remote', label: t('panel.remote'), children: <RemoteControl /> },
        { key: 'tmi', label: t('panel.tooManyItemsPlus'), children: <TooManyItemsPlus /> },
        { key: 'commands', label: t('panel.customCommands'), children: <RenderCustomCommands /> },
        { key: 'commandsEdit', label: t('panel.customCommandsEdit'), children: <CustomCommands /> },
        { key: 'operations', label: t('panel.operations'), children: <OperationJobs active={activeKey === 'operations'} /> },
    ];

    return (
        <PageShell maxWidth="fluid">
            <Card styles={{ body: { paddingTop: 8 } }}>
                <Tabs
                    activeKey={activeKey}
                    onChange={(key) => setSearchParams({ tab: key }, { replace: true })}
                    items={items}
                    destroyOnHidden={false}
                />
            </Card>
        </PageShell>
    );
}
