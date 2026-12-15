/* eslint-disable */
import {
    Button,
    Form,
    Input,
    InputNumber,
    Space,
    Switch,
    Tabs,
    Alert,
    Divider,
    Skeleton, message, Select, type FormInstance, type InputRef,
} from 'antd';
import { useEffect, useRef, useState } from "react";
import {useTranslation} from "react-i18next";
import {format, parse} from "lua-json";
import {MinusCircleOutlined, PlusOutlined} from "@ant-design/icons";

import {getLevels, updateLevels} from "../../../api/validated/game";
import {getErrorText} from "../../../lib/http";
import type {LevelData} from "../../../type";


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

type WorkshopOverride = {
    configuration_options?: { world_config?: Record<string, unknown> } & Record<string, unknown>;
    enabled?: boolean;
};

interface WorldConfigFormEntry extends WorldConfigItem {
    id?: string;
    [key: string]: unknown;
}

interface AssemblyFormValues {
    world_config?: WorldConfigFormEntry[];
}

interface AssemblyProps {
    reload?: () => void;
}

function parseWorldConfig(modoverrides: unknown, workshopId: string): WorldConfigFormEntry[] {
    try {
        const object = parse(modoverrides as string) as Record<string, {
            configuration_options?: { world_config?: Record<string, WorldConfigItem> };
        }>
        // workshop-1754389029
        if (object === null) {
            return []
        }
        const mod = object[workshopId]
        if (mod === null || mod === undefined || mod.configuration_options === undefined || mod.configuration_options.world_config === undefined) {
            return []
        }

        const world_config = mod.configuration_options.world_config
        console.log("lua to js", world_config)
        const keys = Object.keys(world_config)
        const items: WorldConfigFormEntry[] = []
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


export default ({reload}: AssemblyProps) => {
    const {t} = useTranslation()

    const [levels, setLevels] = useState<LevelData[]>([])
    const [loading, setLoading] = useState(false)

    const [form] = Form.useForm<AssemblyFormValues>()
    const [workshopId, setWorkshopId] = useState("workshop-1754389029")

    const updateWorkshopId = (workshopId: string) => {
        setWorkshopId(workshopId)
        // 重新读取配置
        form.setFieldsValue({
            world_config: parseWorldConfig(levels[0].modoverrides, workshopId)
        })
    }

    const saveWorkshop = ()=>{

        const world_config =  form.getFieldsValue().world_config
        if (world_config === null || world_config === undefined) {
            message.warning(t('tool.assembly.cannotBeEmpty'))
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
            message.warning(t('tool.assembly.cannotBeEmpty'))
            return
        }
        world_config.forEach((item) => {
            const temp = {...item}
            delete temp['id']
            object[item.id ?? ''] = temp
        })

        const levels2 = [...levels]
        for (let level2 of levels2) {
            let oldValue = level2.modoverrides
            const mobject = parse(oldValue) as Record<string, WorkshopOverride>
            let workshop = mobject[workshopId]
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
                mobject[workshopId] = workshop
            }

            workshop.configuration_options!.world_config = object

            const newValue = format(mobject, {singleQuote: false})
            level2.modoverrides = newValue
        }

        console.log(levels2)

        void updateLevels(levels2)
            .then(() => {
                message.success(t('tool.assembly.saveSuccess'))
                reload?.()
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error, t('tool.assembly.saveError')))
            })

    }

    useEffect(() => {
        setLoading(true)
        void getLevels()
            .then((data) => {
                const loadedLevels = data as unknown as LevelData[]
                setLevels(loadedLevels)
                let workshop1 = localStorage.getItem('workshop')
                if (workshop1 === null || workshop1 === undefined || workshop1 === "") {
                    workshop1 = "workshop-1754389029"
                }
                setWorkshopId(workshop1)
                if (loadedLevels.length > 0) {
                    form.setFieldsValue({
                        world_config: parseWorldConfig(loadedLevels[0].modoverrides, workshop1)
                    })
                }
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error))
            })
            .finally(() => setLoading(false))
    }, [])

    const items = [
        {
            label: t('tool.tab.assembly'),
            children: <div>
                <SelectorMod form={form} updateWorkshopId={updateWorkshopId} workshopId={workshopId} saveWorkshop={saveWorkshop} />
            </div>,
            key: '1',
        },
        {
            label: t('tool.assembly.tab.syncConfig'),
            children: <>
                <SyncConfig levels={levels} />
            </>,
            key: '2',
            forceRender: true,
        },
    ]

    return (
        <>
            <Skeleton loading={loading}>
                <Tabs
                    items={items}
                />
            </Skeleton>
        </>
    )
}

interface SelectorModProps {
    form: FormInstance<AssemblyFormValues>;
    formValueChange?: (changedValues: Partial<AssemblyFormValues>, allValues: AssemblyFormValues) => void;
    updateWorkshopId: (workshopId: string) => void;
    workshopId: string;
    saveWorkshop: () => void;
}

