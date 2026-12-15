import { useEffect, useState } from "react";
import {useTranslation} from "react-i18next";
import {Skeleton, Tabs} from 'antd';
import type {TabsProps} from 'antd';
import type {ApiResponse} from "../../type";
import {useLevelsStore} from "../../store/useLevelsStore.tsx";
import type {Level as StoreLevel} from "../../store/useLevelsStore.tsx";
import {getLevelStatusApi} from "../../api/level.tsx";
import GameOperator from "./GameOperator/index.tsx";
import RemoteControl from "./RemoteControl/index.tsx";
import TooManyItemsPlus from "../TooManyItemsPlus/index";
import {useParams} from "react-router-dom";
import RenderCustomCommands from "../CustomCommands/RenderCustomCommands.tsx";
import CustomCommands from "../CustomCommands/index.tsx";

interface LevelStatusRecord {
    uuid: string;
    levelName: string;
    ps?: unknown;
    Ps?: unknown;
    status: boolean;
    modoverrides?: string;
}

interface PanelLevel {
    key: string;
    uuid: string;
    levelName: string;
    location: string;
    ps?: unknown;
    Ps?: unknown;
    status: boolean;
    modoverrides?: string;
    [key: string]: unknown;
}

const Panel = () => {

    const { t } = useTranslation()
    const { cluster, name } = useParams()
    const setLevels = useLevelsStore((state) => state.setLevels)
    const [loading, setLoading] = useState(true)

    useEffect(()=>{
        setLoading(true)
        getLevelStatusApi(undefined)
            .then((resp: ApiResponse<LevelStatusRecord[]>) => {
                if (resp.code === 200) {
                    const levels = resp.data ?? []
                    const items: PanelLevel[] = []
                    levels.forEach((level: LevelStatusRecord)=>{
                        const item = {
                            key: level.uuid,
                            uuid: level.uuid,
                            levelName: level.levelName,
                            location: '未知',
                            ps: level.ps,
                            Ps: level.Ps,
                            status: level.status,
                            modoverrides: level.modoverrides
                        }
                        items.push(item)
                    })
                    setLevels(items as unknown as StoreLevel[])
                }
                setLoading(false)
            })
    }, [cluster, name])

    const items: TabsProps['items'] = [
        {
            key: '1',
            label: t('panel.panel'),
            children: <GameOperator/>
        },
        {
            key: '2',
            label: t('panel.remote'),
            children: <RemoteControl/>,
        },
        {
            key: '3',
            label: 'TooManyItemsPlus',
            children: <TooManyItemsPlus />,
        },
        {
            key: '5',
            label: t('panel.customCommands'),
            children: <RenderCustomCommands />,
        },
        {
            key: '6',
            label: t('panel.customCommandsEdit'),
            children: <CustomCommands />,
        },
    ];

    return (
        <>
            <Skeleton loading={loading} >
                <Tabs items={items}/>
            </Skeleton>
        </>
    )
};

export default Panel