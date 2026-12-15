import { Image, Listy } from 'antd';

import { dstRoles } from '../../../utils/dst';
import style from "../index.module.css";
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
            <div className={'scrollbar'} style={{
                height: '50vh',
                overflowY: 'auto',
            }}>
                <Listy
                    virtual={false}
                    items={players || data}
                    rowKey={(item) => item.netid || item.name}
                    itemRender={(item) => (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 0',
                            borderBottom: '1px solid var(--app-border)',
                        }}>
                            <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                                <Image preview={false} width={36.8} src={dstRoles[item.prefab] || dstRoles.mod} />
                                <div style={{
                                    color: `#${item.colour}`,
                                    fontSize: 16
                                }}><span className={style.icon}>{item.name}</span></div>
                            </div>
                            <a
                                target={'_blank'}
                                href={`https://steamcommunity.com/profiles/${item.netid}`}
                                style={{
                                    background: 'url(./assets/dst_button_normal.png)'
                                }} rel="noreferrer">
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
