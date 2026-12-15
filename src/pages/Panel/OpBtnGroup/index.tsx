import { Button, Col, message, Popconfirm, Row, Tooltip } from "antd";
import { useState } from "react";
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {repairModDownloadApi, updateGameApi} from "../../../api/gameApi.tsx";
import {deleteStepupWorkshopApi} from "../../../api/modApi.tsx";
import CreateBackUpBtn from "./CreateBackUpBtn.tsx";
import ArchiveList from "./ArchiveList";
import DstMapReviewer from "./DstMapReviewer.tsx";
import type {AxiosError} from "axios";
import type {ApiResponse} from "../../../type";

export default () => {

    const [updateGameStatus, setUpdateStatus] = useState(false)
    const [repairing, setRepairing] = useState(false)
    const {cluster} = useParams()
    const [, setOpen] = useState(false);
    const {t} = useTranslation()

    const repairModDownload = async () => {
        setRepairing(true)
        try {
            const response: ApiResponse<void> = await repairModDownloadApi(cluster)
            if (response.code === 200) {
                message.success(t('panel.repairModDownload.success'))
            } else {
                message.error(response.msg || t('panel.repairModDownload.error'))
            }
        } catch (error: unknown) {
            const errorMessage = (error as AxiosError<{msg?: string}>).response?.data?.msg
            message.error(errorMessage || t('panel.repairModDownload.error'))
        } finally {
            setRepairing(false)
        }
    }

    const updateGameOnclick = (isDelete: boolean = false) => {
        message.success(t('panel.updating.game'))
        setUpdateStatus(true)
        updateGameApi(cluster, isDelete)
            .then((response: ApiResponse<void>) => {
                if (response.code === 200) {
                    message.success(t('panel.update.success'))
                } else {
                    message.warning(`${response.msg}`)
                    message.warning(t('panel.update.error'))
                }

                setUpdateStatus(false)
            })
            .catch((error: unknown) => {
                console.log(error)
                setUpdateStatus(false)
            })
    }

    function _deleteStepupWorkshop() {
        deleteStepupWorkshopApi(undefined)
            .then((data: ApiResponse<void>) => {
                if (data.code === 200) {
                    message.success(t('panel.updateWorkshopMod.success'))
                } else {
                    message.warning(t('mod.update.error'))
                }
                setOpen(false)
            })
    }; void _deleteStepupWorkshop;

    const btnStyle = {height: 'auto', minHeight: 32, whiteSpace: 'normal', lineHeight: 1.4, padding: '4px 12px'}

    return <>
        <Row gutter={[16,16]}>
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
                <Popconfirm
                    title={t('panel.updateGame.confirm.title')}
                    description={t('panel.updateGame.confirm.desc')}
                    okText={t('panel.updateGame.deleteAndUpdate')}
                    cancelText={t('panel.updateGame.updateOnly')}
                    okButtonProps={{danger: true}}
                    onConfirm={() => updateGameOnclick(true)}
                    onCancel={() => updateGameOnclick(false)}
                >
                    <Button
                        block
                        type="primary"
                        loading={updateGameStatus}
                        disabled={repairing}
                        style={btnStyle}
                    >
                        {t('panel.updateGame')}
                    </Button>
                </Popconfirm>
            </Col>
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
                <Tooltip title={t('panel.repairModDownload.tip')}>
                    <Button block loading={repairing} disabled={updateGameStatus} style={btnStyle} onClick={repairModDownload}>
                        {t('panel.repairModDownload')}
                    </Button>
                </Tooltip>
            </Col>
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
                <CreateBackUpBtn block={true} style={btnStyle} />
            </Col>
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
                <ArchiveList block={true} style={btnStyle} />
            </Col>
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
                <DstMapReviewer block={true} style={btnStyle} />
            </Col>
        </Row>
    </>
}
