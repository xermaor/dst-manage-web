import { Avatar, Alert, Button, Card, Col, Form, Radio, Row, Space, Spin, Skeleton, type RadioChangeEvent } from "antd";
import { message } from '../../../lib/feedback';
import {useEffect, useState} from "react";

import {useTranslation} from "react-i18next";

import {applyPreinstall} from "../../../api/validated/game";
import {getErrorText} from "../../../lib/http";
import styles from "./index.module.css";

interface PreinstallItem {
    key?: string;
    name?: string;
    description?: string;
    src?: string;
    value?: string;
}

interface PreinstallProps {
    reload?: () => void;
}

export default ({reload}: PreinstallProps) => {
    const {t} = useTranslation()


    const [form] = Form.useForm();
    const [name, setName] = useState("default")
    const [spin, setSpin] = useState(false);
    const [loading, setLoading] = useState(false);
    const [preinstalls, setPreinstalls] = useState<PreinstallItem[]>([]);

    useEffect(() => {
        setLoading(true)
        fetch('/misc/preinstall.json')
            .then((response) => response.json())
            .then((data: PreinstallItem[]) => {
                setPreinstalls(data)
                setLoading(false)
            }).catch((error: unknown) => {
            console.error('无法加载配置文件', error)
        })
    }, [])

    function save() {
        setSpin(true)
        void applyPreinstall(name)
            .then(() => {
                message.success(t('tool.preinstall.setSuccess'))
                if (reload) {
                    reload()
                }
            })
            .catch((error: unknown) => {
                message.error(`${t('tool.preinstall.setError')} ${getErrorText(error)}`)
            })
            .finally(() => setSpin(false))
    }

    return (
        <>
            <Skeleton loading={loading}>
                <Spin spinning={spin} description={t('tool.preinstall.replacing')}>
                    <Form form={form} layout="vertical" initialValues={{template: 'default'}}>
                        <Form.Item name="template" label={t('tool.preinstall.worldTemplate')}>
                            <Radio.Group className={styles.templateGroup} onChange={(event: RadioChangeEvent) => setName(event.target.value)}>
                                <Row gutter={[16,16]}>
                                    {preinstalls.map((item, index) => (
                                        <Col key={index} xs={24} sm={12} md={12} lg={8} xl={8}>
                                            <Radio value={item.value} className={styles.templateRadio}>
                                                <Card hoverable>
                                                    <Space align="center">
                                                        <Avatar src={item.src} size="large"/>
                                                        <div>
                                                            <div>{item.key ? t(`tool.preinstall.preset.${item.key}.name`) : item.name}</div>
                                                            <div>{item.key ? t(`tool.preinstall.preset.${item.key}.description`) : item.description}</div>
                                                        </div>
                                                    </Space>
                                                </Card>
                                            </Radio>
                                        </Col>
                                    ))}
                                </Row>
                            </Radio.Group>
                        </Form.Item>
                    </Form>

                    <Alert title={t('tool.preinstall.windowsPathWarning')}
                           type="warning" showIcon/>
                    <Alert className={styles.alertSpaced}
                           title={t('tool.preinstall.riskWarning')}
                           type="warning" showIcon/>
                    <br/>
                    <Alert className={styles.alertSpaced}
                           title={t('tool.preinstall.templateInfoNote')}
                           type="info" showIcon/>
                    <br/><br/>
                    <Space size={8} wrap>
                        <Button type="primary" onClick={() => save()}>{t('cluster.save')}</Button>
                    </Space>
                </Spin>
            </Skeleton>
        </>
    )
}