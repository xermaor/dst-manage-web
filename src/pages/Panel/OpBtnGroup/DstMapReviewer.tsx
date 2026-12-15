import {useState} from "react";
import {useTranslation} from "react-i18next";
import {Button, Drawer} from "antd";
import DstMapData from "../../DstData/DstMapData";
import styles from "./index.module.css";

interface DstMapReviewerProps {
    block?: boolean;
}

export default ({block}: DstMapReviewerProps)=>{
    const [open, setOpen] = useState(false);
    const showDrawer = () => {
        setOpen(true);
    };
    const onClose = () => {
        setOpen(false);
    };
    const {t} = useTranslation()

    return (
        <>
            <Button block={block} type="primary" onClick={showDrawer} className={styles.actionButton}>{t('panel.mapReviewer')}</Button>
            <Drawer
                closable={{ placement: 'end' }}
                title={t('panel.mapData')} onClose={onClose} open={open} size={1200}>
                <div>
                    <DstMapData />
                </div>
            </Drawer>
        </>
    )
}