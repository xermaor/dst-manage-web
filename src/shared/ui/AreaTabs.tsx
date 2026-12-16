import { Tabs } from 'antd';
import { useNavigate } from 'react-router-dom';
import styles from './AreaTabs.module.css';

export interface AreaTabItem {
    key: string;
    label: string;
    to: string;
}

export interface AreaTabsProps {
    activeKey: string;
    items: AreaTabItem[];
}

/** Route-level tabs shared by related pages in one operational area. */
export default function AreaTabs({ activeKey, items }: AreaTabsProps) {
    const navigate = useNavigate();
    return (<div className={styles.bar}>
            <Tabs
                size="small"
                activeKey={activeKey}
                items={items.map((item) => ({ key: item.key, label: item.label }))}
                onChange={(key) => {
                    const target = items.find((item) => item.key === key);
                    if (target)
                        navigate(target.to);
                }}
            />
        </div>);
}
