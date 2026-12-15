import {useEffect, useState} from "react";

import {Tabs} from "antd";

import EmbeddedPage from "../System/EmbeddedPage.tsx";
import {getWebLinkListApi} from "../../api/WebLinkApi.tsx";
import type {ApiResponse} from "../../types";

interface WebLinkItem {
    ID: number | string;
    title: string;
    url: string;
    width: string | number;
    height: string | number;
}

export default () => {
    // "https://dstserverlist.top/"
    const [links, setLinks] = useState<WebLinkItem[]>([])
    useEffect(() => {
        getWebLinkListApi("")
            .then((resp: ApiResponse<WebLinkItem[]>) => {
                setLinks(resp.data || [])
            }).catch((erorr: unknown) => {
            console.log(erorr)
        })
    }, [])
    const items = links.map((link) => ({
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