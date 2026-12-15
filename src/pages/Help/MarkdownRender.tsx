import { useEffect, useState, type ComponentPropsWithoutRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw'
import {Prism as SyntaxHighlighter} from 'react-syntax-highlighter'
import codeStyles from './markdownCode.module.css';

import {useTheme} from "../../hooks/useTheme";

interface MarkdownCodeProps extends ComponentPropsWithoutRef<'code'> {
    node?: unknown;
    inline?: boolean;
}

interface MarkdownRenderProps {
    url: string;
    decode?: boolean;
}

function base64ToUtf8(base64: string) {
    return new TextDecoder().decode(Uint8Array.from(atob(base64), (c: string) => c.charCodeAt(0)));
}

export default ({url, decode}: MarkdownRenderProps) => {

    const t = useTheme()
    const [mdContent, setMdContent] = useState('')

    useEffect(() => {
        // url is a path to a markdown file under the media/public directory.
        fetch(url)
            .then((res: Response) => res.text())
            .then((text: string) => setMdContent(decode ? base64ToUtf8(text) : text));
    }, [decode, url])


    return (
        <div className={t.theme === 'dark'?'markdown-body markdown-body-dark':'markdown-body'}>
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
            components={{
                code({node, inline, className, children, ...props}: MarkdownCodeProps) {
                    void node
                    const {style, ...rest} = props
                    void style
                    const match = /language-(\w+)/.exec(className || '')
                    return !inline && match ? (
                        <SyntaxHighlighter
                            className={codeStyles.highlight}
                            codeTagProps={{ className }}
                            useInlineStyles={false}
                            language={match[1]}
                            PreTag="div"
                            {...rest}
                        >
                            {String(children).replace(/\n$/, '')}
                        </SyntaxHighlighter>
                    ) : (
                        <code className={className} {...rest}>
                            {children}
                        </code>
                    )
                }
            }}
        >
            {mdContent}
        </ReactMarkdown>
        </div>
    )
}
