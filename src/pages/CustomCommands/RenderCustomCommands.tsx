import {useEffect, useState} from 'react';
import {Card, Empty, Spin} from 'antd';
import {useTranslation} from 'react-i18next';
import ItemsManager from '../TooManyItemsPlus/ItemsManager';
import {getKv} from '../../api/validated/kv';
import styles from './RenderCustomCommands.module.css';

export default function RenderCustomCommands() {
    const {t} = useTranslation();
    const [data, setData] = useState<Record<string, Record<string, string>>>({});
    const [loading, setLoading] = useState<boolean>(true);
    const [hasData, setHasData] = useState<boolean>(false);

    const [tips, setTips] = useState<string | null>(null);

    const loadData = async () => {
        try {
            const value = await getKv('custom-commands');
            if (value) {
                const kvData = JSON.parse(value);
                setTips(kvData['_tips'])
                const itemsData: Record<string, Record<string, string>> = {};
                Object.entries(kvData).forEach(([key, value]) => {
                    if (key !== '_tips') {
                        itemsData[key] = value as Record<string, string>;
                    }
                });
                
                setData(itemsData);
                setHasData(Object.keys(itemsData).length > 0);
            } else {
                setHasData(false);
            }
        } catch (error) {
            console.error('Error loading custom commands:', error);
            if (!(error instanceof SyntaxError)) {
                console.error('加载数据失败');
            }
            setHasData(false);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void Promise.resolve().then(() => loadData());
    }, []);

    if (loading) {
        return (
            <Card>
                <Spin description={t('customCommands.loading')}>
                    <div className={styles.loadingPlaceholder} />
                </Spin>
            </Card>
        );
    }

    if (!hasData) {
        return (
            <Card>
                <Empty description={t('customCommands.render.empty')} />
            </Card>
        );
    }

    return (
        <ItemsManager
            dataSource={data}
            isLoading={false}
            filterCategories={[]}
            warningMessage={tips || ''}
        />
    );
}
