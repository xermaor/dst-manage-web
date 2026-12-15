import { useTranslation } from 'react-i18next';
import { Card, Tabs } from 'antd';
import PageShell from '../../components/ui/PageShell';
import PageHeader from '../../components/ui/PageHeader';
import BackupList from './BackupList';
import SnapshotBackup from './SnapshotBackup';

export default function Backup() {
    const { t } = useTranslation();
    return (
        <PageShell>
            <PageHeader
                title={t('menu.backup')}
                description={t('backup.page.desc', { defaultValue: '创建、恢复与维护世界存档备份' })}
            />
            <Card styles={{ body: { paddingTop: 8 } }}>
                <Tabs
                    items={[
                        {
                            key: 'backups',
                            label: t('backup.BackupList'),
                            children: <BackupList showStatistic active />,
                        },
                        {
                            key: 'snapshot',
                            label: t('backup.SnapshotBackup'),
                            children: <SnapshotBackup />,
                        },
                    ]}
                />
            </Card>
        </PageShell>
    );
}
