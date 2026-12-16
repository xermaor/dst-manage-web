import { tr, trTpl } from "../i18n/tr.ts";
import { useEffect, useRef, useState } from 'react';
import type * as Monaco from 'monaco-editor';
import styles from './CodeEditor.module.css';
export interface CodeEditorProps {
    value: string;
    language: string;
    readOnly?: boolean;
    onChange?: (value: string) => void;
    height?: number | string;
    ariaLabel?: string;
    className?: string;
}
type EditorMode = 'loading' | 'ready' | 'fallback';
function themeForDocument(): string {
    if (typeof document === 'undefined')
        return 'vs';
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'vs-dark' : 'vs';
}
/**
 * Lazily loads Monaco on mount. While the chunk loads (or when workers are
 * unavailable) it renders a controlled monospace textarea so editing still works.
 */
export default function CodeEditor({ value, language, readOnly = false, onChange, height = 360, ariaLabel, className, }: CodeEditorProps) {
    const [mode, setMode] = useState<EditorMode>('loading');
    const containerRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<typeof Monaco | null>(null);
    const lastValueRef = useRef(value);
    const onChangeRef = useRef(onChange);
    const languageRef = useRef(language);
    const readOnlyRef = useRef(readOnly);
    const ariaLabelRef = useRef(ariaLabel);
    useEffect(() => {
        onChangeRef.current = onChange;
    }, [onChange]);
    useEffect(() => {
        languageRef.current = language;
    }, [language]);
    useEffect(() => {
        readOnlyRef.current = readOnly;
    }, [readOnly]);
    useEffect(() => {
        ariaLabelRef.current = ariaLabel;
    }, [ariaLabel]);
    const resolvedHeight = typeof height === 'number' ? `${height}px` : height;
    const label = ariaLabel ?? trTpl("{0} \u4EE3\u7801\u7F16\u8F91\u5668", language);
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                await import('../../utils/monacoEnvironment');
                if (typeof Worker === 'undefined' || !window.MonacoEnvironment) {
                    if (!cancelled)
                        setMode('fallback');
                    return;
                }
                const monaco = await import('monaco-editor');
                if (cancelled)
                    return;
                monacoRef.current = monaco;
                setMode('ready');
            }
            catch (error) {
                console.warn(tr("Monaco \u7F16\u8F91\u5668\u52A0\u8F7D\u5931\u8D25\uFF0C\u5DF2\u56DE\u9000\u4E3A\u7EAF\u6587\u672C\u7F16\u8F91\u3002"), error);
                if (!cancelled)
                    setMode('fallback');
            }
        };
        void load();
        return () => {
            cancelled = true;
        };
    }, []);
    useEffect(() => {
        if (mode !== 'ready')
            return;
        const monaco = monacoRef.current;
        const container = containerRef.current;
        if (!monaco || !container)
            return;
        const editor = monaco.editor.create(container, {
            value: lastValueRef.current,
            language: languageRef.current,
            readOnly: readOnlyRef.current,
            theme: themeForDocument(),
            automaticLayout: true,
            fontSize: 13,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            tabSize: 2,
            insertSpaces: true,
            wordWrap: 'on',
            fixedOverflowWidgets: true,
            ariaLabel: ariaLabelRef.current ?? trTpl("{0} \u4EE3\u7801\u7F16\u8F91\u5668", languageRef.current),
        });
        editorRef.current = editor;
        const subscription = editor.onDidChangeModelContent(() => {
            const next = editor.getValue();
            if (next === lastValueRef.current)
                return;
            lastValueRef.current = next;
            onChangeRef.current?.(next);
        });
        let observer: MutationObserver | null = null;
        if (typeof MutationObserver !== 'undefined') {
            observer = new MutationObserver(() => {
                monaco.editor.setTheme(themeForDocument());
            });
            observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['data-theme'],
            });
        }
        return () => {
            observer?.disconnect();
            subscription.dispose();
            const model = editor.getModel();
            editor.dispose();
            model?.dispose();
            if (editorRef.current === editor)
                editorRef.current = null;
        };
    }, [mode]);
    useEffect(() => {
        if (value === lastValueRef.current)
            return;
        lastValueRef.current = value;
        editorRef.current?.setValue(value);
    }, [value, mode]);
    useEffect(() => {
        const editor = editorRef.current;
        if (!editor)
            return;
        editor.updateOptions({ readOnly });
    }, [readOnly, mode]);
    useEffect(() => {
        const editor = editorRef.current;
        const monaco = monacoRef.current;
        if (!editor || !monaco)
            return;
        const model = editor.getModel();
        if (model)
            monaco.editor.setModelLanguage(model, language);
    }, [language, mode]);
    useEffect(() => {
        const editor = editorRef.current;
        if (!editor)
            return;
        editor.updateOptions({ ariaLabel: ariaLabel ?? trTpl("{0} \u4EE3\u7801\u7F16\u8F91\u5668", language) });
    }, [ariaLabel, language, mode]);
    if (mode !== 'ready') {
        return (<textarea className={`${styles.fallback} ${className ?? ''}`} style={{ height: resolvedHeight }} value={value} readOnly={readOnly} onChange={(event) => onChange?.(event.target.value)} aria-label={label} aria-busy={mode === 'loading'} spellCheck={false} wrap="off"/>);
    }
    return (<div ref={containerRef} className={`${styles.editor} ${className ?? ''}`} style={{ height: resolvedHeight }} role="group" aria-label={label}/>);
}
