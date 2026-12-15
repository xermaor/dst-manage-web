import { Tabs } from 'antd';
import {useTranslation} from "react-i18next";

import Players from '../component/Players.tsx';
import HomeOverView from '../component/HomeOverView.tsx';
import HomeModInfo from '../component/HomeModInfo.tsx';

export interface DstHome2DaysInfo {
    Day?: string | number;
    DaysElapsedInSeason?: number;
    DaysLeftInSeason?: number;
}

export interface DstHome2Player {
    eventlevel?: number;
    Name: string;
    NetId: string;
    Prefab: string;
    Color?: string;
}

export interface DstHome2Mod {
    Id?: string | number;
    Name?: string;
    NewVersion?: string;
    IsClientDownload?: boolean;
    colour?: string;
}

export interface DstSecondary {
    id: string | number;
    __addr: string;
    port: string | number;
    steamid: string | number;
}

export interface DstHome2Info {
    RowId?: string | number;
    Name?: string;
    Desc?: string;
    Address?: string;
    Port?: number;
    Version?: string;
    Season?: string;
    Host?: string;
    Intent?: string;
    Allownewplayers?: boolean;
    Lanonly?: boolean;
    DaysInfo?: DstHome2DaysInfo;
    Players?: DstHome2Player[];
    ModsInfo?: DstHome2Mod[];
    Region?: string;
    home?: unknown;
}

interface HomeDetailProps {
    home: DstHome2Info;
}

const HomeDetail = ({home}: HomeDetailProps) => {
    const {t} = useTranslation()

    const players = home.Players || []
    const mods = home.ModsInfo || []

    const items = [
        {
            label: t('dstServerList.tab.overview'),
            key: '1',
            children: (<div>{<HomeOverView home={home}/>}</div>)
        },
        {
            label: t('dstServerList.tab.players'),
            key: '2',
            children: (<div>{<Players players={players} />}</div>)
        },
        {
            label: t('dstServerList.tab.mods'),
            key: '3',
            children: (<div>
                {<HomeModInfo mods={mods}/>}
            </div>)
        },
        // {
        //     label: '从世界',
        //     key: '4',
        //     children: <Secondaries secondaries={secondaries} />
        // },

    ]

    return (
        <>
            <Tabs
                defaultActiveKey="1"
                centered
                items={items}
            />
        </>
    )
}

export default HomeDetail
