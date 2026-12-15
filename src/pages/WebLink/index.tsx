import {useEffect, useState} from "react";

import {Tabs} from "antd";

import EmbeddedPage from "../System/EmbeddedPage.tsx";
import {getWebLinkListApi} from "../../api/WebLinkApi.tsx";

export default () => {
    // "https://dstserverlist.top/"
    const [links, setLinks] = useState<any[]>([])
    useEffect(() => {
        getWebLinkListApi("")
            .then((resp: any) => {
                setLinks(resp.data || [])
            }).catch((erorr: any) => {
            console.log(erorr)
        })
    }, [])
    const items = links.map((link: any) => ({
        key: link.url,
        label: link.title,
        children: <div style={{
            width: '100%',
            height: '640px'
        }}>
            <EmbeddedPage url={link.url}
                          width={link.width}
                          height={link.height}
                          title={link.title}/>
        </div>,
    }))

    return <>
        <Tabs defaultActiveKey="1" items={items}/>
    </>
}