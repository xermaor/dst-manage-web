/* eslint-disable */
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type * as monaco from 'monaco-editor';
import type { TabsProps } from 'antd';
import { Button, Form, Input, InputNumber, message, Modal, Space, Switch, Tabs, Alert, Divider, Skeleton, Empty, Radio, Spin } from 'antd';
import {format, parse} from "lua-json";
import {useTranslation} from "react-i18next";

import {MonacoEditor} from "../NewEditor/index.tsx";
import {createLevelApi, deleteLevelApi, getLevelListApi, updateLevelsApi} from "../../api/clusterLevelApi.tsx";
import {useTheme} from "../../hooks/useTheme";
import ConfigViewEditor from "./ConfigViewEditor/index.tsx";
import type {PorklandSetting, WorldSetting} from "./ConfigViewEditor/index.tsx";
import {cave, forest, porkland} from "../../utils/dst";
import axios from "axios";
import type {ApiResponse, LevelData, LevelServerIni} from "../../type";

function base64ToUtf8(base64: string) {
    return new TextDecoder().decode(Uint8Array.from(atob(base64), c => c.charCodeAt(0)));
}

type LevelObject = {
    location?: string;
    overrides?: Record<string, unknown>;
};

interface MonacoRefHandle {
    current: monaco.editor.IStandaloneCodeEditor | null;
}

type MonacoEditorHandle = RefObject<MonacoRefHandle | null>;

interface LevelConfig {
    leveldataoverride: string;
    modoverrides: string;
    server_ini: Partial<LevelServerIni>;
}

type LevelUpdate = Partial<LevelConfig>;

interface EditableLevel extends LevelConfig {
    levelName: string;
    uuid: string;
}

interface LeveldataoverrideProps {
    editorRef: MonacoEditorHandle;
    dstWorldSetting: WorldSetting;
    levelName: string;
    level: LevelConfig;
    changeValue: (levelName: string, newValue: LevelUpdate) => void;
}

const Leveldataoverride = ({editorRef, dstWorldSetting, levelName, level, changeValue}: LeveldataoverrideProps) => {

    const {t} = useTranslation()
    const {theme} = useTheme();

    const ref = useRef(level.leveldataoverride)

    useEffect(() => {
        ref.current = level.leveldataoverride
        // console.log("leveldataoverride update")
    }, [level])

    function updateValue(newValue: string) {
        changeValue(levelName, {leveldataoverride: newValue})
        ref.current = newValue

        editorRef.current?.current?.setValue(newValue)
    }

    useEffect(() => {
        editorRef.current?.current?.setValue(level.leveldataoverride)
        editorRef.current?.current?.onDidChangeModelContent((_e) => {
            const newValue = editorRef.current?.current?.getValue() ?? '';
            changeValue(levelName, {leveldataoverride: newValue});

            ref.current = newValue
        });

    }, [])

    const LeveldataoverrideEditor = () => {
        return (
            <MonacoEditor
                ref={editorRef}
                style={{
                    "height": "52vh",
                    "width": "100%"
                }}
                options={{
                    theme: theme === 'dark' ? 'vs-dark' : ''
                }}
            />
        )
    }

    const LeveldataoverrideViewer = () => {

        function getLevelObject(value: string): LevelObject {
            value = value.replace(/\n/g, "")
            try {
                return parse(value) as LevelObject
            } catch (error: unknown) {
                message.warning(t('level.warning.lua.error'))
                console.log(error)
                return {}
            }
        }

        const [loading, setLoading] = useState(true)
        const [porklandSetting, setPorklandSetting] = useState<PorklandSetting>()
        useEffect(() => {
            if (getLevelObject(ref.current).location === 'porkland') {
                setLoading(true)
                // 获取 哈姆雷特的配置项
                axios.get<string>('/api/dst-static/porkland_setting.json')
                    .then((response) => {
                        return JSON.parse(base64ToUtf8(response.data)) as PorklandSetting
                    })
                    .then((data) => {
                        setPorklandSetting(data)
                    })
                    .catch((error: unknown) => {
                        console.error('无法加载配置文件', error);
                    }).finally(() => {
                    setLoading(false)
                })
            } else {
                setLoading(false)
            }
        }, [])

        return (
            <Skeleton loading={loading}>
                <ConfigViewEditor changeValue={updateValue} valueRef={ref} dstWorldSetting={dstWorldSetting}
                                  porklandSetting={porklandSetting}/>
            </Skeleton>

        )
    }

    const items = [
        {
            label: t('level.view'),
            children: <LeveldataoverrideViewer/>,
            key: '1',
        },
        {
            label: t('level.edit'),
            children: <LeveldataoverrideEditor/>,
            key: '2',
            forceRender: true,
        }
    ]
    return (
        <>
            <Tabs type="card" destroyOnHidden={true} items={items}/>
        </>
    )
}


