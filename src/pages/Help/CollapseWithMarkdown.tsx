import type { ComponentPropsWithoutRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Collapse } from 'antd';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import codeStyles from './markdownCode.module.css';

interface MarkdownCodeProps extends ComponentPropsWithoutRef<'code'> {
    node?: unknown;
    inline?: boolean;
}

interface CollapseWithMarkdownProps {
    markdownContent: string;
}

const CollapseWithMarkdown = ({ markdownContent }: CollapseWithMarkdownProps) => {
    const questionsAndAnswers = markdownContent
        .split('### ')
        .filter((item: string) => item !== '')
        .map((item: string) => {
            const [question, ...answerLines] = item.split('\n').filter((line: string) => line !== '');
            const answer = answerLines.join('\n');
            return { question, answer };
        });

    const renderMarkdown = (answer: string) => (
        <ReactMarkdown
            components={{
                code({ node, inline, className, children, ...props }: MarkdownCodeProps) {
                    void node;
                    const { style, ...rest } = props;
                    void style;
                    const match = /language-(\w+)/.exec(className || '');
                    return !inline && match ? (
                        <SyntaxHighlighter
                            language={match[1]}
                            PreTag="div"
                            className={codeStyles.highlight}
                            codeTagProps={{ className: className }}
                            useInlineStyles={false}
                            {...rest}
                        >
                            {String(children).replace(/\n$/, '')}
                        </SyntaxHighlighter>
                    ) : (
                        <code className={className} {...rest}>
                            {children}
                        </code>
                    );
                },
            }}
        >
            {answer}
        </ReactMarkdown>
    );

    return (
        <Collapse
            accordion
            items={questionsAndAnswers.map(({question, answer}, index) => ({
                key: String(index),
                label: <div>{question}</div>,
                children: renderMarkdown(answer),
            }))}
        />
    );
};

export default CollapseWithMarkdown;
