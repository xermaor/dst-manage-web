import {useState} from "react";
import {useTranslation} from "react-i18next";
import {Button, Drawer} from "antd";
import type {CSSProperties} from "react";
import DstMapData from "../../DstData/DstMapData";

interface DstMapReviewerProps {
    block?: boolean;
    style?: CSSProperties;
}

export default ({block, style}: DstMapReviewerProps)=>{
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
            <Button block={block} type="primary" onClick={showDrawer} style={style}>{t('panel.mapReviewer')}</Button>
            <Drawer
                closable={{ placement: 'end' }}
                title={t('panel.mapData')} onClose={onClose} open={open} width={1200}>
                <div>
                    <DstMapData />
                </div>
            </Drawer>
        </>
    )
}