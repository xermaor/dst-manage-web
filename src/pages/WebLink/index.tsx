import {useEffect, useState} from "react";

import {Tabs} from "antd";

import EmbeddedPage from "../System/EmbeddedPage.tsx";
import {getWebLinks, type WebLinkItem} from "../../api/validated/webLink";
import {getErrorText} from "../../lib/http";
import { message } from '../../lib/feedback';

export default () => {
    // "https://dstserverlist.top/"
    const [links, setLinks] = useState<WebLinkItem[]>([])
    useEffect(() => {
        getWebLinks()
            .then((items) => {
                setLinks(items as WebLinkItem[])
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error))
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
                          width={link.width ?? '100%'}
                          height={link.height ?? 640}
                          title={link.title}/>
        </div>,
    }))

    return <>
        <Tabs defaultActiveKey="1" items={items}/>
    </>
}