import { useEffect, useState } from "react";
import {Skeleton, Tabs} from "antd";
import {useParams} from "react-router-dom";
import {autoCheck2Api} from "../../../api/autoCheckApi.tsx";
import Recovery from "../AutoGameDown/Recovery.tsx";



export default ()=>{

    const {cluster} = useParams()
    const [autoChecks, setAutoChecks] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    useEffect(()=>{
        setLoading(true)
        autoCheck2Api(cluster, "LEVEL_MOD")
            .then((resp: any) => {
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

                            items={autoChecks.map((autoCheck: any, index: any) => {
                                return {
                                    label: autoCheck.levelName,
                                    key: index,
                                    children: <Recovery isMod key={index} autoCheck={autoCheck}/>,
                                }
                            })}
                        />
            </Skeleton>
        </>
    )
}