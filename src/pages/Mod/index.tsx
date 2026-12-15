import {useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction} from "react";
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import { Card, Skeleton, Tabs } from "antd";
import { message } from '../../lib/feedback';
import {parse} from "lua-json";

import {getMyMods} from "../../api/validated/mod.ts";
import {getErrorText} from "../../lib/http";
import PageShell from "../../components/ui/PageShell";
import PageHeader from "../../components/ui/PageHeader";
import ModList from "./ModList/index.tsx";
import ModCatalog from "./ModCatalog/index.tsx";

import Workshop from "./Workshop/index.tsx";
import UgcAcf from "./UgcAcf/index.tsx";
import {useLevelsStore} from "../../store/useLevelsStore";
import {useModPreferences} from "../../hooks/useModPreferences";
import type {ModConfigOption, ModConfigValues, ModInfo, ModLevel} from "./types";


export default () => {

    const {cluster} = useParams()
    const { t } = useTranslation()

    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('1')
    const [selectedLevelUuid, setSelectedLevelUuid] = useState('')

    // 模组列表展示数据
    const [modList, setmodList] = useState<ModInfo[]>([])
    const [modDataList, setModDataList] = useState<ModInfo[]>([])
    // 模组默认的配置项 Module default configuration items
    const defaultConfigOptionsRef = useRef<Map<string, ModConfigValues>>(new Map())
    // 模组配置项
    const modConfigOptionsRef = useRef<Record<string, ModConfigValues>>({})

    const {getAllPreferences, applyPreference} = useModPreferences()

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true)
            try {
                const modInfoList = await getMyMods() as unknown as ModInfo[]
                setmodList([...modInfoList])
                setModDataList([...modInfoList])
                const loadedLevels = await reFlushLevels(cluster || '') as ModLevel[]
                const defaultLevel = findDefaultLevel(loadedLevels)
                if (defaultLevel) {
                    setSelectedLevelUuid(defaultLevel.uuid)
                    await initModConfigList(defaultLevel.modoverrides, modInfoList, setmodList, defaultConfigOptionsRef, modConfigOptionsRef)
                } else {
                    setmodList([])
                }
            } catch (error) {
                console.error('fetch mod data failed:', error)
                message.error(getErrorText(error, t('mod.fetch.error')))
            } finally {
                setLoading(false)
            }
        }
        void fetchData()
    }, [])

    const levels = useLevelsStore((state) => state.levels) as ModLevel[]
    const reFlushLevels = useLevelsStore((state) => state.reFlushLevels)

    function findDefaultLevel(levelList: ModLevel[]) {
        if (!Array.isArray(levelList) || levelList.length === 0) {
            return null
        }
        return levelList.find((level) => level.uuid === 'Master') || levelList[0]
    }

    async function changeLevel(newLevel: string) {
        const selectedLevel = levels.find((level)=>level.uuid === newLevel)
        if (!selectedLevel) {
            message.warning(t('level.fetch.error'))
            return
        }
        setSelectedLevelUuid(newLevel)
        const modoverrides = selectedLevel.modoverrides
        const newModDataList = modDataList.map((a)=>{
            return {...a}
        })
        await initModConfigList(modoverrides, newModDataList, setmodList, defaultConfigOptionsRef, modConfigOptionsRef)
    }

    async function initModConfigList(
        modoverrides: string,
        subscribeModList: ModInfo[],
        setModList: Dispatch<SetStateAction<ModInfo[]>>,
        defaultConfigOptionsRef: RefObject<Map<string, ModConfigValues>>,
        modConfigOptionsRef: RefObject<Record<string, ModConfigValues>>
    ) {
        const workshopMap = parseModoverrides(modoverrides);

        // subscribeModList.push({
        //     mod_config: {
        //         author: "kelei",
        //         description: "禁用本地所有模组，tips: 这个只是个虚拟的模组，只是兼容了下。如果不知道是干什么用的请不要开启！！！ 不支持自定禁用某些模组 \n\n 请勿乱点！！！\n\n 如果要删除，对应模组配置里面的 client_mods_disabled = {\n" +
        //             "    configuration_options = {},\n" +
        //             "    enabled = true,\n" +
        //             "  },",
        //         name: "client_mods_disabled",
        //         configuration_options: []
        //     },
        //     enable: false,
        //     update: false,
        //     modid: "client_mods_disabled",
        //     installed: true,
        //     name: "client_mods_disabled",
        //     img: "https://steamuserimages-a.akamaihd.net/ugc/1829046490069435373/B2073D1E5B13DA00D29D316FC946C154C0854146/?imw=64&imh=64&ima=fit&impolicy=Letterbox&imcolor=%23000000&letterbox=true"
        //
        // })
        const modOptions: Record<string, ModConfigValues> = {}
        const visibleModList: ModInfo[] = []
        const subscribeModMap = new Map<string, ModInfo>()
        subscribeModList.forEach((mod) => {
            const {modid} = mod
            subscribeModMap.set(modid, mod)
            const options = mod.mod_config?.configuration_options
            if (typeof options === 'object' && options !== undefined && options !== null) {
                const defaultOptions: ModConfigValues = {}
                options.forEach((item: ModConfigOption) => {
                    if (item.default !== '' && item.name !== "null" && item.name !== undefined && item.name !== null) {
                        defaultOptions[item.name] = item.default
                    }
                })
                modOptions[modid] = defaultOptions
            }
            if (workshopMap.has(modid)) {
                mod.enable = true
                mod.installed = true
                visibleModList.push(mod)
            }
        });

        // 一次性获取所有模组的偏好配置
        const allPreferences = await getAllPreferences()

        if (allPreferences) {
            // 遍历所有模组，仅对未启用的模组应用已保存的偏好配置
            subscribeModList.forEach((mod) => {
                const {modid} = mod

                // 只有模组未启用时，才应用保存的偏好配置
                // 已启用的模组使用 workshopMap 中当前的配置（即实际生效的配置）
                if (!mod.enable) {
                    const defaultConfig = modOptions[modid] || {}
                    const savedPreference = allPreferences[modid]

                    if (savedPreference) {
                        // 智能合并：保留新增的配置项，同时应用已保存的偏好
                        // Preference values are stored Lua option values for this module.
                        const mergedConfig = (applyPreference(modid, {[modid]: {...defaultConfig, ...savedPreference}}) || defaultConfig) as ModConfigValues
                        workshopMap.set(modid, mergedConfig)
                    }
                }
            })
        }

        // 如果当前世界的 modoverrides 中有未订阅/未安装的 mod，仍显示出来用于编辑或删除。
        workshopMap.forEach((_value, key) => {
            if (subscribeModMap.get(key) === undefined) {
                visibleModList.push({
                    mod_config: {
                        author: "unknown",
                        name: "unknown"
                    },
                    name: "",
                    update: false,
                    modid: key,
                    installed: false,
                    enable: true
                })
            }
        });

        visibleModList.sort((a, b) => {
            if (a.enable === b.enable) {
                return 0;
            }
            if (a.enable) {
                return -1; // a在前
            }
            return 1; // b在前
        });

        setModList(visibleModList || [])
        defaultConfigOptionsRef.current = workshopMap
        modConfigOptionsRef.current = modOptions
    }

    function parseModoverrides(modoverrides: string) {
        try {
            const result = parse(modoverrides) as Record<string, {configuration_options?: ModConfigValues}>
            const keys = Object.keys(result)
            const workshopMap = new Map<string, ModConfigValues>();
            keys.forEach((workshopId: string) => {
                workshopMap.set(workshopId.replace('workshop-', '').replace('"', '').replace('"', ''), {...(result[workshopId]?.configuration_options || {})})
            })
            return workshopMap
        } catch (error: unknown) {
            void error
            return new Map<string, ModConfigValues>()
        }
    }


    const reloadMyMods = async () => {
        try {
            const modInfoList = await getMyMods() as unknown as ModInfo[]
            setmodList([...modInfoList])
            setModDataList([...modInfoList])
        } catch (error) {
            message.error(getErrorText(error, t('mod.fetch.error')))
        }
    }

    const items = [
        {
            key: '1',
            label: t('mod.Setting'),
            children: <ModList modList={modList} setModList={setmodList}
                               defaultConfigOptionsRef={defaultConfigOptionsRef}
                               modConfigOptionsRef={modConfigOptionsRef}
                               changeLevel={(newLevel: string) => changeLevel(newLevel)}
                               selectedLevelUuid={selectedLevelUuid}
            />,
        },
        {
            key: '2',
            label: t('mod.Subscribe'),
            children: <Workshop addModList={setmodList}/>,
        },
        {
            key: '3',
            label: t('mod.UgcMod'),
            children: <UgcAcf />,
        },
        {
            key: '4',
            label: t('mod.Catalog'),
            children: <ModCatalog onInstalled={reloadMyMods} />,
        },
    ];

    return (
        <PageShell>
            <PageHeader title={t('menu.mod')} />
            <Card styles={{ body: { paddingTop: 8 } }}>
                <Skeleton loading={loading}>
                    <Tabs activeKey={activeTab} items={items} onChange={(key: string) => {
                        setActiveTab(key)
                    }}/>
                </Skeleton>
            </Card>
        </PageShell>
    )
}