/* eslint-disable no-unused-vars */
import {Button, ConfigProvider, Form, message, Select, theme as antdTheme} from 'antd';

import {useEffect, useState, type CSSProperties} from 'react';
import {useNavigate} from "react-router-dom"
import {useTranslation} from "react-i18next";

import Welcome from './component/Welcome.tsx';
import Register from './component/Register.tsx';

import {http} from '../../utils/http';
import {useTheme} from "../../hooks/useTheme";
import {LANGUAGES} from "../../layout/Language.tsx";

const mainCss: CSSProperties = {
    textAlign: 'center',
    borderRadius: '20px',
    width: '400px',
    height: '600px',
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%,-50%)',
}

const Begin = () => {
    const {t, i18n} = useTranslation()
    const {theme} = useTheme()

    const changeLanguage = (lng: string) => {
        localStorage.setItem('language', lng)
        i18n.changeLanguage(lng)
    }

    const [form] = Form.useForm();
    const [current, setCurrent] = useState(0);
    const next = () => {
        console.log(form.getFieldsValue())
        form.validateFields().then((_value: Record<string, unknown>) => {
            // 验证通过后进入；注册表单是最后一步，直接完成初始化并跳转，
            // 不再经过一个只有图片、没有任何操作的中间页面
            if (current === 1) {
                goIndex()
            } else {
                setCurrent(current + 1);
            }
        }).catch((err: { errorFields: Array<{ errors: string[] }> }) => {
            message.error(err.errorFields[0].errors[0])
        })
    }
    const prev = () => {
        setCurrent(current - 1);
    }

    const getInitData = () => {
        const userInfo = {
            username: form.getFieldValue("username"),
            password: form.getFieldValue("password"),
            displayName: form.getFieldValue("displayName"),
            photoURL: form.getFieldValue("photoURL")
        }
        const _dstConfig = {
            steamcmd: form.getFieldValue("steamcmd"),
            force_install_dir: form.getFieldValue("force_install_dir"),
            cluster: form.getFieldValue("cluster"),
            backup: form.getFieldValue("backup"),
            mod_download_path: form.getFieldValue("mod_download_path"),
        }; void _dstConfig;
        const data = {
            userInfo,
            // dstConfig
        }
        return data
    }

    const navigate = useNavigate()
    const goIndex = async () => {
        const initData = getInitData()

        // 1.保存初始化数据
        console.log('initData', initData);
        const response = await http.post("/api/init", initData)
        const responseData = response.data
        if (responseData.code !== 200) {
            message.error(t('begin.init.error'))
            return
        }

        // 2.登录
        const loginResponse = await http.post("/api/login", initData.userInfo)
        const loginResponseData = loginResponse.data
        if (loginResponseData.code !== 200) {
            message.error(t('login.failed'))
            return
        }
        localStorage.setItem("token", loginResponseData.data.username)
        localStorage.setItem("user", JSON.stringify(loginResponseData.data))
        // 3.跳转
        navigate('/')
    }

    useEffect(() => {
        document.body.style.backgroundColor = theme === 'dark' ? 'black' : '#F9FAFB'
    }, [theme])

    const Content = ()=>{
        return (
            <div style={mainCss}>
                {current < 1 && (
                    <Welcome/>
                )}
                {current === 1 && (
                    <Register form={form}/>
                )}
                <br/>
                {current > 0 && (
                    <Button
                        style={{
                            margin: '0 8px',
                        }}
                        onClick={() => prev()}
                    >
                        {t('init.previous')}
                    </Button>
                )}
                {current === 0 && (
                    <Select
                        value={i18n.resolvedLanguage}
                        onChange={changeLanguage}
                        options={LANGUAGES}
                        fieldNames={{value: 'key', label: 'label'}}
                        style={{width: 120, margin: '0 8px'}}
                    />
                )}
                {current >= 0 && current < 2 && (
                    <Button type="primary" onClick={() => next()}>
                        {current === 1 ? t('init.go') : t('init.next')}
                    </Button>
                )}
            </div>
        )
    }

    return (
        <ConfigProvider theme={{algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm}}>
            <Content/>
        </ConfigProvider>
    );
}

export default Begin