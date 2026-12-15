import {useState, type Dispatch, type RefObject, type SetStateAction} from "react";
import { Badge, Button, Drawer, Popconfirm, Space, Spin, Typography } from "antd";
import { message } from '../../../lib/feedback';
import {useTranslation} from "react-i18next";


import {timestampToString} from "../../../utils/dateUitls";
import {updateMod as updateModApi} from "../../../api/validated/mod";
import {getErrorText} from "../../../lib/http";

import OptionSelect from "./OptionsSelect/index.tsx";
import i18n from "i18next";
import {useModPreferences} from "../../../hooks/useModPreferences";
import type {ModConfigValues, ModInfo as ModInfoType} from "../types";

const { Paragraph } = Typography;

const ModInfo = ({mod}: {mod: ModInfoType}) => {
    const {t} = useTranslation()
    return (
        <>
            <Space size={16} wrap>
                <img alt="example" src={mod?.img}/>
                <div>
                    <span style={{
                        fontSize: '16px',
                        fontWeight: 500
                    }}>
                        {mod?.name.slice(0, 20)}
                    </span>
                    <br/>
                    <span>{t('mod.modid')}:{mod?.modid}</span>
                    <br/>
                    <span>{t('mod.author')}: {mod?.mod_config?.author !== undefined ? mod?.mod_config?.author.slice(0, 20) : ""}</span>
                </div>
                <div>
                    <span>{t('mod.version')}: {mod?.mod_config?.version}</span>
                    <div>{t('mod.lasttime')}: {timestampToString(mod.last_time! * 1000)}</div>
                    <span>{mod?.mod_config?.dont_starve_compatible === true && <span>{t('mod.dst.compatible')}</span>}</span>
                    <span>{mod?.mod_config?.dont_starve_compatible === false && <span>-</span>}</span>
                </div>
            </Space>
            <br/><br/>
            <div>
                <span>
                    {mod?.mod_config?.description}
                </span>
            </div>
        </>
    )
}


interface ModConfigOptionsProps {
    mod: ModInfoType;
    setMod?: Dispatch<SetStateAction<ModInfoType>>;
    setModList: Dispatch<SetStateAction<ModInfoType[]>>;
    defaultConfigOptionsRef: RefObject<Map<string, ModConfigValues>>;
    modConfigOptionsRef: RefObject<Record<string, ModConfigValues>>;
    defaultConfigOptions: ModConfigValues;
}

export default ({mod, setModList, defaultConfigOptionsRef, modConfigOptionsRef, defaultConfigOptions}: ModConfigOptionsProps) => {


    const {t} = useTranslation()
    const lang = i18n.language

    const [open, setOpen] = useState(false);
    const [spinning, setSpinning] = useState(false)
    const [, setSavePreferenceLoading] = useState(false)

    const {saveModPreference} = useModPreferences()

    function updateMod() {
        setSpinning(true)
        void updateModApi(lang, mod.modid)
            .then((updated) => {
                const newMod = updated as unknown as ModInfoType
                newMod.installed = true
                setModList((current) => {
                    let index = 0;
                    // eslint-disable-next-line no-plusplus
                    for (let i = 0; i < current.length; i++) {
                        if (current[i].modid === newMod.modid) {
                            index = i
                            if ((current as ModInfoType[] & {enable?: boolean}).enable) {
                                newMod.enable = true
                            }
                        }
                    }
                    current[index] = newMod
                    return [...current]
                })
                message.success(t('mod.update.ok'))
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error, t('mod.update.error')))
            })
            .finally(() => setSpinning(false))
    }

    async function _handleSavePreference() {
        setSavePreferenceLoading(true)
        try {
            const currentConfig = defaultConfigOptionsRef.current.get(mod.modid)
            if (!currentConfig) {
                message.warning(t('mod.preference.no.config'))
                return
            }
            const success = await saveModPreference(mod.modid, currentConfig)
            if (success) {
                message.success(t('mod.preference.save.ok'))
            } else {
                message.error(t('mod.preference.save.error'))
            }
        } catch (error: unknown) {
            console.error('Save preference error:', error)
            message.error(t('mod.preference.save.error'))
        } finally {
            setSavePreferenceLoading(false)
        }
    }; void _handleSavePreference;

    return (
        <>
            <Spin spinning={spinning}>
                {!mod.installed && <>
                    <span>{t('mod.none')}</span>
                </>
                }

                {(mod.installed && mod.modid === null || mod.modid === undefined) ? (
                    <span>{t('mod.choose.please')}</span>
                ) : (
                    <>
                        <div
                            style={{
                                height: '56vh',
                                overflowY: 'auto',
                                overflowX: 'auto',
                            }}
                        >
                            <ModInfo mod={mod}/>
                        </div>

                        <Space size={16}>
                            <Button type="primary" onClick={() => setOpen(true)}>
                                {t('mod.options')}
                            </Button>
                            <Popconfirm
                                title={t('mod.update.title')}
                                okText="Yes"
                                cancelText="No"
                                onConfirm={() => updateMod()}
                            >
                                {mod.update && <Badge dot>
                                    <Button style={{
                                        backgroundColor: "#149b6e"
                                    }} type="primary">
                                        {t('mod.update')}
                                    </Button>
                                </Badge>}
                                {!mod.update && <Button type="primary">
                                    {t('mod.update')}
                                </Button>}
                            </Popconfirm>
                            <Button>
                                <a
                                    target={'_blank'}
                                    href={`https://steamcommunity.com/sharedfiles/filedetails/?id=${mod.modid}`}
                                    rel="noreferrer"
                                >
                                    {t('mod.workshop')}
                                </a>
                            </Button>
                        </Space>
                    </>
                )}

                <Drawer
                    closable={{ placement: 'end' }}
                    getContainer={document.body}
                    title={`${mod?.name}`}
                    // centered
                    open={open}
                    onClose={() => setOpen(false)}
                    size={860}
                    destroyOnHidden
                    footer={null}
                    // extra={
                    //     <Button
                    //         type="primary"
                    //         loading={savePreferenceLoading}
                    //         onClick={handleSavePreference}
                    //     >
                    //         {t('mod.preference.save')}
                    //     </Button>
                    // }
                >
                    <div>
                        {mod?.mod_config?.configuration_options !== undefined && (
                            <OptionSelect
                                key={mod.modid}
                                mod={mod}
                                defaultConfigOptions={defaultConfigOptions}
                                defaultConfigOptionsRef={defaultConfigOptionsRef}
                                modConfigOptionsRef={modConfigOptionsRef}
                            />
                        )}
                        {mod?.mod_config?.configuration_options === undefined && mod?.mod_config?.author === undefined &&<>
                            <Paragraph>
                               {t('mod.download.error.title')}
                            </Paragraph>
                            <Paragraph>
                               {t('mod.download.error.retry')}
                            </Paragraph>
                            <Paragraph>
                               {t('mod.download.error.tips')}
                            </Paragraph>
                        </>}
                        {mod?.mod_config?.configuration_options === undefined && mod?.mod_config?.author !== undefined &&<>
                            <br/>
                            <br/>
                            <span>{t('mod.tips4')}</span>
                        </>}
                    </div>
                </Drawer>

            </Spin>
        </>

    )
}