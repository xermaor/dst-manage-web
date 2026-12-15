import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Tabs } from 'antd';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import BackupList from './BackupList';
import SnapshotBackup from './SnapshotBackup';
import SaveHealth from './SaveHealth';

type TabKey = 'backups' | 'snapshot' | 'health';

export default function Backup() {
    const { t } = useTranslation();
    const [activeKey, setActiveKey] = useState<TabKey>('backups');
    return (
        <PageShell>
            <PageHeader
                title={t('menu.backup')}
                description={t('backup.page.desc', { defaultValue: '创建、恢复与维护世界存档备份' })}
            />
            <Card styles={{ body: { paddingTop: 8 } }}>
                <Tabs
                    activeKey={activeKey}
                    onChange={(key) => setActiveKey(key as TabKey)}
                    items={[
                        {
                            key: 'backups',
                            label: t('backup.BackupList'),
                            children: <BackupList showStatistic active={activeKey === 'backups'} />,
                        },
                        {
                            key: 'snapshot',
                            label: t('backup.SnapshotBackup'),
                            children: <SnapshotBackup />,
                        },
                        {
                            key: 'health',
                            label: t('backup.health'),
                            children: <SaveHealth active={activeKey === 'health'} />,
                        },
                    ]}
                />
            </Card>
        </PageShell>
    );
}
