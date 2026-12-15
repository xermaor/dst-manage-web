import { useEffect, useState } from "react";
import {Skeleton, Tabs} from "antd";
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {autoCheck2Api} from "../../../api/autoCheckApi.tsx";
import Recovery from "../AutoGameDown/Recovery.tsx";


export default ()=>{

    const {t} = useTranslation()
    const {cluster} = useParams()
    const [autoChecks, setAutoChecks] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    useEffect(()=>{
        setLoading(true)
        autoCheck2Api(cluster, "UPDATE_GAME")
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
                                    label: t('setting.autoGameUpdate.tabLabel'),
                                    key: index,
                                    children: <Recovery isGameUpdate isMod key={index} autoCheck={autoCheck}/>,
                                }
                            })}
                        />
            </Skeleton>
        </>
    )
}