import { useEffect, useState } from 'react';
import { Skeleton, Tabs } from 'antd';
import { useTranslation } from 'react-i18next';
import { getAutoCheck2 } from '../../../api/validated/system';
import Recovery, { type AutoCheckItem } from '../AutoGameDown/Recovery';

export default function AutoGameUpdate() {
    const { t } = useTranslation();
    const [autoChecks, setAutoChecks] = useState<AutoCheckItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        void getAutoCheck2('UPDATE_GAME')
            .then((data) => {
                if (active) setAutoChecks(data as AutoCheckItem[]);
            })
            .catch(() => undefined)
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    return (
        <Skeleton loading={loading} active>
            <Tabs
                defaultActiveKey="1"
                items={autoChecks.map((autoCheck, index) => ({
                    label: t('setting.autoGameUpdate.tabLabel'),
                    key: String(index),
                    children: <Recovery isGameUpdate isMod key={index} autoCheck={autoCheck} checkType="UPDATE_GAME" />,
                }))}
            />
        </Skeleton>
    );
}
