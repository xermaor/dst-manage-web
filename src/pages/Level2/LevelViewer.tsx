import React, {useEffect, useState} from "react";
import { Alert, Col, Row, Select, Tabs } from "antd";
import { message } from '../../lib/feedback';
import {parse, format} from "lua-json";
import './index.css';
import styles from './LevelViewer.module.css';
import {useTranslation} from "react-i18next";
import i18n from "../../locales/i18n.tsx";

export interface LevelViewItem {
    image: { x: number; y: number };
    text: React.ReactNode;
    desc?: Record<string, string>;
    value: string;
}

export interface SettingGroup {
    order: number;
    text: React.ReactNode;
    desc?: Record<string, string>;
    atlas: {
        width: number;
        height: number;
        item_size: number;
    };
    items: Record<string, LevelViewItem>;
}

export type SettingGroups = Record<string, SettingGroup>;

export interface WorldSettingLanguage {
    forest: {
        WORLDGEN_GROUP: SettingGroups;
        WORLDSETTINGS_GROUP: SettingGroups;
    };
    cave: {
        WORLDGEN_GROUP: SettingGroups;
        WORLDSETTINGS_GROUP: SettingGroups;
    };
}

export interface WorldSetting {
    zh: WorldSettingLanguage;
    en: WorldSettingLanguage;
}

export interface PorklandSetting {
    WORLDGEN_GROUP?: SettingGroups;
    WORLDSETTINGS_GROUP?: SettingGroups;
}

interface LevelObject {
    location?: string;
    overrides?: Record<string, unknown>;
}

function getLevelObject(value: string): LevelObject {
    value = value.replace(/\n/g, "")
    try {
        return (parse(value) ?? {}) as LevelObject
    } catch (error: unknown) {
        message.warning(i18n.t("level.warning.lua.error"))
        console.log(error)
        return {}
    }
}

interface AtlasIconProps {
    imageUrl: string;
    x: number;
    y: number;
}

const AtlasIcon: React.FC<AtlasIconProps> = ({ imageUrl, x, y }) => {
    const setNode = React.useCallback((node: HTMLDivElement | null) => {
        if (!node) return;
        node.style.setProperty('--atlas-image', `url(${imageUrl})`);
        node.style.setProperty('--atlas-x', `${x}%`);
        node.style.setProperty('--atlas-y', `${y}%`);
    }, [imageUrl, x, y]);
    return <div ref={setNode} className={styles.itemIcon} />;
};

interface GroupProps {
    leveldataoverride?: string;
    data?: SettingGroups;
    url: string;
    leveldataoverrideObject: Record<string, unknown>;
    onStateChange: (name: string, newValue: unknown) => void;
    changeValue: (value: string) => void;
    type: string;
    isWorldGen?: boolean;
}

const Group: React.FC<GroupProps> = ({
                                         leveldataoverride,
                                         data,
                                         url,
                                         leveldataoverrideObject,
                                         onStateChange,
                                         changeValue,
                                         type,
                                         isWorldGen
                                     }) => {

    // console.log(leveldataoverride, data, url, leveldataoverrideObject);

    function getWebp(key: string, key2: string) {
        if (type === 'porkland' && key === 'global' && isWorldGen) {
            return url
        }
        if (type === 'porkland' && (key === 'survivors' || key === 'global')) {
            return './misc/worldsettings_customization.webp'
        }
        const list = [
            'task_set', 'boons', 'rock', 'mushroom', 'weather',
        ]
        if (type === 'porkland' && list.includes(key2)) {
            return './misc/worldgen_customization.webp'
        }
        return url
    }

    if (!data) {
        return null
    }

    return (
        <>
            {Object.keys(data)
                .sort((a, b) => data[a].order - data[b].order)
                .map(key =>
                    <div key={key} className={styles.groupSection}>
                        <h3>{data[key].text}</h3>
                        <Row gutter={[16, 16]}>
                            {Object.entries(data[key].items)
                                .map(([key2, value]) => {
                                    const options =
                                        (value.desc !== undefined && value.desc !== null)
                                            ? Object.entries(value.desc).map(([k, v]) => ({
                                                value: k,
                                                label: v,
                                            }))
                                            : (data[key].desc !== undefined && data[key].desc !== null)
                                                ? Object.entries(data[key].desc).map(([k, v]) => ({
                                                    value: k,
                                                    label: v,
                                                }))
                                                : undefined
                                    return (
                                        <Col key={key2} xs={24} sm={12} md={8} lg={8} xl={4}>
                                                <div className={styles.itemRow}>
                                                    <AtlasIcon
                                                        imageUrl={getWebp(key, key2)}
                                                        x={-(Math.round(value.image.x * data[key].atlas.width / data[key].atlas.item_size) * 100)}
                                                        y={-(Math.round(value.image.y * data[key].atlas.height / data[key].atlas.item_size) * 100)}
                                                    />
                                                    <div className={styles.itemContent}>
                                                    <span>{value.text}</span>
                                                    <Item
                                                        options={options}
                                                        currentValue={leveldataoverrideObject[key2] as string | undefined}
                                                        defaultValue={value.value}
                                                        name={key2}
                                                        leveldataoverride={leveldataoverride ?? ''}
                                                        onStateChange={onStateChange}
                                                        changeValue={changeValue}
                                                    />
                                                </div>
                                            </div>
                                        </Col>
                                    )
                                })
                            }
                        </Row>
                    </div>
                )}
        </>
    );
}

