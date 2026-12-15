import {sendLevelCommand} from "../../api/validated/game";
import {getErrorText} from "../../lib/http";
import { Button, Divider, Image, Input, InputNumber, Select, Space, Typography } from "antd";
import { message } from '../../lib/feedback';
import {useState} from "react";
import {useTranslation} from "react-i18next";
import {usePlayerListStore} from "../../store/usePlayerListStore.tsx";
import {dstRoles} from "../../types/dst.ts";
import {useLevelsStore} from "../../store/useLevelsStore.tsx";
import styles from "./OtherIOrder.module.css";

export default function OtherIOrder(){
    const {t} = useTranslation()

    function send(command: string) {
        void sendLevelCommand("Master", command)
            .then(() => {
                message.success(t('tooManyItems.sendSuccess'))
            })
            .catch((error: unknown) => {
                message.warning(getErrorText(error, t('tooManyItems.sendFailed')))
            })
    }

    const [kuId, setKuId] = useState<string>();
    const [amount, setAmount] = useState<number>(1);
    const [prefab, setPrefab] = useState<string>();
    const playerList = usePlayerListStore((state) => state.playerList);

    const levels = useLevelsStore((state) => state.levels)
    const notHasLevels = levels === undefined || levels === null || levels.length === 0
    const [levelName, setLevelName] = useState(notHasLevels?"":levels[0].key)

    function give(prefab: string, amount: number, kuId: string) {
        const command = `ThePlayer = UserToPlayer("${kuId}")   c_give("${prefab}", ${amount}) ThePlayer = nil`
        void sendLevelCommand(levelName ?? "", command)
            .then(() => {
                message.success(t('tooManyItems.sendSuccess'))
            })
            .catch((error: unknown) => {
                message.warning(getErrorText(error, t('tooManyItems.sendFailed')))
            })
    }

    return(
        <div>
            <Typography.Title level={5}>
                {t('tooManyItems.timeButtons')}
            </Typography.Title>
            <Space wrap size={16}>
                <Button type={'primary'} onClick={() => send('TheWorld:PushEvent("ms_nextcycle")')}>{t('tooManyItems.skipDay')}</Button>
                <Button type={'primary'} onClick={() => send('TheWorld:PushEvent("ms_nextphase")')}>{t('tooManyItems.skipPhase')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_setseason", "summer")')}>{t('tooManyItems.enterSummer')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_setseason", "winter")')}>{t('tooManyItems.enterWinter')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_setseason", "spring")')}>{t('tooManyItems.enterSpring')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_setseason", "autumn")')}>{t('tooManyItems.enterAutumn')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_forceprecipitation")')}>{t('tooManyItems.startRain')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_forceprecipitation", false)')}>{t('tooManyItems.stopRain')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_startthemoonstorms")')}>{t('tooManyItems.enableMoonStorm')}</Button>
                <Button type={'primary'}
                        onClick={() => send('TheWorld:PushEvent("ms_stopthemoonstorms")')}>{t('tooManyItems.disableMoonStorm')}</Button>
            </Space>
            <Divider />
            <Typography.Title level={5}>
                {t('tooManyItems.customItemGive')}
            </Typography.Title>
            <Space size={16} wrap>
                <Select
                    className={styles.compactField}
                    onChange={value => {
                        setLevelName(value)
                    }}
                    defaultValue={notHasLevels?"":levels[0].levelName}
                    options={levels.map(level=>({
                        value: level.key,
                        label: level.levelName,
                    }))}
                />
                <Select
                    defaultValue={kuId}
                    className={styles.compactField}
                    options={playerList.map(player => ({
                        value: player.kuId,
                        label: player.name
                    }))}
                    onChange={value => setKuId(value)}
                />
                <InputNumber
                    className={styles.compactField}
                    min={1}
                    max={10}
                    defaultValue={1}
                    onChange={value => setAmount(value || 1)}
                    suffix={t('tooManyItems.quantity')}
                />
                {kuId && (
                    <>
                        day: {playerList.find(player => player.kuId === kuId)?.day || 0}
                        <Image
                            preview={false}
                            width={48}
                            src={dstRoles[`${playerList.find(player => player?.kuId === kuId)?.role}`] || dstRoles.mod}
                        />
                    </>
                )}
                <Input placeholder={t('tooManyItems.itemCodePlaceholder')} onChange={value => setPrefab(value.target.value)} />
                <Button type={'primary'} onClick={()=>{
                    give(prefab||'', amount, kuId||'')
                }} >{t('tooManyItems.send')}</Button>
            </Space>
        </div>
    )
}