const SelectorMod = ({form, formValueChange, updateWorkshopId, workshopId, saveWorkshop}: SelectorModProps) => {
    const {t} = useTranslation()

    const inputRef = useRef<InputRef>(null);

    const Connect = () => {
        return (
            <Form
                form={form}
                onValuesChange={formValueChange}
            >
                <Form.List name="world_config">
                    {(fields, {add, remove}) => (
                        <>
                            {fields.map(({key, name, ...restField}) => (
                                <div key={key}>
                                    <Space
                                        key={key}
                                        style={{
                                            display: 'flex',
                                        }}
                                        align="baseline"
                                        size={[8, 16]}
                                        wrap
                                    >
                                        <Form.Item
                                            label={t('tool.assembly.field.worldId')}
                                            key={`${key}世界id`}
                                            {...restField}
                                            name={[name, 'id']}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: t('tool.assembly.validation.worldIdRequired'),
                                                },
                                            ]}
                                        >
                                            <Input placeholder={t('tool.assembly.field.worldId')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.worldName')}
                                            key={`${key}世界名称`}
                                            {...restField}
                                            name={[name, 'name']}
                                            rules={[
                                                {
                                                    required: true,
                                                    message: t('tool.assembly.validation.worldNameRequired'),
                                                },
                                            ]}
                                        >
                                            <Input placeholder={t('tool.assembly.field.worldNamePlaceholder')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.category')}
                                            key={`${key}分类`}
                                            {...restField}
                                            name={[name, 'category']}
                                        >
                                            <Input placeholder={t('tool.assembly.field.categoryPlaceholder')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.note')}
                                            key={`${key}提示信息`}
                                            {...restField}
                                            name={[name, 'note']}
                                        >
                                            <Input placeholder={t('tool.assembly.field.notePlaceholder')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.galleryful')}
                                            key={`${key}人数`}
                                            {...restField}
                                            name={[name, 'galleryful']}
                                        >
                                            <InputNumber placeholder={t('tool.assembly.field.gallerfulPlaceholder')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.extra')}
                                            key={`${key}不分流`}
                                            {...restField}
                                            name={[name, 'extra']}
                                            valuePropName="checked"
                                        >
                                            <Switch checkedChildren={t('panel.y')} unCheckedChildren={t('panel.n')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.isCave')}
                                            key={`${key}洞穴`}
                                            {...restField}
                                            name={[name, 'is_cave']}
                                            valuePropName="checked"
                                        >
                                            <Switch checkedChildren={t('panel.y')} unCheckedChildren={t('panel.n')}/>
                                        </Form.Item>
                                        <Form.Item
                                            label={t('tool.assembly.field.invisible')}
                                            key={`${key}不可见`}
                                            {...restField}
                                            name={[name, 'invisible']}
                                            valuePropName="checked"
                                        >
                                            <Switch checkedChildren={t('panel.y')} unCheckedChildren={t('panel.n')}/>
                                        </Form.Item>
                                        <MinusCircleOutlined onClick={() => remove(name)}/>
                                    </Space>
                                    <Divider/>
                                </div>
                            ))}
                            <Form.Item>
                                <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined/>}>
                                    {t('tool.assembly.addField')}
                                </Button>
                            </Form.Item>
                        </>
                    )}
                </Form.List>
            </Form>
        )
    }

    return (
        <>
            <Alert title={t('tool.assembly.compatNotice')}
                   type="info"
                   showIcon
                   action={
                       <a target={'_blank'}
                          href="https://steamcommunity.com/sharedfiles/filedetails/?id=1754389029">{t('tool.assembly.details')}</a>
                   }
            />
            <br/>
            <Space size={16} wrap>
                <Space.Compact
                    style={{
                        width: '100%',
                    }}
                >
                    <Input defaultValue={workshopId} ref={inputRef} placeholder={t('tool.assembly.modIdPlaceholder')}/>
                    <Button type="primary" onClick={() => {
                        updateWorkshopId(inputRef.current?.input?.value || '')
                    }}>{t('backup.refresh')}</Button>
                </Space.Compact>
                <Button size={"middle"} type="primary"
                        onClick={() => localStorage.setItem("workshop", inputRef.current?.input?.value || '')}
                >{t('tool.assembly.setDefault')}</Button>
            </Space>
            <br/><br/>
            <Connect/>
            <br/><br/>
            <Button type={'primary'}
                    onClick={()=>saveWorkshop()}
            >{t('tool.assembly.saveConfig')}</Button>
        </>
    )
}


interface SyncConfigProps {
    levels: LevelData[];
    saveSyncConfig?: () => void;
}

const SyncConfig = ({levels, saveSyncConfig: _saveSyncConfig}: SyncConfigProps)=>{
    const {t} = useTranslation()

    return(
        <>
            <Space size={16} wrap>
                <Select
                    defaultValue={levels[0]?.uuid}
                    style={{
                        width: 120,
                    }}
                    // onChange={handleChange}
                    options={levels.map((level)=>{
                        return{
                            value: level.uuid,
                            label: level.levelName,
                        }
                    })}
                />
                <span>{t('tool.assembly.sync')}</span>
                <Select
                    mode="multiple"
                    defaultValue={levels[0]?.uuid}
                    style={{
                        width: 120,
                    }}
                    // onChange={handleChange}
                    options={levels.map((level)=>{
                        return{
                            value: level.uuid,
                            label: level.levelName,
                        }
                    })}
                />
            </Space>
        </>
    )
}

