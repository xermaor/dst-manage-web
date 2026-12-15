import {Button, Drawer} from "antd";
import {useState} from "react";
import {useTranslation} from "react-i18next";
import BackupList from "../../Backup/BackupList/index.tsx";
import styles from "./index.module.css";

export default ({block}: {block?: boolean}) => {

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
            <Button block={block} type="primary" onClick={showDrawer} className={styles.actionButton}>{t('panel.archive')}</Button>
            <Drawer
                closable={{ placement: 'end' }}
                title={t('panel.archive')} onClose={onClose} open={open} size={1200}>
                <div>
                    <BackupList active={open} />
                </div>
            </Drawer>
        </>
    )

}