import { Button, Space } from 'antd';
import { Link } from 'react-router-dom';
import { tr } from '../../shared/i18n/tr.ts';
import PageHeader from '../../shared/ui/PageHeader';
import WorldTemplatesTab from '../worlds/WorldTemplatesTab';
import styles from '../system/system.module.css';

export default function PreinstallPage() {
    return (
        <div className={styles.page}>
            <PageHeader
                title={tr('世界模板管理')}
                actions={(
                    <Space wrap>
                        <Link to="/backups"><Button>{tr('前往备份')}</Button></Link>
                        <Link to="/worlds"><Button>{tr('世界管理')}</Button></Link>
                    </Space>
                )}
            />
            <WorldTemplatesTab active standalone />
        </div>
    );
}
