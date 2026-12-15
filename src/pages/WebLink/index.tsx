import {useEffect, useState} from "react";

import {Tabs} from "antd";

import EmbeddedPage from "../System/EmbeddedPage.tsx";
import {getWebLinks, type WebLinkItem} from "../../api/validated/webLink";
import {getErrorText} from "../../lib/http";
import { message } from '../../lib/feedback';
import styles from './index.module.css';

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
        children: <div className={styles.embedWrap}>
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