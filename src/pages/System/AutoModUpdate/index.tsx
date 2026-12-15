import { useEffect, useState } from "react";
import {Skeleton, Tabs} from "antd";
import {useParams} from "react-router-dom";
import {autoCheck2Api} from "../../../api/autoCheckApi.tsx";
import type {ApiResponse} from "../../../types";
import Recovery, {type AutoCheckItem} from "../AutoGameDown/Recovery.tsx";



export default ()=>{

    const {cluster} = useParams()
    const [autoChecks, setAutoChecks] = useState<AutoCheckItem[]>([])
    const [loading, setLoading] = useState(true)
    useEffect(()=>{
        setLoading(true)
        autoCheck2Api(cluster, "LEVEL_MOD")
            .then((resp: ApiResponse<AutoCheckItem[]>) => {
                if (resp.code === 200) {
                    setAutoChecks(resp.data)
                }
                setLoading(false)
            })
            .catch(() => {
                setLoading(false)
            })
    }, [])

    return(
        <>
            <Skeleton loading={loading} active>
                        <Tabs
                            defaultActiveKey="1"

                            items={autoChecks.map((autoCheck, index) => {
                                return {
                                    label: autoCheck.levelName,
                                    key: String(index),
                                    children: <Recovery isMod key={index} autoCheck={autoCheck}/>,
                                }
                            })}
                        />
            </Skeleton>
        </>
    )
}