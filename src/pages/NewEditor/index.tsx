import react, {useEffect, useImperativeHandle, type CSSProperties} from 'react'
import '../../utils/monacoEnvironment'
import * as monaco from 'monaco-editor'

export interface MonacoEditorProps {
    style?: CSSProperties;
    options?: monaco.editor.IStandaloneEditorConstructionOptions;
    className?: string;
}

export interface MonacoEditorHandle {
    current: monaco.editor.IStandaloneCodeEditor | null;
}

export const MonacoEditor = react.forwardRef<MonacoEditorHandle, MonacoEditorProps>((props, ref) => {
    const editorRef = react.useRef<HTMLDivElement | null>(null)
    const monacoRef = react.useRef<monaco.editor.IStandaloneCodeEditor | null>(null)

    useImperativeHandle(ref, () => (
        monacoRef
    ))

    useEffect(() => {
        if (editorRef.current) {
            // 向window环境注入monaco编辑器需要的work方法
            // window.MonacoEnvironment = {
            //     getWorkerUrl: function () {
            //         return "data:text/javascript;charset=utf-8,".concat(encodeURIComponent("\n                      self.MonacoEnvironment = {\n                        baseUrl: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.33.0/min//'\n                      };\n                      importScripts('https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.33.0/min/vs/base/worker/workerMain.ts');"));
            //     }
            // };
            if (monacoRef.current) {
                return
            }
            monacoRef.current = monaco.editor.create(editorRef.current, {
                language: 'lua',
                folding: true,
                theme: 'vs',
                automaticLayout: true,
                scrollbar: {
                    verticalScrollbarSize: 8,
                    horizontalScrollbarSize: 8
                },
                minimap: {
                    enabled: true
                },
                formatOnPaste: true,
                renderValidationDecorations: 'on',
                readOnly: false,
                ...props.options
            });
        }
    }, [editorRef])
    return <>
        <div ref={editorRef} style={props.style}/>
        <span style={{
            marginLeft: '12px',
            color: 'red'
        }}/>
    </>;
})
