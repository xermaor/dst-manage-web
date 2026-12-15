declare module 'luaparse' {
    export interface LuaNode {
        type: string;
        value: LuaNode;
        raw: string;
        name: string;
        body: LuaNode[];
        arguments: LuaNode[];
        fields: LuaNode[];
        key: LuaNode;
        expression?: LuaNode;
        [key: string]: unknown;
    }

    export function parse(input: string, options?: Record<string, unknown>): LuaNode;

    const luaparse: { parse: typeof parse };
    export default luaparse;
}

declare module 'lua-format' {
    export interface BeautifyOptions {
        RenameVariables?: boolean;
        RenameGlobals?: boolean;
        SolveMath?: boolean;
        [key: string]: unknown;
    }

    export function Beautify(code: string, options?: BeautifyOptions): string;
}

declare module 'numeral' {
    export interface NumeralInstance {
        format(pattern?: string): string;
        value(): number;
    }

    interface NumeralStatic {
        (value?: string | number | null): NumeralInstance;
    }

    const numeral: NumeralStatic;
    export default numeral;
}

declare module 'react-syntax-highlighter' {
    import type { ComponentType, ReactNode } from 'react';

    export interface SyntaxHighlighterProps {
        language?: string;
        style?: Record<string, unknown>;
        PreTag?: string | ComponentType<Record<string, unknown>>;
        children?: ReactNode;
        className?: string;
        [key: string]: unknown;
    }

    export const Prism: ComponentType<SyntaxHighlighterProps>;
    const SyntaxHighlighter: ComponentType<SyntaxHighlighterProps>;
    export default SyntaxHighlighter;
}

declare module 'react-syntax-highlighter/dist/esm/styles/prism' {
    export const tomorrow: Record<string, unknown>;
}

declare module 'react-window' {
    import type { ComponentType, CSSProperties, ReactNode } from 'react';

    export interface ListChildComponentProps {
        index: number;
        style: CSSProperties;
    }

    export interface FixedSizeListProps {
        height: number;
        width?: number;
        itemCount: number;
        itemSize: number;
        children: (props: ListChildComponentProps) => ReactNode;
        [key: string]: unknown;
    }

    export const FixedSizeList: ComponentType<FixedSizeListProps>;
}