interface ModoverridesProps {
    editorRef: MonacoEditorHandle;
    modoverridesRef: RefObject<string>;
    levelName: string;
    level: LevelConfig;
    changeValue: (levelName: string, newValue: LevelUpdate) => void;
}

const Modoverrides = ({editorRef, modoverridesRef, levelName, level: _level, changeValue}: ModoverridesProps) => {

    const {theme} = useTheme();

    useEffect(() => {
        editorRef.current?.current?.setValue(modoverridesRef.current)
        editorRef.current?.current?.onDidChangeModelContent((_e) => {
            const newValue = editorRef.current?.current?.getValue() ?? '';
            //console.log(newValue)
            changeValue(levelName, {modoverrides: newValue});
        });

    }, [])

    return (
        <>
            <MonacoEditor
                ref={editorRef}
                style={{
                    "height": "56vh",
                    "width": "100%"
                }}
                options={{
                    theme: theme === 'dark' ? 'vs-dark' : ''
                }}
            />
        </>

    )
}

interface ServerIniProps {
    levelName: string;
    level: LevelConfig;
    changeValue: (levelName: string, newValue: LevelUpdate) => void;
}

const ServerIni = ({levelName, level, changeValue}: ServerIniProps) => {
    const {t} = useTranslation()

    function onValuesChange(_changedValues: Record<string, unknown>, allValues: LevelServerIni) {
        changeValue(levelName, {server_ini: allValues})
    }

    return (
        <Form
            labelCol={{
                span: 3,
            }}
            wrapperCol={{
                span: 18,
            }}
            layout="horizontal"
            initialValues={level.server_ini || {
                is_master: false,
                encode_user_path: true
            }}
            onValuesChange={onValuesChange}
        >
            <br/>
            <br/>
            <Form.Item
                label={t('serverini.server_port')}
                name="server_port"
                tooltip={t('serverini.tooltip.server_port')}
            >
                <InputNumber style={{
                    width: '100%',
                }} placeholder={t('serverini.placeholder.server_port')}/>
            </Form.Item>

            <Form.Item
                label={t('serverini.is_master')}
                valuePropName="checked"
                name='is_master'
                tooltip={t('serverini.tooltip.is_master')}>
                <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')} />
            </Form.Item>

            <Form.Item
                label={t('serverini.name')}
                name="name"
                tooltip={t('serverini.name')}
            >
                <Input placeholder={t('serverini.placeholder.name')}/>
            </Form.Item>

            <Form.Item
                label={t('serverini.id')}
                name="id"
                tooltip={t('serverini.tooltip.id')}
            >
                <InputNumber
                    style={{
                        width: '100%',
                    }}
                    placeholder={t('serverini.id')}/>
            </Form.Item>

            <Form.Item
                label={t('serverini.encode_user_path')}
                valuePropName="checked"
                name='encode_user_path'
                tooltip={t('serverini.tooltip.encode_user_path')}
            >
                <Switch checkedChildren={t('switch.open')} unCheckedChildren={t('switch.close')} defaultChecked/>
            </Form.Item>

            <Form.Item
                label={t('serverini.authentication_port')}
                name='authentication_port'
                tooltip={t('serverini.authentication_port')}
            >
                <InputNumber style={{
                    width: '100%',
                }} placeholder={t('serverini.authentication_port')}/>
            </Form.Item>

            <Form.Item
                label={t('serverini.master_server_port')}
                name='master_server_port'
                tooltip={t('serverini.master_server_port')}
            >
                <InputNumber
                    style={{
                        width: '100%',
                    }}
                    placeholder={t('serverini.master_server_port')}/>
            </Form.Item>
        </Form>
    )
}

type WorldConfigItem = {
    name?: string;
    category?: string;
    galleryful?: number;
    invisible?: boolean;
    extra?: string;
    is_cave?: boolean;
    note?: string;
    desc?: string;
};

