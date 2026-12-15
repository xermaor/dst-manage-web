import { Tabs } from 'antd';
import {useTranslation} from "react-i18next";

import Players from '../component/Players.tsx';
import HomeOverView from '../component/HomeOverView.tsx';
import HomeModInfo from '../component/HomeModInfo.tsx';

import Secondaries from "./Secondaries.tsx";

export interface DstHomePlayer {
    eventlevel?: number;
    name: string;
    netid: string;
    prefab: string;
    colour: string;
}

export type DstHomeMod = [string, string, string, string, boolean] & {
    colour?: string;
};

export interface DstSecondary {
    id: string | number;
    __addr: string;
    port: string | number;
    steamid: string | number;
}

export interface DstHomeData {
    day?: string | number;
    dayselapsedinseason: number;
    daysleftinseason: number;
}

export interface DstHomeSuccessInfo {
    name?: string;
    desc?: string;
    __addr?: string;
    port?: number;
    v?: string;
    season?: string;
    host?: string;
    intent?: string;
    allownewplayers?: boolean;
    lanonly?: boolean;
    data: DstHomeData;
    players?: DstHomePlayer[];
    mods_info?: DstHomeMod[];
    secondaries?: Record<string, DstSecondary>;
}

export interface DstHomeInfo {
    success?: boolean;
    successinfo?: DstHomeSuccessInfo;
}

interface HomeDetailProps {
    home?: DstHomeInfo;
}

const HomeDetail = (props: HomeDetailProps) => {
    const {t} = useTranslation()

    const players = props.home?.successinfo?.players || []
    const home: DstHomeSuccessInfo = props.home?.successinfo || {
        data: {
            day: t('dstServerList.overview.unknown'),
            dayselapsedinseason: NaN,
            daysleftinseason: NaN
        }
    }
    const mods = props.home?.successinfo?.mods_info || []
    const secondaries = props.home?.successinfo?.secondaries || {}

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
        {
            label: t('dstServerList.tab.secondaries'),
            key: '4',
            children: <Secondaries secondaries={secondaries} />
        },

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
