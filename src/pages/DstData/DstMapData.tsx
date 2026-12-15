import { Alert, Button, Col, Image, Popconfirm, Row, Space, Tag } from "antd";
import { message } from '../../lib/feedback';
import { generateDstMap, hasWalrusHutPlains } from "../../api/validated/dstData.ts";
import { getLevels, getLevelServerLog, sendLevelCommand } from "../../api/validated/game";
import { useEffect, useState } from "react";
import useIsMobile from "../../hooks/UseIsMobile";
import { getErrorText } from "../../lib/http";
import { useTranslation } from "react-i18next";
import i18next from "../../locales/i18n.tsx";
import { parse } from "lua-json";
import {Level} from "../../types";
import {useParams} from "react-router-dom";
import style from "./DstMapData.module.css";


type LevelDataOverride = {
    location?: string;
    overrides?: Record<string, string>;
};

interface LevelListEntry {
    levelName: string;
    uuid: string;
    leveldataoverride?: string;
}

function getLevelObject(value: string): LevelDataOverride {
    if (!value) return {};
    value = value.replace(/\n/g, "");
    try {
        return parse(value) as LevelDataOverride;
    } catch {
        message.warning(i18next.t("level.warning.lua.error"));
        return {};
    }
}

export default () => {
    const { t } = useTranslation();
    const isMobile = useIsMobile();
    const {cluster} = useParams()

    const [levels, setLevels] = useState<Level[]>([]);
    const [imageUrls, setImageUrls] = useState<string[]>([]);
    const [hasWalrusHutPlainsMap, setHasWalrusHutPlainsMap] = useState<Record<string, boolean>>({});
    const [wasphive, setWasphive] = useState<string>();

    // 获取所有世界列表（使用 getLevelObject 解析 leveldataoverride）
    const fetchLevels = async () => {
        try {
            {
                const levelsData = await getLevels();
                const newLevels: Level[] = (levelsData as unknown as LevelListEntry[]).map((l) => {
                    // leveldataoverride 可能为空、"return {}" 等
                    const raw = (l.leveldataoverride && l.leveldataoverride.trim()) ? l.leveldataoverride : "";
                    let location: string = "forest"; // 默认 forest（和你之前逻辑一致）
                    try {
                        const parsed = getLevelObject(raw);
                        if (parsed && parsed.location) {
                            location = parsed.location;
                        } else {
                            // parsed 没有 location 时保持默认 forest（不依赖 uuid 判定）
                            // 如果你想在解析失败时根据 uuid 做兜底，可以在这里改成：
                            // location = l.uuid === "Caves" ? "cave" : "forest"
                        }
                    } catch (e) {
                        console.warn(`解析 leveldataoverride 失败: ${l.levelName}`, e);
                    }

                    return {
                        levelName: l.levelName,
                        uuid: l.uuid,
                        location: location as Level["location"],
                    };
                });

                setLevels(newLevels);
                setImageUrls(newLevels.map(l => `/api/dst/map/image?levelName=${l.uuid}&t=${Date.now()}`));

                // 仅对 location === 'forest' 的世界查询海象平原
                await Promise.all(
                    newLevels
                        .filter(l => l.location === "forest")
                        .map(l => fetchHasWalrusHutPlainsApi(l.uuid))
                );
            }
        } catch (err) {
            console.error("获取世界列表失败", err);
            message.error(getErrorText(err, t('dstData.map.fetchLevelsError')));
        }
    };

    // 获取某个世界是否存在海象平原
    const fetchHasWalrusHutPlainsApi = async (clusterName: string) => {
        try {
            const hasWalrus = await hasWalrusHutPlains(clusterName);
            setHasWalrusHutPlainsMap(prev => ({ ...prev, [clusterName]: hasWalrus }));
        } catch (err) {
            console.error(`查询海象平原失败: ${clusterName}`, err);
        }
    };

    useEffect(() => {
        fetchLevels();
    }, []);

    // 刷新所有图片
    const refreshImage = () => {
        setImageUrls(levels.map(l => `/api/dst/map/image?levelName=${l.uuid}&t=${Date.now()}`));
    };

    // 生成所有地图
    const generateMaps = async () => {
        try {
            await Promise.all(levels.map(l => generateDstMap(l.uuid)));
            message.success(t('dstData.map.generateSuccess'));
            refreshImage();
            // 生成成功后仅对 forest 世界重新查询海象平原
            await Promise.all(
                levels
                    .filter(l => l.location === "forest")
                    .map(l => fetchHasWalrusHutPlainsApi(l.uuid))
            );
        } catch (err) {
            console.error("生成地图失败", err);
            message.error(getErrorText(err, t('dstData.map.generateError')));
        }
    };

    // 重置世界
    const resetWorld = async (_cluster: string, levelName: string) => {
        try {
            await sendLevelCommand(levelName, "c_regenerateshard()");
            message.success(t('dstData.map.resetSuccess', {levelName}));
        } catch (err) {
            console.error("重置世界失败", err);
            message.error(getErrorText(err, t('dstData.map.resetError', {levelName})));
        }
    };

    const fetchWasphive = async (_cluster: string, levelName: string) => {
        try {
            await sendLevelCommand(levelName, "c_countprefabs(\"wasphive\")");
            const lines = await getLevelServerLog(levelName, 100);
            lines.forEach((line) => {
                if (line.includes('wasphives in the world.')) {
                    const splits = line.split(" ");
                    if (splits.length > 3) {
                        setWasphive(splits[3]);
                    }
                }
            });
        } catch (err) {
            console.error('查询杀人蜂失败', err);
        }
    }

    useEffect(() => {
        fetchWasphive(cluster||'', "Master")
    }, []);

    return (
        <>
            <div>
                <Space size={24} wrap>
                    <Button type="primary" onClick={generateMaps}>
                        {t('backup.refresh')}
                    </Button>
                    <div>
                        {levels.map(l => (
                            l.location === "forest" && (
                                <Space size={12} wrap>
                                    <Tag
                                        key={l.uuid}
                                        color={hasWalrusHutPlainsMap[l.uuid] ? "blue" : "red"}
                                    >
                                        {l.levelName} {hasWalrusHutPlainsMap[l.uuid] ? t('dstData.map.hasWalrusPlains') : t('dstData.map.noWalrusPlains')}
                                    </Tag>
                                    <Tag color={'blue'}>{t('dstData.map.killerBeeCount', {count: wasphive})}</Tag>
                                </Space>
                            )
                        ))}
                    </div>
                </Space>
                <br />
                <br />
                <Alert
                    type="info"
                    title={t('dstData.map.firstGenerateTip')}
                    closable
                />
            </div>
            <br />
            <Row gutter={[16, 16]}>
                {levels.map((l, idx) => (
                    <Col xs={24} sm={24} md={12} lg={12} xl={12}>
                    <div key={l.uuid} className={style.mapItem}>
                        <Image
                            width={isMobile ? 300 : 502}
                            height={isMobile ? 300 : 502}
                            src={imageUrls[idx]}
                        />
                        <br />
                        <Popconfirm
                            title={t('panel.regenerate')}
                            description={t('dstData.map.resetConfirmDesc')}
                            onConfirm={() => resetWorld(cluster || 'Master', l.uuid)} // ⚠️ 这里 cluster 先写死
                            okText={t('panel.y')}
                            cancelText={t('panel.n')}
                        >
                            <Button
                                size="small"
                                type="primary"
                                danger
                                className={style.regenerateButton}
                            >
                                {t('panel.regenerate')}
                            </Button>
                        </Popconfirm>
                    </div>
                    </Col>
                ))}
            </Row>
        </>
    );
};
