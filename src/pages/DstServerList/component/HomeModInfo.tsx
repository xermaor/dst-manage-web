import {Image, Listy, Tooltip} from 'antd';
import {useTranslation} from "react-i18next";
import styles from "./HomeModInfo.module.css";
import EntityColor from "../../../components/ui/EntityColor.tsx";
import type {DstHomeMod} from "../home/index.tsx";

const data: DstHomeMod[] = [
    [
        "workshop-1595631294",
        "Smart Minisign",
        "1.1.5",
        "1.1.5",
        true
    ]
]

interface HomeModInfoProps {
    mods?: DstHomeMod[];
}

const HomeModInfo = ({mods}: HomeModInfoProps) => {
    const {t} = useTranslation()

    return (
        <>
            <div className={`scrollbar ${styles.scrollArea}`}>
                <Listy
                    virtual={false}
                    items={mods || data}
                    rowKey={(item) => item[0]}
                    itemRender={(item) => (
                        <div className={styles.modRow}>
                            <EntityColor color={`#${item.colour}`} className={styles.modName}>{item[1]}</EntityColor>
                            <div className={styles.modActions}>
                                <a
                                    target={'_blank'}
                                    href={`https://steamcommunity.com/sharedfiles/filedetails/?id=${item[0].slice(9)}`}
                                    className={styles.iconLink} rel="noreferrer">
                                    <Tooltip title={t('dstServerList.mod.clickToSubscribe')}>
                                        <Image preview={false} width={22}
                                               src={'./assets/dst/update.png'}/>
                                    </Tooltip>
                                </a>
                                {item[4] ? (
                                    <Tooltip title={t('dstServerList.mod.mustInstall')}>
                                        <Image preview={false} width={22}
                                               src={'./assets/dst/apply_skins.png'}/>
                                    </Tooltip>
                                ) : null}
                            </div>
                        </div>
                    )}
                />
            </div>
        </>)
}
export default HomeModInfo;
