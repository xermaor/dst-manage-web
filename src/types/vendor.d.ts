declare module 'luaparse' {
    const luaparse: {
        parse(input: string, options?: Record<string, unknown>): any;
    };
    export default luaparse;
}

declare module 'lua-format' {
    export function Beautify(code: string, options?: Record<string, unknown>): string;
}

declare module 'numeral' {
    const numeral: any;
    export default numeral;
}

declare module 'react-syntax-highlighter' {
    export const Prism: any;
    export default any;
}

declare module 'react-syntax-highlighter/dist/esm/styles/prism' {
    export const tomorrow: Record<string, unknown>;
}

declare module 'react-window' {
    export const FixedSizeList: any;
}
