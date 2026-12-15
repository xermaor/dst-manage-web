import { useEffect, useState } from "react";
import {useTranslation} from "react-i18next";

import {Button, Input, Select, Space, message, Spin, Divider, Tag} from 'antd';
import {sendCommandApi} from "../../../api/level.tsx";
import {useLevelsStore} from "../../../store/useLevelsStore.tsx";
import {Card} from "antd";
import OtherIOrder from "../../TooManyItemsPlus/OtherIOrder.tsx";


const {TextArea} = Input;

export default () => {
    const {t} = useTranslation()
    const levels = useLevelsStore((state: any) => state.levels)

    useEffect(() => {
        const historyJson = localStorage.getItem('history');
        let history = JSON.parse(historyJson ?? 'null');
        if (history === null) {
            history = []
        }
        setHistoryCommand(history)
    }, [])

    function addHistory(command: any) {
        const h = [...historyCommand]
        h.push(command)
        setHistoryCommand(h)
        localStorage.setItem("history", JSON.stringify(h))
    }

    function removeHistory(command: any) {
        const h = [...historyCommand]
        const j = h.filter((o: any) => command !== o)
        setHistoryCommand(j)
        localStorage.setItem("history", JSON.stringify(j))
    }

    const [historyCommand, setHistoryCommand] = useState<any[]>([])

    const [command, setCommand] = useState('');
    const [command2, setCommand2] = useState('');
    const [spin, setSpin] = useState(false)

    const onchange = (e: any) => {
        setCommand(e.target.value);
    };
    const onchange2 = (e: any) => {
        setCommand2(e.target.value);
    };

    const notHasLevels = levels?.length === 0
    const [levelName, setLevelName] = useState(notHasLevels ? "" : levels[0]?.key)

    function sendInstructOrder() {
        if (command === "") {
            message.warning(t('panel.command.required'))
            return
        }
        console.log(levelName, command)
        setSpin(true)
        addHistory(command)
        sendCommandApi("", levelName, command)
            .then((resp: any) => {
                if (resp.code === 200) {
                    message.success(t('panel.command.send.success'))
                } else {
                    message.error(t('panel.command.send.error'))
                }
                setSpin(false)
            })
    }

    function SentBroad() {
        if (command2 === "") {
            message.warning(t('panel.command.required'))
            return
        }
        console.log(levelName, command2)
        setSpin(true)
        const cmd = `c_announce"${command2}"`
        addHistory(command2)
        sendCommandApi("", levelName, cmd)
            .then((resp: any) => {
                if (resp.code === 200) {
                    message.success(t('panel.command.send.success'))
                } else {
                    message.error(t('panel.command.send.error'))
                }
                setSpin(false)
            })
    }

    const handleChange = (value: any) => {
        setLevelName(value)
    }

    return (
        <Card>

            <OtherIOrder />
            <Divider/>
            <Spin spinning={spin} tip={t('panel.command.sending')}>
                <Space size={8}>
                    <Select
                        defaultValue={notHasLevels ? "" : levels[0].levelName}
                        style={{
                            width: 120,
                        }}
                        onChange={handleChange}
                        options={levels.map((level: any) => {
                            return {
                                value: level.key,
                                label: level.levelName,
                            }
                        })}
                    />
                </Space>
                <br/><br/>
                <TextArea onChange={onchange} rows={3}/>
                <br/><br/>
                <Button type="primary" onClick={() => sendInstructOrder()}>
                    {t('panel.remote.send.command')}
                </Button>

                <Divider/>


                <Space size={8}>
                    <Select
                        defaultValue={notHasLevels ? "" : levels[0].levelName}
                        style={{
                            width: 120,
                        }}
                        onChange={handleChange}
                        options={levels.map((level: any) => {
                            return {
                                value: level.key,
                                label: level.levelName,
                            }
                        })}
                    />
                </Space>
                <br/><br/>
                <TextArea onChange={onchange2} rows={3}/>
                <br/><br/>
                <Button type="primary" onClick={() => SentBroad()}>
                    {t('panel.remote.send.message')}
                </Button>
            </Spin>
            <br/>
            <div>
                {t('panel.remote.send.history')}:
                {historyCommand.map((c: any) => (
                    <Tag key={c} closeIcon onClose={() => removeHistory(c)}>{c}</Tag>
                ))}
            </div>

        </Card>
    );
}