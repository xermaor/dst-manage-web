import {Button, Input, Space, type InputRef} from "antd";
import {DownloadOutlined} from "@ant-design/icons";
import { useEffect, useRef } from "react";
import {useTranslation} from "react-i18next";

import {MonacoEditor} from "../../NewEditor/index.tsx";
import {readPanelLogApi} from "../../../api/level.tsx";
import {useTheme} from "../../../hooks/useTheme";
import type * as monaco from "monaco-editor";
import type {ApiResponse} from "../../../type";

interface MonacoRefHandle {
    current: monaco.editor.IStandaloneCodeEditor | null;
}

export default ()=>{

    const editorRef = useRef<MonacoRefHandle | null>(null)
    const inputRef = useRef<InputRef>(null);
    const {theme} = useTheme();
    const { t } = useTranslation()

    useEffect(() => {
        readPanelLogApi(100)
            .then((resp: ApiResponse<string[]>) => {
                if (resp.code === 200) {
                    let logs = ""
                    const lines = resp.data ?? []
                    lines.reverse()
                    lines.forEach((line) => {
                        logs += `${line}\n`
                    })
                    editorRef.current?.current?.setValue(logs)
                    editorRef.current?.current?.revealLine(editorRef.current?.current?.getModel()?.getLineCount() ?? 0);
                } else {
                    editorRef.current?.current?.setValue("")
                }
            })
    }, [])

    function pullLog() {
        const lines = inputRef.current?.input?.value || ""
        // setSpinLoading(true)
        readPanelLogApi(lines)
            .then((resp: ApiResponse<string[]>) => {
                if (resp.code === 200) {
                    let logs = ""
                    const lines = resp.data ?? []
                    lines.reverse()
                    lines.forEach((line) => {
                        logs += `${line}\n`
                    })
                    editorRef.current?.current?.setValue(logs)
                    editorRef.current?.current?.revealLine(editorRef.current?.current?.getModel()?.getLineCount() ?? 0);
                }else {
                    editorRef.current?.current?.setValue("")
                }
                // setSpinLoading(false)
            })
    }

    return(
        <>
            <Space.Compact style={{width: '100%'}}>
                <Input defaultValue="100" ref={inputRef}/>
                <Button type="primary" onClick={() => pullLog()}>{t('panel.pull')}</Button>
            </Space.Compact>
            <br/><br/>
            <MonacoEditor
                ref={editorRef}
                style={{
                    "height": "530px",
                    "width": "100%"
                }}
                options={{
                    readOnly: true,
                    language: 'go',
                    theme: theme === 'dark'?'vs-dark':''
                }}
            />
            <Button onClick={()=>{
                window.location.href = `/api/game/dst-admin-go/log/download`
            }} icon={<DownloadOutlined />} type={'link'}>
                {t('panel.download.log')}
            </Button>
        </>
    )
}