interface ParsedWorldConfigItem extends WorldConfigItem {
    id: string;
}

function parseWorldConfig(modoverrides: unknown): ParsedWorldConfigItem[] {
    try {
        const object = parse(modoverrides as string) as Record<string, {
            configuration_options?: { world_config?: Record<string, WorldConfigItem> };
        }>
        // workshop-1754389029
        if (object === null) {
            return []
        }
        const mod = object['workshop-1754389029']
        if (mod === null || mod === undefined || mod.configuration_options === undefined || mod.configuration_options.world_config === undefined) {
            return []
        }

        const world_config = mod.configuration_options.world_config
        console.log("lua to js", world_config)
        const keys = Object.keys(world_config)
        const items: ParsedWorldConfigItem[] = []
        for (const key of keys) {
            const entry = world_config[key]
            items.push({
                id: key,
                name: entry.name,
                category: entry.category,
                galleryful: entry.galleryful,
                invisible: entry.invisible,
                extra: entry.extra,
                is_cave: entry.is_cave,
                note: entry.note,
                desc: entry.desc,
            })
        }
        return items
    } catch (error: unknown) {
        console.log(error)
        return []
    }
}

interface LevelItemProps {
    dstWorldSetting: WorldSetting;
    levelName: string;
    level: LevelConfig;
    changeValue: (levelName: string, newValue: LevelUpdate) => void;
}

const LevelItem = ({dstWorldSetting, levelName, level, changeValue}: LevelItemProps) => {
    const {t} = useTranslation()

    const modoverridesRef = useRef(level.modoverrides)
    const editorRef = useRef<MonacoRefHandle | null>(null)
    const editorRef2 = useRef<MonacoRefHandle | null>(null)

    useEffect(() => {
        editorRef?.current?.current?.setValue(level.modoverrides)
        editorRef2?.current?.current?.setValue(level.leveldataoverride)
    }, [level])

    const [form] = Form.useForm()
    form.setFieldsValue({
        world_config: parseWorldConfig(level.modoverrides)
    })


    type WorldConfigFormItem = Record<string, unknown> & { id?: string };

    const _formValueChange = (_changedValues: unknown, allValues: { world_config?: WorldConfigFormItem[] }) => {

        const world_config = allValues.world_config
        if (world_config === null || world_config === undefined) {
            return
        }
        world_config.forEach((item) => {
            if (item !== null || item !== undefined) {
                Object.keys(item).forEach((key) => {
                    if (item[key] === undefined) {
                        delete item[key];
                    }
                });
            }

        })
        // 转成对象
        const object: Record<string, unknown> = {}
        if (world_config === null || world_config === undefined) {
            return
        }
        world_config.forEach((item) => {
            const temp = {...item}
            delete temp['id']
            if (item.id !== undefined) {
                object[item.id] = temp
            }
        })

        let oldValue = editorRef.current?.current?.getValue() ?? ''
        const mobject = parse(oldValue) as Record<string, {
            configuration_options?: { world_config?: Record<string, unknown> } & Record<string, unknown>;
            enabled?: boolean;
        }>
        let workshop = mobject['workshop-1754389029']
        if (workshop?.configuration_options === undefined) {
            workshop = {
                configuration_options: {
                    world_config: {},
                    default_galleryful: 0,
                    auto_balancing: true,
                    no_bat: true,
                    world_prompt: false,
                    say_dest: true,
                    migration_postern: false,
                    ignore_sinkholes: false,
                    open_button: true,
                    migrator_required: false,
                    force_population: false,
                    name_button: true,
                    always_show_ui: false,
                    gift_toasts_offset: 100,
                },
                enabled: true,
            }
            mobject['workshop-1754389029'] = workshop
        }

        workshop.configuration_options!.world_config = object

        const newValue = format(mobject, {singleQuote: false})
        editorRef.current?.current?.setValue(newValue)

    }; void _formValueChange;

    const onTabItemChange = (activeKey: string) => {

        if (activeKey === '4') {
            // 更新form 的数据
            const world_config = parseWorldConfig(editorRef.current?.current?.getValue() ?? '')
            form.setFieldsValue({
                world_config
            })
        }
        if (activeKey === '2') {
            // 更新编译器的值

        }
    }

    const items: TabsProps['items'] = [
        {
            label: t('level.leveldataoverride'),
            children: <div className={'scrollbar'} style={{
                height: '62vh',
                overflowY: 'auto',
            }}>
                <Leveldataoverride editorRef={editorRef2} dstWorldSetting={dstWorldSetting} levelName={levelName}
                                   level={level}
                                   changeValue={changeValue}/>
            </div>,
            key: '1',
            forceRender: true,
        },
        {
            label: t('level.modoverrides'),
            children: <div className={'scrollbar'} style={{
                height: '60vh',
                overflowY: 'auto',
            }}>
                <Modoverrides editorRef={editorRef}
                              modoverridesRef={modoverridesRef} levelName={levelName} level={level}
                              changeValue={changeValue}/>
            </div>,
            key: '2',
            forceRender: true,
        },
        {
            label: t('level.serverIni'),
            children:
                <div className={'scrollbar'} style={{
                    height: '60vh',
                    overflowY: 'auto',
                }}>
                    <ServerIni levelName={levelName} level={level} changeValue={changeValue}/>
                </div>,
            key: '3',
            forceRender: true,
        },
    ]
    useEffect(() => {

    }, [])
    return (
        <div>
            <Tabs
                onChange={onTabItemChange}
                // destroyInactiveTabPane={true}
                items={items}
            />
        </div>
    )
}

