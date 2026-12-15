import '../../utils/monacoEnvironment'
import * as monaco from 'monaco-editor'
import {useEffect, useRef, useImperativeHandle, forwardRef} from 'react';
import styles from './index.module.css';

interface MonacoEditorProps {
    value?: string;
    language?: string;
    theme?: string;
    options?: monaco.editor.IStandaloneEditorConstructionOptions;
    onChange?: (value: string) => void;
}

export interface MonacoEditorRef {
    getValue: () => string;
    setValue: (value: string) => void;
}

const MonacoEditor2 = forwardRef<MonacoEditorRef, MonacoEditorProps>(({
                                                                          value = '',
                                                                          language = 'lua',
                                                                          theme = 'vs-dark',
                                                                          options = {},
                                                                          onChange
                                                                      }, ref) => {
    const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (containerRef.current) {
            editorRef.current = monaco.editor.create(containerRef.current, {
                value,
                language,
                theme,
                automaticLayout: true,
                ...options,
            });

            editorRef.current.onDidChangeModelContent(() => {
                onChange?.(editorRef.current!.getValue());
            });
        }

        return () => editorRef.current?.dispose();
    }, []);

    useImperativeHandle(ref, () => ({
        getValue: () => editorRef.current?.getValue() || '',
        setValue: (value: string) => {
            if (editorRef.current) {
                editorRef.current.setValue(value);
            }
        },
    }), []);

    return <div ref={containerRef} className={styles.container}/>;
});

export default MonacoEditor2;