interface ItemProps {
    currentValue?: string;
    defaultValue: string;
    options?: Array<{ value: string; label: string }>;
    name: string;
    leveldataoverride: string;
    onStateChange: (name: string, newValue: unknown) => void;
    changeValue: (value: string) => void;
}

const Item: React.FC<ItemProps> = ({
                                       currentValue,
                                       defaultValue,
                                       options,
                                       name,
                                       leveldataoverride,
                                       onStateChange,
                                       changeValue
                                   }) => {
    const {t} = useTranslation();
    const isDefault = currentValue === defaultValue;

    function handleChange(value: string) {
        try {
            console.log("value", value)
            const data = parse(leveldataoverride.replace(/\n/g, "")) as { overrides?: Record<string, unknown> };
            if (!data.overrides) data.overrides = {};
            data.overrides[name] = value;
            onStateChange(name, value);
            changeValue(format(data));
        } catch (error: unknown) {
            console.log(error)
            message.warning(t("level.warning.lua.error"));
        }
    }

    const selectClassName = isDefault ? "" : "selected";
    return (
        <div>
            <Select
                value={currentValue}
                defaultValue={defaultValue}
                onChange={handleChange}
                className={`${styles.fullWidthSelect} ${selectClassName}`}
                options={options}
            />
        </div>
    );
}

interface LevelViewEditorProps {
    leveldataoverride?: string;
    dstWorldSetting: WorldSetting;
    changeValue: (value: string) => void;
    porklandSetting?: PorklandSetting;
}

