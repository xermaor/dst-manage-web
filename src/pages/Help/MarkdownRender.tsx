import { useEffect, useState, type ComponentPropsWithoutRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw'
import {Prism as SyntaxHighlighter} from 'react-syntax-highlighter' // 代码高亮
// 高亮的主题，还有很多别的主题，可以自行选择
import {tomorrow} from 'react-syntax-highlighter/dist/esm/styles/prism'
// import 'github-markdown-css';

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
        // url是markdown文件的路径，我在项目中是放到了media文件夹下，示例：url为'/media/xx.md'
        fetch(url)
            .then((res: Response) => res.text())
            .then((text: string) => setMdContent(decode ? base64ToUtf8(text) : text));
    }, [])


    return (
        <div className={t.theme === 'dark'?'markdown-body markdown-body-dark':'markdown-body'}>
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[rehypeRaw]}
            components={{
                code({node, inline, className, children, ...props}: MarkdownCodeProps) {
                    void node
                    const {style, ...rest} = props
                    const match = /language-(\w+)/.exec(className || '')
                    return !inline && match ? (
                        <SyntaxHighlighter
                            children={String(children).replace(/\n$/, '')}
                            style={tomorrow}
                            // style={dark}
                            language={match[1]}
                            PreTag="div"
                            {...rest}
                        />
                    ) : (
                        <code className={className} style={style} {...rest}>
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