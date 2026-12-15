/* eslint-disable react/prop-types */
import {useEffect, useState, type Dispatch, type SetStateAction} from 'react';
import {Card, Switch, Popconfirm, Row, Col, Button, message, Spin, Badge} from 'antd';
import type {TFunction} from "i18next";

import './mod.css';
import {useTranslation} from "react-i18next";
import {getModInfo} from "../../../../api/modApi.tsx";
import type {ApiResult, ModInfo} from "../../types";

function subscribeMod(
    lang: string,
    t: TFunction,
    modid: string,
    _modList: ModInfo[],
    setModList: Dispatch<SetStateAction<ModInfo[]>>,
    setStartLoading: Dispatch<SetStateAction<boolean>>
) {
    setStartLoading(true)
    getModInfo(lang, "", modid).then((data: ApiResult<ModInfo>) => {
        console.log(data.data);
        if (data.code !== 200) {
            message.warning(t('mod.subscribe.error'))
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
            message.success(`${t('mod.subscribe.ok')} ${modid}`)
        }
    }).catch((error: unknown) => {
        console.log(error)
    })

}

interface ModItemProps {
    mod: ModInfo;
    changeMod: (mod: ModInfo) => void;
    changeEnable: (modId: string) => void;
    removeMod: (modId: string) => Promise<boolean>;
    modList: ModInfo[];
    setModList: Dispatch<SetStateAction<ModInfo[]>>;
}

const ModItem = (props: ModItemProps) => {

    const {t} = useTranslation()
    const {i18n} = useTranslation();
    const lang = i18n.language

    const {removeMod, modList, setModList} = props
    const [mod, setMod] = useState<ModInfo>({} as ModInfo)
    const [startLoading, setStartLoading] = useState(false)

    useEffect(()=>{
        setMod({...props.mod})
    }, [props?.mod])

    return <Spin spinning={startLoading} tip={t('mod.subscribing')}>
        <Card className='mod' style={{margin: ' 0 0 16px', backgroundColor: mod?.update ? "#583D23" : ""}}>
            <Row onClick={() => {
                props.changeMod(mod)
            }}>
                {mod?.installed && <>
                    <div style={{display: "flex", justifyContent: "stretch", flex: "1", overflow: "hidden"}}>
                        <div style={{flexBasis: "20%", marginRight: "20px"}}>
                            <img
                                style={{display: "inline-block", maxWidth: "auto"}}
                                alt="example"
                                src={props.mod.img}
                            />
                        </div>

                        <div style={{flexBasis: "80%", overflow: "hidden"}}>

                            <div style={{
                                fontSize: '16px',
                                paddingBottom: '8px',
                                maxWidth: '100%',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                            }}
                            >

                                <span style={{}}>{mod?.name}</span>
                            </div>
                            <div>
                                {mod?.update && <Badge count={1}>
                                    <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')}
                                            checked={mod?.enable}
                                            onClick={(_checked, event) => event.stopPropagation()}
                                            onChange={() => {
                                                props.changeEnable(mod?.modid)
                                            }}
                                    />
                                </Badge>}
                                {!mod?.update &&
                                    <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')}
                                            checked={mod?.enable}
                                            onChange={() => {
                                                props.changeEnable(mod?.modid)
                                            }}
                                    />}
                                {mod?.modid !== "client_mods_disabled" && <>
                                    <Popconfirm
                                        title={t('mod.delete.title')}
                                        okText="Yes"
                                        cancelText="No"
                                        onConfirm={() => removeMod(mod.modid)}
                                    >
                                        <Button type="text" danger onClick={(event) => {
                                            event.stopPropagation()
                                            setMod(props.mod)
                                        }}>
                                            {t('mod.delete')}
                                        </Button>
                                    </Popconfirm>
                                </>}
                                {mod?.update && <span>{t('mod.update')}</span>}
                            </div>
                        </div>
                    </div>
                </>}
            </Row>
            <Row>
                {mod?.installed === false && <>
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
                                    title={t('mod.install')}
                                    okText="Yes"
                                    cancelText="No"
                                    onConfirm={() => {
                                        subscribeMod(lang, t, mod?.modid, modList, setModList, setStartLoading)
                                    }}
                                >
                                    <Button type="primary" onClick={(event) => {
                                        event.stopPropagation()
                                        setMod(props.mod)
                                    }}>
                                        {t('mod.install')}
                                    </Button>
                                </Popconfirm>
                                <Popconfirm
                                    title={t('mod.delete.title')}
                                    okText="Yes"
                                    cancelText="No"
                                    onConfirm={() => removeMod(mod.modid)}
                                >
                                    <Button type="text" danger onClick={(event) => {
                                        event.stopPropagation()
                                        setMod(props.mod)
                                    }}>
                                        {t('mod.delete')}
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