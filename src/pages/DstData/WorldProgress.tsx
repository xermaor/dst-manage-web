import {FC, useEffect, useState} from 'react';
import {Row, Col, Space, Timeline, Image} from 'antd';
import {useTranslation} from "react-i18next";
import {Level} from "../../types";
import {getSessionFile} from "../../api/validated/dstData.ts";
import {useParams} from "react-router-dom";
import styles from "./WorldProgress.module.css";

interface WorldProgressProps {
    levels: Level[];
}

const WorldProgress: FC<WorldProgressProps> = ({levels}) => {
    const {t} = useTranslation()

    const {cluster} = useParams()

    // 或当前世界杀人蜂数量
    // 1.通过发送命令 c_countprefabs("wasphive")
    // 2.读取最近的200行数据
    // 3.解析 [ There are 	44	wasphives in the world.	 ]
    const [wasphive] = useState<number>(0)

    const [moonrockseed, setMoonrockseed] = useState<boolean>(false)
    const [hermit_pearl, setHermit_pearl] = useState<boolean>(false)
    const [multiplayer_portal_moonrock, setMultiplayer_portal_moonrock] = useState<boolean>(false)
    const [lunarrift_portal, setLunarrift_portal] = useState<boolean>(false)

    useEffect(() => {
        getSessionFile(cluster || "Master", "Master")
            .then((content) => {
                setMoonrockseed(content.includes("moonrockseed"))
                setHermit_pearl(content.includes("hermit_pearl"))
                setMultiplayer_portal_moonrock(content.includes("multiplayer_portal_moonrock"))
                setLunarrift_portal(content.includes("hermitcrab_lure_marker"))
            })
            .catch((error: unknown) => {
                console.error('加载存档文件失败', error)
            })
    }, [levels, cluster]);

    return (
        <div className={styles.worldProgress}>
            <Row gutter={[16, 16]}>
                <Col span={12}>
                    <div>
                        <Space wrap size={16}>
                            <div>
                                <Image width={32} src={'./assets/dst/MacTusk.webp'}/>
                                <span>x{wasphive}</span>
                            </div>
                            <div>
                                <Image width={32} src={'./assets/dst/Killer_Bee_Hive.webp'}/>
                                <span>x{wasphive}</span>
                            </div>
                        </Space>
                    </div>
                </Col>
                <Col span={12}>
                    <Timeline
                        items={[
                            {
                                children: (
                                    <div>
                                        <div>{t('dstData.worldProgress.celestialOrb')}</div>
                                        <Image width={32} src={'./assets/dst/Celestial_Orb.webp'}/>
                                    </div>
                                ),
                                color: moonrockseed ? 'green' : 'gray',
                            },
                            {
                                children: (
                                    <div>
                                        <div>{t('dstData.worldProgress.celestialPortal')}</div>
                                        <Image
                                            width={32}
                                            src={'./assets/dst/Celestial_Portal_Build.webp'}
                                        />
                                    </div>
                                ),
                                color: multiplayer_portal_moonrock ? 'green' : 'gray',
                            },
                            {
                                children: (
                                    <div>
                                        <div>{t('dstData.worldProgress.hermitPearl')}</div>
                                        <Image width={32} src={'./assets/dst/Crabby_Hermit.webp'}/>
                                    </div>
                                ),
                                color: hermit_pearl ? 'green' : 'gray',
                            },
                            {
                                children: (
                                    <div>
                                        <div>{t('dstData.worldProgress.lunarRift')}</div>
                                        <Image
                                            width={32}
                                            src={'./assets/dst/Lunar_Rift_Phase_3.png'}
                                        />
                                    </div>
                                ),
                                color: lunarrift_portal ? 'green' : 'gray',
                            },
                        ]}
                    />
                </Col>
            </Row>
        </div>
    );
};

export default WorldProgress;
