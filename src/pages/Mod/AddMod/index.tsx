import { useState, useEffect, useRef, type ChangeEvent } from "react";

import { Button, Spin, Space, Input, Typography } from "antd";
import { message } from '../../../lib/feedback';

import {useNavigate} from "react-router-dom";
import {ArrowLeftOutlined} from '@ant-design/icons';
import {useTranslation} from "react-i18next";

import {useTheme} from "../../../hooks/useTheme";

import {addModInfoFile} from "../../../api/validated/mod";
import {getErrorText} from "../../../lib/http";
import {MonacoEditor, type MonacoEditorHandle} from "../../NewEditor/index.tsx";

const {Title} = Typography;

export default () => {
    const {t} = useTranslation()
    const {theme} = useTheme()
    const navigate = useNavigate();
    const [spinLoading, setSpinLoading] = useState(false)

    const [workshopId, setWorkshopId] = useState("")

    const editorRef = useRef<MonacoEditorHandle | null>(null)

    function wrokShopOnChange(e: ChangeEvent<HTMLInputElement>) {
        setWorkshopId(e.target.value)
    }

    function saveModinfo() {
        const data = {
            workshopId,
            modinfo: editorRef.current?.current?.getValue()
        }
        setSpinLoading(true)
        void addModInfoFile(data)
            .then(() => {
                message.success(t('mod.add.success'))
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error, t('mod.add.error')))
            })
            .finally(() => setSpinLoading(false))
    }


    useEffect(() => {

    }, [])


    return <>
        <Spin spinning={spinLoading} description={t('mod.add.loading')}>
            <Space size={8} wrap>
                <Button type={"link"} icon={<ArrowLeftOutlined/>}
                        onClick={() => navigate(`/mod`)}>
                    {t('mod.back')}
                </Button>
                <Button type="primary" onClick={() => {
                    saveModinfo()
                }}>
                    {t('mod.save')}
                </Button>
            </Space>
            <br/>
            <div style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                maxWidth: '100%',
                height: '32px',
                color: theme === 'dark' ? 'white' : 'rgba(0, 0, 0, 0.88)',
                fontSize: '14px'
            }}>
                {t('mod.add.workshopId.tips')}
            </div>
            <Input onChange={wrokShopOnChange} placeholder={t('mod.add.workshopId.placeholder')}/>
            <br/><br/>
            <div style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                maxWidth: '100%',
                height: '32px',
                color: theme === 'dark' ? 'white' : 'rgba(0, 0, 0, 0.88)',
                fontSize: '14px',
            }}>{t('mod.add.modinfo.label')}
            </div>

            <MonacoEditor
                ref={editorRef}
                style={{
                    "height": "370px",
                    "width": "100%",
                }}
                options={{
                    language: 'lua',
                    theme: theme === 'dark' ? 'vs-dark' : ''
                }}
            />
            <Title level={4}>{t('mod.add.help.title')}</Title>
            <div>{t('mod.add.help.step1')}</div>
            <br/>
            <div>{t('mod.add.help.step2')}</div>
            <br/>
            <div>{t('mod.add.help.step3')}</div>
            <br/>
            <div>{t('mod.add.help.step4')}</div>
        </Spin>
    </>
}