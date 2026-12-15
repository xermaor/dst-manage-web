import { Image, Listy } from 'antd';

import { dstRoles } from '../../../utils/dst';
import style from "../index.module.css";
import styles from "./Players.module.css";
import EntityColor from "../../../components/ui/EntityColor.tsx";
import type {DstHomePlayer} from "../home/index.tsx";

const data: DstHomePlayer[] = [
    {
        "eventlevel": 0,
        "name": "wanda",
        "netid": "",
        "prefab": "wanda",
        "colour": "FFA54F"
    },
]

interface PlayersProps {
    players?: DstHomePlayer[];
}

const Players = ({ players }: PlayersProps) =>  {
    
    return (
        <>
            <div className={`scrollbar ${styles.scrollArea}`}>
                <Listy
                    virtual={false}
                    items={players || data}
                    rowKey={(item) => item.netid || item.name}
                    itemRender={(item) => (
                        <div className={styles.playerRow}>
                            <div className={styles.playerInfo}>
                                <Image preview={false} width={36.8} src={dstRoles[item.prefab] || dstRoles.mod} />
                                <EntityColor color={`#${item.colour}`} className={styles.playerName}>
                                    <span className={style.icon}>{item.name}</span>
                                </EntityColor>
                            </div>
                            <a
                                target={'_blank'}
                                href={`https://steamcommunity.com/profiles/${item.netid}`}
                                className={styles.steamButton} rel="noreferrer">
                                <Image preview={false} width={22} src={'./assets/dst/steam_btn.png'} />
                            </a>
                        </div>
                    )}
                />
            </div>
        </>
    )
}
export default Players;