const defaultDstWorldSetting: WorldSetting = {
    zh: {
        forest: {
            WORLDGEN_GROUP: {},
            WORLDSETTINGS_GROUP: {}
        },
        cave: {
            WORLDGEN_GROUP: {},
            WORLDSETTINGS_GROUP: {}
        }
    },
    en: {
        forest: {
            WORLDGEN_GROUP: {},
            WORLDSETTINGS_GROUP: {}
        },
        cave: {
            WORLDGEN_GROUP: {},
            WORLDSETTINGS_GROUP: {}
        }
    }
}

const App = () => {

    const {t} = useTranslation()
    const { i18n } = useTranslation();
    const lang = i18n.language;

    const levelListRef = useRef<EditableLevel[]>([]);
    const [openAdd, setOpenAdd] = useState(false)
    const [openDelete, setOpenDelete] = useState(false)
    const _levelNameRef = useRef("");; void _levelNameRef;
    const [activeKey, setActiveKey] = useState('');
    const [items, setItems] = useState<TabsProps['items']>([]);
    const newTabIndex = useRef(0);

    const [dstWorldSetting, setDstWorldSetting] = useState<WorldSetting>(defaultDstWorldSetting)

    const [loading, setLoading] = useState(true)

    useEffect(() => {
        setLoading(true)
        axios.get<string>('/api/dst-static/dst_world_setting.json')
            .then((response) => {
                return JSON.parse(base64ToUtf8(response.data)) as WorldSetting
            })
            .then((data) => {
                setDstWorldSetting(data)
                getLevelListApi()
                    .then((resp: ApiResponse<LevelData[]>) => {
                        // console.log(resp)
                        if (resp.code === 200) {
                            const levels = resp.data ?? []
                            levelListRef.current = levels
                            const items2 = levels.map((level: LevelData) => {
                                const closable = level.uuid !== "Master"
                                if (lang === "en") {
                                    if (level.uuid === "Master") {
                                        level.levelName = "Forest"
                                    }
                                    if (level.uuid === "Caves") {
                                        level.levelName = "Caves"
                                    }
                                }
                                if (!level.leveldataoverride || level.leveldataoverride === "return {}") {
                                    if (level.uuid === "Master") {
                                        level.leveldataoverride = forest
                                    } else if (level.uuid === "Caves") {
                                        level.leveldataoverride = cave
                                    } else {
                                        level.leveldataoverride = forest
                                    }
                                }
                                return {
                                    label: level.levelName,
                                    children: <LevelItem
                                        dstWorldSetting={data}
                                        level={{
                                            leveldataoverride: level.leveldataoverride,
                                            modoverrides: level.modoverrides,
                                            server_ini: level.server_ini
                                        }}
                                        levelName={level.levelName}
                                        changeValue={changeValue}
                                    />,
                                    key: level.uuid,
                                    closable: closable,
                                }
                            })
                            setItems(items2)
                            if (levels.length === 0) {
                                setActiveKey("")
                            } else {
                                setActiveKey(levels[0].uuid)
                            }
                        } else {
                            message.error(t('level.fetch.error'))
                        }
                        setLoading(false)
                    })
            })
            .catch((error: unknown) => {
                console.error('无法加载配置文件', error);
            })

    }, [])

    const onChange = (newActiveKey: string) => {
        setActiveKey(newActiveKey);
    };

    function changeValue(levelName: string, newValue: LevelUpdate) {
        const oldLevels = levelListRef.current
        levelListRef.current = oldLevels.map((level: EditableLevel) => {
            if (level.levelName === levelName) {
                return {...level, ...newValue}
            }
            return level
        })
    }

    const add = (levelName: string = '', uuid: string = '', leveldataoverride: string = '', modoverrides: string = '', server_ini: Partial<LevelServerIni> = {}) => {
        const _newActiveKey = `newTab${newTabIndex.current++}`;; void _newActiveKey;
        const newPanes = [...(items ?? [])];

        const newLevel: EditableLevel = {
            levelName,
            uuid,
            leveldataoverride: leveldataoverride,
            modoverrides: modoverrides,
            server_ini: server_ini
        }

        const newLevels = [...levelListRef.current]
        newLevels.push(newLevel)
        levelListRef.current = newLevels

        newPanes.push({
            label: levelName,
            children: <LevelItem dstWorldSetting={dstWorldSetting} level={{
                leveldataoverride: newLevel.leveldataoverride,
                modoverrides: newLevel.modoverrides,
                server_ini: newLevel.server_ini
            }} levelName={levelName} changeValue={changeValue}/>,
            key: uuid,
        })
        setItems(newPanes);
        setActiveKey(uuid);

    }
    const remove = (targetKey: string) => {

        setDeleteLevelName(targetKey)
        setOpenDelete(true)

        // let newActiveKey = activeKey;
        // let lastIndex = -1;
        // items.forEach((item, i) => {
        //     if (item.key === targetKey) {
        //         lastIndex = i - 1;
        //     }
        // });
        // const newPanes = items.filter((item) => item.key !== targetKey);
        // if (newPanes.length && newActiveKey === targetKey) {
        //     if (lastIndex >= 0) {
        //         newActiveKey = newPanes[lastIndex].key;
        //     } else {
        //         newActiveKey = newPanes[0].key;
        //     }
        // }
        // setItems(newPanes);
        // setActiveKey(newActiveKey);
        //
        // // TODO 删除对应的level
        // levelListRef.current = levelListRef.current.filter((item) => item.levelName !== targetKey)
    };
    const removeLevel = (targetKey: string) => {
        let newActiveKey = activeKey;
        let lastIndex = -1;
        (items ?? []).forEach((item, i) => {
            if (item?.key === targetKey) {
                lastIndex = i - 1;
            }
        });
        const newPanes = (items ?? []).filter((item) => item?.key !== targetKey);
        if (newPanes.length && newActiveKey === targetKey) {
            if (lastIndex >= 0) {
                newActiveKey = newPanes[lastIndex].key as string;
            } else {
                newActiveKey = newPanes[0].key as string;
            }
        }
        setItems(newPanes);
        setActiveKey(newActiveKey);

        // TODO 删除对应的level
        levelListRef.current = levelListRef.current.filter((item) => item.uuid !== targetKey)
    }
    const onEdit: TabsProps['onEdit'] = (targetKey, action) => {
        if (action === 'add') {
            add();
        } else {
            remove(targetKey as string);
        }
    };

    const [confirmLoading, setConfirmLoading] = useState(false)
    const [deleteLevelName, setDeleteLevelName] = useState("")

    interface CreateLevelForm {
        levelName?: string;
        uuid?: string;
        type?: 'forest' | 'cave' | 'porkland';
        leveldataoverride?: string;
        modoverrides?: string;
        server_ini?: Partial<LevelServerIni>;
    }

    const [levelForm] = Form.useForm<CreateLevelForm>()

    function onCreateLevel() {

        levelForm.validateFields().then(() => {

            const body = levelForm.getFieldsValue()

            if (body.levelName === undefined || body.levelName === '') {
                message.warning(t('level.warning.name.not.allow.null'))
                return
            }

            if (body.type === "forest") {
                body.leveldataoverride = forest
            } else if (body.type === 'porkland') {
                body.leveldataoverride = porkland
            } else {
                body.leveldataoverride = cave
            }
            body.modoverrides = getMasterModoverrides()
            // 初始化
            body.server_ini = getNextServerIni(body.levelName)

            setConfirmLoading(true)
            createLevelApi(body).then((resp: ApiResponse<LevelData>) => {
                if (resp.code === 200 && resp.data) {
                    message.success(`${body.levelName} ${t('level.create.success')}`)
                    const data = resp.data
                    console.log("data", data)
                    add(body.levelName ?? '', data.uuid, data.leveldataoverride, data.modoverrides, data.server_ini)
                    setConfirmLoading(false)
                    setOpenAdd(false)
                } else {
                    message.error(`${body.levelName} ${t('level.create.error')}`)
                }
            })
        }).catch((err: { errorFields?: Array<{ errors: string[] }> }) => {
            // 验证不通过时进入
            message.error(err.errorFields?.[0]?.errors[0] ?? '')
        });

    }

    const validateName1 = (_: unknown, value?: string) => {
        const stringList = levelListRef.current.map((level) => level.levelName)
        // 判断是否重复字符串
        if (value && stringList.includes(value)) {
            return Promise.reject(new Error(t('level.name.duplication')));
        }
        return Promise.resolve();
    };

    const validateName2 = (_: unknown, value?: string) => {

        const stringList = levelListRef.current.map((level) => level.uuid)
        // 判断是否重复字符串
        if (value && stringList.includes(value)) {
            return Promise.reject(new Error(t('level.filename.duplication')));
        }
        // 判断是否为子串
        for (let i = 0; i < stringList.length; i++) {
            if (value && stringList[i].includes(value)) {
                return Promise.reject(new Error(t('level.filename.error.substring')));
            }
        }

        // 判断是否以英文开头且不含有特殊字符
        const regex = /^[a-zA-Z][a-zA-Z0-9]*$/;
        if (value && !regex.test(value)) {
            return Promise.reject(new Error(t('level.filename.error.contain.special.characters')));
        }

        return Promise.resolve();
    };

    const validateName3 = (_: unknown, value?: string) => {
        console.log("value3", value)
        if (!value) {
            return Promise.reject(new Error(t('level.required.type')));
        }
        return Promise.resolve();
    };


    function getMasterModoverrides() {
        const levels = levelListRef.current
        let modoverrides = "return {}"
        levels.forEach((level) => {
            if (level.uuid === "Master") {
                modoverrides = level.modoverrides
            }
        })
        return modoverrides
    }

    function getNextServerIni(levelName: string): LevelServerIni {
        const levels = levelListRef.current
        let _nextId = 11001; void _nextId;
        let _nextPort = 11001; void _nextPort;
        let _master_server_port = 27019; void _master_server_port;
        let _authentication_port = 8769; void _authentication_port;

        let maxId = 0
        let maxPort = 0
        let maxMaster_server_port = 0
        let maxAuthentication_port = 0

        levels.forEach((level) => {
            const id = level.server_ini?.id ?? 0
            const serverPort = level.server_ini?.server_port ?? 0
            const authenticationPort = level.server_ini?.authentication_port ?? 0
            const masterServerPort = level.server_ini?.master_server_port ?? 0
            if (id > maxId) {
                maxId = id
            }
            if (serverPort > maxPort) {
                maxPort = serverPort
            }
            if (authenticationPort > maxAuthentication_port) {
                maxAuthentication_port = authenticationPort
            }
            if (masterServerPort > maxMaster_server_port) {
                maxMaster_server_port = masterServerPort
            }
        })

        return {
            id: maxId + 1,
            name: levelName,
            is_master: false,
            encode_user_path: true,
            server_port: maxPort + 1,
            authentication_port: maxAuthentication_port + 1,
            master_server_port: maxMaster_server_port + 1,
        }
    }

    const [spinLoading, setSpinLoading] = useState(false)
    const _handleRefresh = () => {
        setSpinLoading(true)
        getLevelListApi()
            .then((resp: ApiResponse<LevelData[]>) => {
                if (resp.code === 200) {
                    const levels = resp.data ?? []
                    levelListRef.current = levels
                    const items2 = levels.map((level: LevelData) => {
                        const closable = level.uuid !== "Master"
                        if (level.uuid !== "Master") {
                            if (level.leveldataoverride === "return {}" || level.leveldataoverride === "") {
                                level.leveldataoverride = forest
                            }
                        }
                        return {
                            label: level.levelName,
                            children: <LevelItem
                                dstWorldSetting={dstWorldSetting}
                                level={{
                                    leveldataoverride: level.leveldataoverride,
                                    modoverrides: level.modoverrides,
                                    server_ini: level.server_ini
                                }}
                                levelName={level.levelName}
                                changeValue={changeValue}
                            />,
                            key: level.uuid,
                            closable: closable,
                        }
                    })
                    setItems([...items2])
                    if (levels.length === 0) {
                        setActiveKey("")
                    } else {
                        setActiveKey(levels[0].uuid)
                    }
                    setSpinLoading(false)
                } else {
                    message.error(t('level.fetch.error'))
                }
            })
    };; void _handleRefresh;

    return (
        <>
            <Skeleton loading={loading}>
                <Spin spinning={spinLoading}>
                    {levelListRef.current.length === 0 && (<>
                        <Empty description={t('level.empty')}/>
                    </>)}
                    <Tabs
                        tabPosition={'top'}
                        style={{
                            height: '68vh',
                        }}
                        hideAdd
                        type="editable-card"
                        onChange={onChange}
                        activeKey={activeKey}
                        onEdit={onEdit}
                        items={items}
                    />
                    <Divider/>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between'
                    }}>
                        <Space size={12} wrap>
                            <Button type={"primary"} onClick={() => {
                                updateLevelsApi({levels: levelListRef.current})
                                    .then((resp: ApiResponse<void>) => {
                                        if (resp.code === 200) {
                                            message.success(t('level.save.success'))
                                        } else {
                                            message.warning(t('level.save.error'))
                                            message.warning(resp.msg || '')
                                        }
                                    })
                            }}>{t('level.save')}</Button>
                            <Button type={"primary"} onClick={() => setOpenAdd(true)}>{t('level.add')}</Button>
                        </Space>
                    </div>
                </Spin>
            </Skeleton>
            <Modal
                title={t('level.add')}
                open={openAdd}
                onOk={() => onCreateLevel()}
                confirmLoading={confirmLoading}
                onCancel={() => {
                    setOpenAdd(false)
                }}>

                <Alert message={t('level.add.tips1')} type="warning" showIcon
                       closable/>
                <br/>
                <Form
                    form={levelForm}
                    layout="vertical"
                    labelAlign={'left'}
                >
                    <Form.Item label={t('level.name')}
                               name="levelName"
                               rules={[
                                   {
                                       required: true,
                                       validator: validateName1
                                   },
                               ]}

                    >
                        <Input placeholder={t('level.placeholder.name')}/>
                    </Form.Item>
                    <Alert
                        message={t('level.add.tips2')}
                        type="warning" showIcon closable/>
                    <br/>
                    <Form.Item label={t('level.filename')}
                               name="uuid"
                               rules={[
                                   {
                                       required: false,
                                       validator: validateName2
                                   },
                               ]}
                    >
                        <Input placeholder={t('level.placeholder.filename')}/>
                    </Form.Item>
                    <Form.Item label={t('level.type')}
                               name="type"
                               rules={[
                                   {
                                       required: true,
                                       validator: validateName3,
                                       message: t('level.required.type'),
                                   },
                               ]}
                    >
                        <Radio.Group>
                            <Radio value={'forest'}>{t('level.type.forest')}</Radio>
                            <Radio value={'cave'}>{t('level.type.caves')}</Radio>
                            <Radio value={'porkland'}>{t('level.type.porkland')}</Radio>
                        </Radio.Group>
                    </Form.Item>
                </Form>

            </Modal>

            <Modal
                title={t('level.delete.confirm.title', {name: deleteLevelName})}
                open={openDelete}
                onOk={() => {
                    setConfirmLoading(true)
                    deleteLevelApi(deleteLevelName)
                        .then((resp: ApiResponse<void>) => {
                            if (resp.code === 200) {
                                message.success(t('level.delete.success'))
                                removeLevel(deleteLevelName)
                                setConfirmLoading(false)
                                setOpenDelete(false)
                            } else {
                                message.error(t('level.delete.error'))
                            }
                        })
                }}
                confirmLoading={confirmLoading}
                onCancel={() => {
                    setOpenDelete(false)
                }}
            >
                <Alert message={t('level.delete.warning')} type="warning" showIcon/>
            </Modal>
        </>
    );
};
export default App;