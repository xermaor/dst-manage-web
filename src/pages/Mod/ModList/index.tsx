import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import _ from "lodash";
import { Row, Col, Button, Space, Tooltip, Alert, Popconfirm, Spin, Select } from 'antd';
import { message } from '../../../lib/feedback';
import {useNavigate, useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {format} from "lua-json";

import {updateAllModInfos} from '../../../api/validated/mod';
import {updateLevels} from '../../../api/validated/game';
import {getErrorText} from '../../../lib/http';
import ModItem from "./ModItem/index.tsx";
import ModConfigOptions from "../ModConfigOptions/index.tsx";
import {useLevelsStore} from "../../../store/useLevelsStore";
import i18n from "i18next";
import {useUserPreferences} from "../../../hooks/useUserPreferences.ts";
import type {ModConfigValues, ModInfo, ModLevel} from "../types";

interface ModListProps {
    modList: ModInfo[];
    setModList: Dispatch<SetStateAction<ModInfo[]>>;
    defaultConfigOptionsRef: RefObject<Map<string, ModConfigValues>>;
    modConfigOptionsRef: RefObject<Record<string, ModConfigValues>>;
    changeLevel: (newLevel: string) => Promise<void>;
    selectedLevelUuid: string;
}

export default ({modList, setModList,defaultConfigOptionsRef, modConfigOptionsRef, changeLevel, selectedLevelUuid}: ModListProps) => {

    const levels = useLevelsStore((state) => state.levels) as ModLevel[]
    const reFlushLevels = useLevelsStore((state) => state.reFlushLevels)
    const { t } = useTranslation()
    const navigate = useNavigate();
    const {cluster} = useParams()
    const lang = i18n.language
    const {isDismissed, dismissAlert} = useUserPreferences()

    const [confirmLoading, setConfirmLoading] = useState(false);
    const [mod, setMod] = useState<ModInfo>({} as ModInfo)
    const [activeDefaultConfig, setActiveDefaultConfig] = useState<ModConfigValues>({})
    const modListRef = useRef(modList)
    const levelsRef = useRef<ModLevel[]>(levels)
    const [showModTips1Alert, setShowModTips1Alert] = useState(true)

    const changeMod = (mod: ModInfo) => {
        const _mod = _.cloneDeep(mod);
        setMod(_mod)
        setActiveDefaultConfig({...(defaultConfigOptionsRef.current?.get(mod.modid) ?? {})})
    }

    const changeEnable = (modId: string) => {
        const newModList = modList.map((mod) =>
            mod.modid === modId ? { ...mod, enable: !mod.enable } : mod
        );
        setModList(newModList);
    };

    function isWorkshopId(str: string) {
        return /^[0-9]+$/.test(str);
    }

    function formatModOverride(targetModList: ModInfo[] = modList) {
        try {
            const chooses = targetModList.filter((mod) => mod.enable)
            const modids = chooses.map((mod) => mod.modid)
            const object = _.pick(modConfigOptionsRef.current, modids)
            const object1: Record<string, ModConfigValues | undefined> = {}
            // eslint-disable-next-line no-restricted-syntax
            for (const id of modids) {
                object1[id] = defaultConfigOptionsRef.current.get(id)
            }
            const workshopObject: Record<string, ModConfigValues> = _.merge({}, object, object1)
            const workshopIdKeys = Object.keys(workshopObject)
            const workShops: Record<string, unknown> = {}
            workshopIdKeys.forEach((workshopId: string) => {
                if (workshopObject[workshopId] === undefined) {
                    workshopObject[workshopId] = {}
                }
                let workshop: string
                if (isWorkshopId(workshopId)) {
                    workshop = `workshop-${workshopId}`
                } else {
                    workshop = workshopId
                }
                const options = workshopObject[workshopId]
                delete options.null
                if (options !== undefined || options !== null) {
                    Object.keys(options).map((k: string)=>{
                        if (options[k] === null || options[k] === undefined) {
                            delete options[k]
                        }
                    })
                }
                workShops[workshop] = {
                    configuration_options: options,
                    enabled: true
                }
            })
            console.log("结果",workShops)
            return format(workShops, {
                singleQuote: false
            })
        } catch (error: unknown) {
            console.log(error)
            message.warning(t('mod.parse.error'), (error instanceof Error ? error.message : String(error)) as unknown as number | undefined)
            return "return { error }"
        }
    }

    function saveModConfig() {
        const modoverrides = formatModOverride(modListRef.current)
        if (modoverrides === "return { error }") {
            message.warning(t('mod.parse.error'))
            return Promise.resolve(false)
        }
        const newLevels = levelsRef.current.map((item) => ({
            ...item,
            modoverrides,
        }))
        console.log("save all levels modoverrides", newLevels)
        return updateLevels(newLevels)
            .then(() => {
                message.info(t('mod.save.ok'))
                void reFlushLevels(cluster || '')
                return true
            })
            .catch((error: unknown) => {
                console.log(error);
                message.error(getErrorText(error, t('mod.save.error')))
                return false
            })
    }

    function saveLevelMod() {
        if (!selectedLevelUuid) {
            message.warning(t('level.fetch.error'))
            return
        }
        const modoverrides = formatModOverride()
        const newLevels = levels.map((item)=>{
            if (item.uuid === selectedLevelUuid) {
                return {...item, modoverrides}
            }
            return item
        })
        void updateLevels(newLevels)
            .then(() => {
                message.success(t('level.save.success'))
                void reFlushLevels(cluster || '')
            })
            .catch((error: unknown) => {
                console.log(error)
                message.error(getErrorText(error, t('level.save.error')))
            })
        console.log(newLevels)
    }

    function updateModConfigOptions() {
        setConfirmLoading(true)
        void updateAllModInfos(lang)
            .then(() => {
                message.success(t('mod.update.ok'))
            })
            .catch((error: unknown) => {
                message.warning(getErrorText(error, t('mod.update.error')))
            })
            .finally(() => setConfirmLoading(false))
    }

    const removeMod = (modId: string) => {
        const newModList = modList.filter((mod) => mod.modid !== modId)
        const modoverrides = formatModOverride(newModList)
        if (modoverrides === "return { error }") {
            message.warning(t('mod.parse.error'))
            return Promise.resolve(false)
        }
        const newLevels = levelsRef.current.map((item) => {
            if (item.uuid === selectedLevelUuid) {
                return {...item, modoverrides}
            }
            return item
        })
        return updateLevels(newLevels)
            .then(() => {
                defaultConfigOptionsRef.current.delete(modId)
                delete modConfigOptionsRef.current[modId]
                modListRef.current = newModList
                const nextMod = newModList[0] || ({} as ModInfo)
                setModList([...newModList])
                setMod((current) => current?.modid === modId ? nextMod : current)
                if (mod?.modid === modId) {
                    setActiveDefaultConfig({...(defaultConfigOptionsRef.current?.get(nextMod.modid) ?? {})})
                }
                message.success(t('mod.delete.ok'))
                void reFlushLevels(cluster || '')
                return true
            })
            .catch((error: unknown) => {
                console.log(error)
                message.error(getErrorText(error, t('mod.delete.error')))
                return false
            })
    }

    useEffect(() => {
        // 去重：根据 modid 去重，保留第一个
        const uniqueModList = modList.reduce<ModInfo[]>((acc, current) => {
            const existingMod = acc.find((item) => item.modid === current.modid);
            if (!existingMod) {
                acc.push(current);
            }
            return acc;
        }, []);

        // 如果去重后的列表和原列表不同，更新列表
        if (uniqueModList.length !== modList.length) {
            modListRef.current = uniqueModList
            setModList(uniqueModList);
            return
        }

        modListRef.current = uniqueModList
        const nextMod = uniqueModList.find((item) => item.modid === mod?.modid) || uniqueModList[0] || ({} as ModInfo)
        setMod(nextMod)
        setActiveDefaultConfig({...(defaultConfigOptionsRef.current?.get(nextMod.modid) ?? {})})
    }, [modList, mod?.modid, defaultConfigOptionsRef, setModList])

    useEffect(() => {
        levelsRef.current = levels
    }, [levels])

    useEffect(() => {
        // 检查用户是否已关闭提示
        isDismissed('mod-tips1').then((dismissed: boolean) => {
            setShowModTips1Alert(!dismissed)
        })
    }, [isDismissed])

    const handleDismissModTips1 = async () => {
        const success = await dismissAlert('mod-tips1')
        if (success) {
            setShowModTips1Alert(false)
            message.success(t('mod.dismiss.success'))
        }
    }

    const updateModSize = modList.filter((mod)=>mod.update)
    const selectedLevel: Partial<ModLevel> | undefined = levels.find((item) => item.uuid === selectedLevelUuid) || levels[0]

    const handleChange = (value: string) => {
        changeLevel(value)
    }

    return (
        <div translate="no">
            <Spin spinning={confirmLoading}>
                {showModTips1Alert && (
                    <div style={{
                        paddingBottom: 8
                    }}>
                        <Alert
                            title={t('mod.tips1')}
                            type={'info'}
                            showIcon
                            closable
                            action={
                                <Button size="small" type="link" onClick={handleDismissModTips1}>
                                    {t('mod.dismiss.button')}
                                </Button>
                            }
                        />
                    </div>
                )}

                    {updateModSize.length > 0 && <>
                        <div style={{
                            paddingBottom: 8
                        }}>
                            <Alert title={t('mod.update.pending.count', {count: updateModSize.length})} type="warning" showIcon
                                   closable/>
                        </div>
                    </>}
                    <Space size={16} wrap>
                        <Button type="primary" onClick={() => saveModConfig()}>{t('mod.save')}</Button>
                        <Popconfirm
                            title={t('mod.tips2')}
                            okText={t('panel.y')}
                            cancelText={t('panel.n')}
                            onConfirm={() => updateModConfigOptions()}
                        >
                            <Button type="primary">{t('mod.update.all')}</Button>
                        </Popconfirm>
                        <Tooltip
                            title={t('mod.tips3')}>
                            <Button type="primary"
                                    onClick={() => navigate(`/mod/add/:modId`)}>{t('mod.upload.modinfo')}</Button>
                        </Tooltip>
                        <Select
                            style={{
                                width: 120,
                            }}
                            onChange={handleChange}
                            value={selectedLevelUuid || undefined}
                            options={levels.map((level)=>{
                                return {
                                    value: level.uuid,
                                    label: level.levelName || level.uuid,
                                }
                            })}
                        />
                        <Button
                            type="primary"
                            style={{
                                backgroundColor: '#00B96B'
                            }}
                            onClick={()=>saveLevelMod()}
                        >{t('mod.save.to', {name: selectedLevel?.levelName || selectedLevel?.uuid || ''})}</Button>
                    </Space>
                    <br/><br/>
                    <Row gutter={24}>
                        <Col span={10} xs={24} md={10} lg={10}>
                            <div className={'scrollbar'} style={{
                                height: 'calc(100vh - 320px)',
                                minHeight: '400px',
                                overflowY: 'auto',
                                overflowX: 'auto'
                            }}>
                                {modList.length > 0 && <div>
                                    {modList.map((item) =>
                                        <ModItem
                                            key={item.modid}
                                            mod={item}
                                            changeMod={changeMod}
                                            changeEnable={changeEnable}
                                            removeMod={removeMod}
                                            modList={modList}
                                            setModList={setModList}
                                        />)}
                                </div>}
                            </div>
                            <br/>
                        </Col>
                        <Col span={14} xs={24} md={14} lg={14}>
                            {mod.modid !== undefined && <ModConfigOptions
                                mod={mod}
                                setMod={setMod}
                                setModList={setModList}
                                defaultConfigOptionsRef={defaultConfigOptionsRef}
                                modConfigOptionsRef={modConfigOptionsRef}
                                defaultConfigOptions={activeDefaultConfig}
                            />}
                        </Col>
                    </Row>
            </Spin>
        </div>
)
}
