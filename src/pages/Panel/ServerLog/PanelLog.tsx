import {Button, Input, Space, type InputRef} from "antd";
import {DownloadOutlined} from "@ant-design/icons";
import { useEffect, useRef } from "react";
import {useTranslation} from "react-i18next";

import {MonacoEditor} from "../../NewEditor/index.tsx";
import {getPanelLog} from "../../../api/validated/game";
import {useTheme} from "../../../hooks/useTheme";
import type * as monaco from "monaco-editor";

interface MonacoRefHandle {
    current: monaco.editor.IStandaloneCodeEditor | null;
}

export default ()=>{

    const editorRef = useRef<MonacoRefHandle | null>(null)
    const inputRef = useRef<InputRef>(null);
    const {theme} = useTheme();
    const { t } = useTranslation()

    const renderLogs = (lines: string[]) => {
        const content = [...lines].reverse().map((line) => `${line}\n`).join("")
        editorRef.current?.current?.setValue(content)
        editorRef.current?.current?.revealLine(editorRef.current?.current?.getModel()?.getLineCount() ?? 0)
    }

    useEffect(() => {
        getPanelLog(100)
            .then(renderLogs)
            .catch(() => {
                editorRef.current?.current?.setValue("")
            })
    }, [])

    function pullLog() {
        const lines = inputRef.current?.input?.value || "100"
        void getPanelLog(lines)
            .then(renderLogs)
            .catch(() => {
                editorRef.current?.current?.setValue("")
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