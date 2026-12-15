import {Avatar, Alert, Button, Card, Col, Form, Radio, Row, Space, message, Spin, Skeleton, type RadioChangeEvent} from "antd";
import {useEffect, useState} from "react";
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";

import {usePreinstallApi} from "../../../api/preinstallApi.tsx";
import type {ApiResponse} from "../../../types";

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
    const {cluster} = useParams()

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
        // eslint-disable-next-line react-hooks/rules-of-hooks
        usePreinstallApi(cluster, name)
            .then((resp: ApiResponse<unknown>) => {
                if (resp.code === 200) {
                    message.success(t('tool.preinstall.setSuccess'))
                    if (reload) {
                        reload()
                    }
                } else {
                    message.error(`${t('tool.preinstall.setError')} ${resp.msg}`)
                }
                setSpin(false)
            })
    }

    return (
        <>
            <Skeleton loading={loading}>
                <Spin spinning={spin} tip={t('tool.preinstall.replacing')}>
                    <Form form={form} layout="vertical" initialValues={{template: 'default'}}>
                        <Form.Item name="template" label={t('tool.preinstall.worldTemplate')}>
                            <Radio.Group style={{width: '100%'}} onChange={(event: RadioChangeEvent) => setName(event.target.value)}>
                                <Row gutter={[16,16]}>
                                    {preinstalls.map((item, index) => (
                                        <Col key={index} xs={24} sm={12} md={12} lg={8} xl={8}>
                                            <Radio value={item.value} style={{display: 'block'}}>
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

                    <Alert message={t('tool.preinstall.windowsPathWarning')}
                           type="warning" showIcon/>
                    <Alert style={{marginTop: '8px'}}
                           message={t('tool.preinstall.riskWarning')}
                           type="warning" showIcon/>
                    <br/>
                    <Alert style={{marginTop: '8px'}}
                           message={t('tool.preinstall.templateInfoNote')}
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