import {Typography, Popover, Image, Spin} from "antd";
import {useEffect, useState} from "react";
import {z} from "zod";
import {rawRequest} from "../../lib/http";
import {base64ToUtf8} from "../../utils/encoding.ts";
import {AdData} from "../../types";
import styles from './index.module.css';

const {Link, Paragraph} = Typography;

export const Ad = () => {
    const [adData, setAdData] = useState<AdData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        rawRequest({url: '/api/dst-static/ad/ad.json', responseType: 'text'}, z.string())
            .then(encoded => {
                return JSON.parse(base64ToUtf8(encoded)) as AdData
            })
            .then(data => {
                setAdData(data)
            })
            .catch(error => {
                console.error('无法加载配置文件', error);
            }).finally(() => {
            setLoading(false)
        })
    }, []);

    if (loading) {
        return (
            <div className={styles.loadingWrap}>
                <Spin />
            </div>
        );
    }

    if (!adData) {
        return null;
    }

    const getPopoverContent = () => (
        <div className={styles.popoverContent}>
            <Image
                src={adData.image}
                alt={adData.title}
                preview={false}
                className={styles.adImage}
            />
            <Paragraph className={styles.adDescription}>{adData.description}</Paragraph>
            <a
                href={adData.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
            >
                了解更多 →
            </a>
        </div>
    );

    return (
        <div>
            <Popover
                content={getPopoverContent()}
                title={adData.title}
                trigger="hover"
                placement="top"
            >
                <Link>{adData.title}</Link>
            </Popover>
        </div>
    );
};