import { tr } from "../../shared/i18n/tr.ts";
import { Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import styles from './worlds.module.css';
export default function WorldMapTab() {
    const navigate = useNavigate();
    return (<div className={`${styles.tabContent} ${styles.mapPlaceholder}`}>
            <StateView status="empty" title={tr("\u5730\u56FE\u9884\u89C8")} description={tr("\u65B0\u7248\u4E16\u754C\u5730\u56FE\u63A5\u53E3\u5C1A\u672A\u63A5\u5165\u3002\u76EE\u524D\u4ECD\u53EF\u901A\u8FC7\u65E7\u7248\u5730\u56FE\u5DE5\u5177\u751F\u6210\u548C\u9884\u89C8\u4E16\u754C\u5730\u56FE\u3002")} action={<Button type="primary" onClick={() => navigate('/world/map')}>{tr("\u6253\u5F00\u65E7\u7248\u5730\u56FE\u9884\u89C8")}</Button>}/>
        </div>);
}
