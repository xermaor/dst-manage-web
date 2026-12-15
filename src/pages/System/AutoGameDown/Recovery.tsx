import { Button, Form, Input, InputNumber, Modal, Spin, Switch } from "antd";
import { message } from '../../../lib/feedback';
import { useEffect, useState } from "react";
import {useTranslation} from "react-i18next";

import {saveAutoCheck2} from "../../../api/validated/system";
import {getErrorText} from "../../../lib/http";
import DstEmoji from "../../DstServerList/DstEmoji/index.tsx";
import style from "../../DstServerList/index.module.css";
import styles from './Recovery.module.css';


const {TextArea} = Input;

export interface AutoCheckItem {
    levelName?: string;
    uuid?: string;
    enable?: boolean;
    interval?: number;
    announcement?: string;
    sleep?: number;
    times?: number;
}

interface RecoveryProps {
    isGameUpdate?: boolean;
    isMod?: boolean;
    autoCheck: AutoCheckItem;
    checkType: string;
}

export default ({isGameUpdate, isMod, autoCheck, checkType}: RecoveryProps) => {
    const {t} = useTranslation()
    const [form] = Form.useForm()
    const [spin, setSpin] = useState(false)
    const [open,setOpen] = useState(false)

    useEffect(() => {
        form.setFieldsValue(autoCheck)
    }, [autoCheck])

    function saveAutoCheck() {
        setSpin(true)
        const data = {
            ...form.getFieldsValue(),
            uuid: autoCheck.uuid,
            levelName: autoCheck.levelName,
            checkType,
        }
        void saveAutoCheck2(data)
            .then((saved) => {
                message.success(t('backup.save.ok'))
                form.setFieldsValue(saved)
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error, t('backup.save.error')))
            })
            .finally(() => setSpin(false))
    }

    return (<>

        <Spin spinning={spin}>
            <Modal  title={t('setting.autoGameDown.emoji.title')} open={open}  onCancel={()=>setOpen(false)} footer={null} >
                <DstEmoji />
            </Modal>

            <Form
                form={form}
                labelCol={{
                    span: 2,
                }}
                // wrapperCol={{
                //     span: 16,
                // }}
                initialValues={{
                    interval: 20,
                    announcement: ""
                }}
            >
                {!isGameUpdate && <>
                    <Form.Item
                        label={t('setting.autoGameDown.levelName')}
                    >
                        {autoCheck.levelName}
                    </Form.Item>
                    <Form.Item
                        tooltip={t('setting.autoGameDown.uuid.tooltip')}
                        label={t('setting.autoGameDown.uuid')}
                    >
                        {autoCheck.uuid}
                    </Form.Item>
                </>}

                <Form.Item
                    label={t('setting.autoGameDown.enable')}
                    name='enable'
                    valuePropName="checked"
                >
                    <Switch checkedChildren={t('switch.open')}
                            unCheckedChildren={t('switch.close')}/>
                </Form.Item>
                {isMod && <>
                    <Form.Item
                        label={t('setting.timedTask.column.announcement')}
                        name='announcement'
                    >
                        <TextArea className={style.icon} rows={4} placeholder={t('setting.announcement.placeholder')}/>
                    </Form.Item>
                    <Form.Item label="-">
                        <Button type={'link'} onClick={()=>setOpen(true)} >{t('setting.autoGameDown.viewEmoji')}</Button>
                    </Form.Item>
                    <Form.Item
                        label={t('setting.delay.label')}
                        name='sleep'
                    >
                        <InputNumber
                            suffix={t('setting.delay.unit')}
                            className={styles.numberInput}
                            min={1}
                            placeholder={t('setting.delay.placeholder')}/>
                    </Form.Item>
                    <Form.Item
                        label={t('setting.announcementCount.label')}
                        name='times'
                    >
                        <InputNumber
                            suffix={t('setting.announcementCount.unit')}
                            className={styles.numberInput}
                            min={1}
                            placeholder={t('setting.announcementCount.label')}/>
                    </Form.Item>
                </>}
                <Form.Item
                    label={t('setting.detectionInterval.label')}
                    name='interval'
                >
                    <InputNumber
                        suffix={t('backup.snapshotBackup.interval.minute')}
                        className={styles.numberInput}
                        min={1}
                        placeholder={t('setting.detectionInterval.placeholder')}/>
                </Form.Item>
                <Form.Item
                    label={t('panel.action')}
                >
                    <Button type={'primary'}
                            onClick={() => saveAutoCheck()}
                    >{t('backup.save')}</Button>
                </Form.Item>
            </Form>
        </Spin>

    </>)
}