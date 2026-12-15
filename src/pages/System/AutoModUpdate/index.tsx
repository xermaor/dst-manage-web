import { useEffect, useState } from 'react';
import { Skeleton, Tabs } from 'antd';
import { getAutoCheck2 } from '../../../api/validated/system';
import Recovery, { type AutoCheckItem } from '../AutoGameDown/Recovery';

export default function AutoModUpdate() {
    const [autoChecks, setAutoChecks] = useState<AutoCheckItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        void getAutoCheck2('LEVEL_MOD')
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
                    label: autoCheck.levelName,
                    key: String(index),
                    children: <Recovery isMod key={index} autoCheck={autoCheck} checkType="LEVEL_MOD" />,
                }))}
            />
        </Skeleton>
    );
}
