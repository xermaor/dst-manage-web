import {Button, message} from "antd";
import { useState } from "react";
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {createBackupApi} from "../../../api/backupApi.tsx";
import type {CSSProperties} from "react";
import type {ApiResponse} from "../../../type";

interface CreateBackUpBtnProps {
    block?: boolean;
    style?: CSSProperties;
}

export default ({block, style}: CreateBackUpBtnProps)=>{

    const {t} = useTranslation()
    const [createBackupStatus, setCreateBackupStatus] = useState(false)
    const {cluster} = useParams()
    const createBackupOnClick = () => {
        setCreateBackupStatus(true)
        createBackupApi(cluster)
            .then((response: ApiResponse<void>) => {
                if (response.code === 200) {
                    message.success(t('panel.backup.success'))
                } else {
                    message.warning(t('panel.backup.error'))
                }
                setCreateBackupStatus(false)
            })
            .catch((error: unknown) => {
                console.log(error)
                setCreateBackupStatus(false)
            })
    }

    return(
        <>
            <Button
                block={block}
                type={'primary'}
                    onClick={() => {
                        createBackupOnClick()
                    }}
                    loading={createBackupStatus}
                    style={style}
            >
                {t('panel.backup.create')}
            </Button>
        </>
    )
}