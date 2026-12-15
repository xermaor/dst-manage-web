/* eslint-disable react/prop-types */
import {useState, type Dispatch, type SetStateAction} from 'react';
import {Card, Switch, Popconfirm, Row, Col, Button, message, Spin, Badge} from 'antd';

import './mod.css';
import {useNavigate, useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import i18n from "i18next";
import {deleteModInfo, getModInfo} from '../../../api/modApi';
import type {ApiResult, ModInfo} from '../types';

function subscribeMod(
    modid: string,
    _modList: ModInfo[],
    setModList: Dispatch<SetStateAction<ModInfo[]>>,
    setStartLoading: Dispatch<SetStateAction<boolean>>
) {
    setStartLoading(true)
    getModInfo("", "", modid).then((data: ApiResult<ModInfo>) => {
        console.log(data.data);
        if (data.code !== 200) {
            message.error(i18n.t('mod.subscribe.error.detail'), data.msg as unknown as number | undefined)
        } else {
            setStartLoading(false)
            setModList((current) => {
                // return [...current, data.data]
                const newModList = []
                // eslint-disable-next-line no-restricted-syntax
                for (const mod of current) {
                    if (mod.modid !== modid) {
                        newModList.push(mod)
                    }
                }
                data.data.installed = true
                data.data.enable = true
                newModList.push(data.data)
                console.log("newModList: ", newModList)
                return newModList
            })
            message.success(`${i18n.t('mod.subscribe.ok')} ${modid}`)
        }

    }).catch((_error: unknown) => {
        message.success(`${i18n.t('mod.fetch.error')} ${modid}`)
    })

}

interface ModItemProps {
    mod: ModInfo;
    changeMod: (mod: ModInfo) => void;
    changeEnable: (modId: string) => void;
    removeMod: (modId: string) => void | Promise<unknown>;
    modList: ModInfo[];
    setModList: Dispatch<SetStateAction<ModInfo[]>>;
}

const ModItem = (props: ModItemProps) => {

    const navigate = useNavigate();; void navigate;
    const { t } = useTranslation()

    const {removeMod, modList, setModList} = props
    const [mod, setMod] = useState<ModInfo>({} as ModInfo)
    const {cluster} = useParams()
    const [startLoading, setStartLoading] = useState(false)

    return <Spin spinning={startLoading} tip={t('mod.subscribing')}>
        <Card className='mod' style={{margin: ' 0 0 16px', backgroundColor: props?.mod?.update?"#583D23":""}}>
            <Row onClick={() => {
                props.changeMod(props?.mod)
            }}>
                {props?.mod?.installed && <>
                    <div style={{display:"flex", justifyContent:"stretch", flex:"1", overflow:"hidden"}}>
                        <div style={{flexBasis:"20%", marginRight: "20px"}}>
                            <img
                                style={{display: "inline-block", maxWidth: "auto"}}
                                alt="example"
                                src={props.mod.img}
                            />
                        </div>

                        <div style={{flexBasis:"80%", overflow:"hidden"}}>

                            <div style={{
                                fontSize: '16px',
                                paddingBottom: '8px',
                                maxWidth: '100%',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                            }}
                            >

                                <span style={{}}>{props?.mod?.name}</span>
                            </div>
                            <div>
                                {props?.mod?.update && <Badge count={1}>
                                    <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')}
                                            defaultChecked={props?.mod?.enable}
                                            onChange={() => {
                                                props.changeEnable(props?.mod?.modid)
                                            }}
                                    />
                                </Badge>}
                                {!props?.mod?.update &&
                                <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')}
                                        defaultChecked={props?.mod?.enable}
                                        onChange={() => {
                                            props.changeEnable(props?.mod?.modid)
                                        }}
                                />}
                                {props?.mod?.modid !== "client_mods_disabled" &&<>
                                    <Popconfirm
                                        title={t('mod.delete.title')}
                                        okText={t('panel.y')}
                                        cancelText={t('panel.n')}
                                        onConfirm={() => {
                                            deleteModInfo(cluster, mod.modid)
                                                .then((resp: ApiResult<unknown>) => {
                                                    if (resp.code === 200) {
                                                        message.success(t('mod.delete.ok'))
                                                        removeMod(mod.modid)
                                                    }
                                                })
                                        }}
                                    >
                                        <Button type="text" danger onClick={() => {
                                            setMod(props.mod)
                                        }}>
                                            {t('mod.delete')}
                                        </Button>
                                    </Popconfirm>
                                </> }

                                {/*
                                <Button type="link" onClick={
                                    () => navigate(`/dashboard/modinfo/${props.mod.modid}`)
                                }>
                                    编辑
                                </Button>
                                */}
                                {props?.mod?.update && <span>{t('mod.update.confirm.title')}</span>}
                            </div>
                        </div>
                    </div>
                </>}
            </Row>
            <Row>
                {props?.mod?.installed === false && <>
                    <Col flex="64px">
                        <img
                            alt="example"
                            src={props?.mod?.img}
                        />
                    </Col>
                    <Col flex="auto" style={{paddingLeft: '16px'}}>
                        <Row>
                            <Col span={24}><span style={{
                                fontSize: '16px'
                            }}>{props?.mod?.modid}</span></Col>
                        </Row>
                        <Row style={{
                            marginTop: '12px'
                        }}>
                            <Col span={12}/>
                            <Col span={24}>

                                <Popconfirm
                                    title={t('mod.install.confirm.title')}
                                    okText={t('panel.y')}
                                    cancelText={t('panel.n')}
                                    onConfirm={() => {
                                        subscribeMod(props?.mod?.modid, modList, setModList, setStartLoading)
                                    }}
                                >
                                    <Button type="primary" onClick={() => {
                                        setMod(props.mod)
                                    }}>
                                        {t('mod.install')}
                                    </Button>
                                </Popconfirm>
                            </Col>
                        </Row>
                    </Col>
                </>}
            </Row>
        </Card>
    </Spin>
}

export default ModItem