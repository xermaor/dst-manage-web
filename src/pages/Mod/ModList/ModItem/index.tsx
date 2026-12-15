
import {useState, type Dispatch, type SetStateAction} from 'react';
import { Card, Switch, Popconfirm, Row, Col, Button, Spin, Badge } from 'antd';
import { message } from '../../../../lib/feedback';
import type {TFunction} from "i18next";

import './mod.css';
import {useTranslation} from "react-i18next";
import {getModInfo} from "../../../../api/validated/mod";
import type {ModInfo} from "../../types";

function subscribeMod(
    lang: string,
    t: TFunction,
    modid: string,
    _modList: ModInfo[],
    setModList: Dispatch<SetStateAction<ModInfo[]>>,
    setStartLoading: Dispatch<SetStateAction<boolean>>
) {
    setStartLoading(true)
    getModInfo(lang, modid).then((data) => {
        const modInfo = data as unknown as ModInfo
        modInfo.installed = true
        modInfo.enable = true
        setModList((current) => {
            const newModList = current.filter((mod) => mod.modid !== modid)
            newModList.push(modInfo)
            return newModList
        })
        message.success(`${t('mod.subscribe.ok')} ${modid}`)
    }).catch(() => {
        message.warning(t('mod.subscribe.error'))
    }).finally(() => {
        setStartLoading(false)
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
    const mod = props.mod
    const [startLoading, setStartLoading] = useState(false)

    return <Spin spinning={startLoading} description={t('mod.subscribing')}>
        <Card className={`mod mod-item${mod?.update ? ' mod-item-update' : ''}`}>
            <Row onClick={() => {
                props.changeMod(mod)
            }}>
                {mod?.installed && <>
                    <div className="mod-item-installed-row">
                        <div className="mod-item-image-col">
                            <img
                                className="mod-item-image"
                                alt="example"
                                src={props.mod.img}
                            />
                        </div>

                        <div className="mod-item-content">

                            <div className="mod-item-name">

                                <span>{mod?.name}</span>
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
                    <Col flex="auto" className="mod-item-info-col">
                        <Row>
                            <Col span={24}><span className="mod-item-id">{props?.mod?.modid}</span></Col>
                        </Row>
                        <Row className="mod-item-actions">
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