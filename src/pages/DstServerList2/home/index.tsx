import { Tabs } from 'antd';
import {useTranslation} from "react-i18next";

import Players from '../component/Players.tsx';
import HomeOverView from '../component/HomeOverView.tsx';
import HomeModInfo from '../component/HomeModInfo.tsx';

const HomeDetail = ({home}: any) => {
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