const LevelViewEditor: React.FC<LevelViewEditorProps> = ({leveldataoverride, dstWorldSetting, changeValue, porklandSetting}) => {

    const {t} = useTranslation();
    const {i18n} = useTranslation();
    const [lang, setLang] = useState(i18n.language);
    useEffect(() => {
        const handleLanguageChange = (lng: string) => {
            setLang(lng);
        };

        i18n.on("languageChanged", handleLanguageChange);
        return () => {
            i18n.off("languageChanged", handleLanguageChange);
        };
    }, [i18n]);

    const overrideSource = leveldataoverride ?? '';
    const levelObject = getLevelObject(overrideSource);
    const levelType = levelObject?.location;
    const [localOverride, setLocalOverride] = useState<{
        source: string;
        overrides: Record<string, unknown>;
    }>(() => ({
        source: overrideSource,
        overrides: levelObject?.overrides ?? {},
    }));
    const leveldataoverrideObject = localOverride.source === overrideSource
        ? localOverride.overrides
        : (levelObject?.overrides ?? {});
    const handleStateChange = (name: string, newValue: unknown) => {
        setLocalOverride(current => {
            const base = current.source === overrideSource
                ? current.overrides
                : (levelObject?.overrides ?? {});
            return {
                source: overrideSource,
                overrides: {...base, [name]: newValue},
            };
        });
    };

    // 获取世界默认值
    const forestWorldGenGroup = lang.includes('zh') ? dstWorldSetting.zh.forest.WORLDGEN_GROUP : dstWorldSetting.en.forest.WORLDGEN_GROUP;
    const forestWorldSettingsGroup = lang.includes('zh') ? dstWorldSetting.zh.forest.WORLDSETTINGS_GROUP : dstWorldSetting.en.forest.WORLDSETTINGS_GROUP;
    const cavesWorldGenGroup = lang.includes('zh') ? dstWorldSetting.zh.cave.WORLDGEN_GROUP : dstWorldSetting.en.cave.WORLDGEN_GROUP;
    const cavesWorldSettingsGroup = lang.includes('zh') ? dstWorldSetting.zh.cave.WORLDSETTINGS_GROUP : dstWorldSetting.en.cave.WORLDSETTINGS_GROUP;

    const porklandItems = [
        {
            label: t("level.worldSettings"),
            children: <Group
                leveldataoverride={leveldataoverride}
                data={porklandSetting?.WORLDSETTINGS_GROUP}
                url={"/misc/customization_porkland.webp"}
                leveldataoverrideObject={leveldataoverrideObject}
                onStateChange={handleStateChange}
                changeValue={changeValue}
                type={'porkland'}
            />,
            key: '1'
        },
        {
            label: t("level.worldGeneration"),
            children: <Group
                leveldataoverride={leveldataoverride}
                data={porklandSetting?.WORLDGEN_GROUP}
                url={"/misc/customization_porkland.webp"}
                leveldataoverrideObject={leveldataoverrideObject}
                onStateChange={handleStateChange}
                changeValue={changeValue}
                type={'porkland'}
                isWorldGen
            />,
            key: '2'
        }
    ];

    const forestItems = [
        {
            label: t("level.worldSettings"),
            children: <Group
                leveldataoverride={leveldataoverride}
                data={forestWorldSettingsGroup}
                url={"/misc/worldsettings_customization.webp"}
                leveldataoverrideObject={leveldataoverrideObject}
                onStateChange={handleStateChange}
                changeValue={changeValue}
                type={'forest'}
            />,
            key: '1'
        },
        {
            label: t("level.worldGeneration"),
            children: <Group
                leveldataoverride={leveldataoverride}
                data={forestWorldGenGroup}
                url={"/misc/worldgen_customization.webp"}
                leveldataoverrideObject={leveldataoverrideObject}
                onStateChange={handleStateChange}
                changeValue={changeValue}
                type={'forest'}
            />,
            key: '2'
        }
    ];

    const caveItems = [
        {
            label: t("level.worldSettings"),
            children: <Group
                leveldataoverride={leveldataoverride}
                data={cavesWorldSettingsGroup}
                url={"/misc/worldsettings_customization.webp"}
                leveldataoverrideObject={leveldataoverrideObject}
                onStateChange={handleStateChange}
                changeValue={changeValue}
                type={'caves'}
            />,
            key: '3',
        },
        {
            label: t("level.worldGeneration"),
            children: <Group
                leveldataoverride={leveldataoverride}
                data={cavesWorldGenGroup}
                url={"/misc/worldgen_customization.webp"}
                leveldataoverrideObject={leveldataoverrideObject}
                onStateChange={handleStateChange}
                changeValue={changeValue}
                type={'caves'}
            />,
            key: '4',
        },
    ];

    return (
        <>
            <div className={`scrollbar ${styles.editorScroll}`}>
                {levelType === 'forest' && <Tabs items={forestItems}/>}
                {levelType === 'cave' && <Tabs items={caveItems}/>}
                {levelType === 'porkland' && <Tabs items={porklandItems}/>}
                {(levelType !== 'forest' && levelType !== 'cave' && levelType !== 'porkland') && (
                    <Alert className={styles.supportAlert} title={`${t("level.warning.not.support.view")} ${levelType}`}
                           type="info" showIcon closable/>
                )}
            </div>
        </>
    );
}

export default LevelViewEditor;
