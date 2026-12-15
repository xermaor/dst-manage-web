import { Image, List } from 'antd';

import {dstRoles, dstRolesMap2} from '../../../utils/dst';
import type {DstHome2Player} from "../home/index.tsx";

const data: DstHome2Player[] = [
    {
        Prefab: "",
        Name: "",
        NetId: "",
        Color: undefined
    },
]

interface PlayersProps {
    players?: DstHome2Player[];
}

// eslint-disable-next-line react/prop-types
const Players = ({ players }: PlayersProps) => (
    <>
        <div style={{
            height: 400,
            overflowY: 'auto',
        }}>
            <List
                itemLayout="horizontal"
                dataSource={players || data}
                renderItem={(item) => (
                    <List.Item
                        actions={
                            [<a
                                target={'_blank'}
                                href={`https://steamcommunity.com/profiles/${item.NetId}`} key="list-loadmore-edit"
                                style={{
                                    background: 'url(https://dst.liuyh.com/static/img/dstui/icon_button_normal.png)'
                                }} rel="noreferrer">
                                <Image preview={false} width={22} src={'https://dst.liuyh.com/static/img/dstui/icon/steam_btn.png'} />
                            </a>]}>

                        <List.Item.Meta
                            avatar={<Image preview={false} width={36.8} src={dstRoles[dstRolesMap2[item.Prefab]] || dstRoles.mod} />}
                            description={<div style={{
                                color: `#${item.Color}`,
                                marginTop: '4px',
                                fontSize: 16
                            }}>{item.Name}</div>}
                        />
                    </List.Item>
                )}
            />
        </div>
    </>
)
export default Players;
