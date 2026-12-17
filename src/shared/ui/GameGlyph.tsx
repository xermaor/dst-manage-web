import type { CSSProperties, ReactNode } from 'react';

export type GameGlyphName =
    | 'sun'
    | 'dusk'
    | 'moon'
    | 'world'
    | 'forest'
    | 'cave'
    | 'survivors'
    | 'heart'
    | 'hunger'
    | 'sanity'
    | 'temperature'
    | 'alert'
    | 'season-spring'
    | 'season-summer'
    | 'season-autumn'
    | 'season-winter'
    | 'moon-new'
    | 'moon-quarter'
    | 'moon-half'
    | 'moon-threequarter'
    | 'moon-full'
    | 'weather-clear'
    | 'weather-rain'
    | 'weather-snow'
    | 'weather-storm'
    | 'weather-moonstorm';

export interface GameGlyphProps {
    name: GameGlyphName;
    size?: number;
    className?: string;
    title?: string;
    style?: CSSProperties;
}

function draw(name: GameGlyphName): ReactNode {
    switch (name) {
        case 'sun':
            return (<>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
            </>);
        case 'dusk':
            return (<>
                <path d="M4 17h16M7 17a5 5 0 0 1 10 0" />
                <path d="M12 4v3M5.6 7.6l2.1 2.1M18.4 7.6l-2.1 2.1" />
                <path d="M2 21h20" />
            </>);
        case 'moon':
            return <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />;
        case 'world':
            return (<>
                <circle cx="12" cy="12" r="9" />
                <path d="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z" />
                <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
            </>);
        case 'forest':
            return (<>
                <path d="M7 20v-4M7 16l-3-4h2l-2-4h2L7 3l1 5h2l-2 4h2l-3 4Z" />
                <path d="M17 20v-4M17 16l-3-4h2l-2-4h2l1-5 1 5h2l-2 4h2l-3 4Z" />
            </>);
        case 'cave':
            return (<>
                <path d="M3 20V11a9 9 0 0 1 18 0v9" />
                <path d="M8 20v-5l2-4M16 20v-5l-2-4M12 20v-7" />
            </>);
        case 'survivors':
            return (<>
                <circle cx="9" cy="8" r="3" />
                <path d="M3 20a6 6 0 0 1 12 0" />
                <circle cx="17" cy="9" r="2.5" />
                <path d="M15 14.5a5 5 0 0 1 6 5" />
            </>);
        case 'heart':
            return <path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.6 12 20 12 20Z" />;
        case 'hunger':
            return (<>
                <path d="M14.5 4.5a4 4 0 0 1 5 5c-1 1-2.4 1-3.4.7l-6.9 6.9a3 3 0 1 1-4.3-4.3l6.9-6.9c-.3-1-.3-2.4.7-3.4Z" />
                <circle cx="6.2" cy="17.8" r="0.8" fill="currentColor" stroke="none" />
            </>);
        case 'sanity':
            return (<>
                <path d="M9 5a3 3 0 0 0-3 3 3 3 0 0 0-1 5.5A3.5 3.5 0 0 0 8.5 19H10V5H9ZM15 5a3 3 0 0 1 3 3 3 3 0 0 1 1 5.5A3.5 3.5 0 0 1 15.5 19H14V5h1Z" />
                <path d="M12 5v14" />
            </>);
        case 'temperature':
            return (<>
                <path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" />
                <path d="M12 9v7" />
                <circle cx="12" cy="17.5" r="1" fill="currentColor" stroke="none" />
            </>);
        case 'alert':
            return (<>
                <path d="M12 3.5 21 19H3L12 3.5Z" />
                <path d="M12 9v5M12 16.5v.5" />
            </>);
        case 'season-spring':
            return (<>
                <circle cx="12" cy="12" r="2" />
                <path d="M12 10c-1.5-3 0-5 0-5s1.5 2 0 5M12 14c1.5 3 0 5 0 5s-1.5-2 0-5M10 12c-3-1.5-5 0-5 0s2 1.5 5 0M14 12c3 1.5 5 0 5 0s-2-1.5-5 0" />
            </>);
        case 'season-summer':
            return (<>
                <circle cx="12" cy="12" r="3.5" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
            </>);
        case 'season-autumn':
            return (<>
                <path d="M5 19c2-8 7-13 14-14-1 7-6 12-14 14Z" />
                <path d="M5 19l6-6" />
            </>);
        case 'season-winter':
            return (<>
                <path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17" />
                <path d="M9 4l3 2 3-2M9 20l3-2 3 2" />
            </>);
        case 'moon-new':
        case 'moon-quarter':
        case 'moon-half':
        case 'moon-threequarter':
        case 'moon-full':
            return (<>
                <circle cx="12" cy="12" r="8" />
                {name === 'moon-quarter' ? <path d="M12 4a8 8 0 0 1 0 16c3.2-4 3.2-12 0-16Z" fill="currentColor" stroke="none" /> : null}
                {name === 'moon-half' ? <path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none" /> : null}
                {name === 'moon-threequarter' ? <path d="M12 4a8 8 0 0 1 0 16c-3.2-4-3.2-12 0-16Z" fill="currentColor" stroke="none" /> : null}
                {name === 'moon-full' ? <circle cx="12" cy="12" r="8" fill="currentColor" stroke="none" /> : null}
                {name === 'moon-new' ? <path d="M9 8.5c1.2-.6 2.8-.6 4 0M8.5 13c1.4-.5 3.2-.5 4.6 0" opacity=".45" /> : null}
            </>);
        case 'weather-clear':
            return (<>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
            </>);
        case 'weather-rain':
            return (<>
                <path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 2A3.5 3.5 0 0 1 17.5 16H7Z" />
                <path d="M8.5 18.5l-1 2.5M13 18.5l-1 2.5M17.5 18.5l-1 2.5" />
            </>);
        case 'weather-snow':
            return (<>
                <path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 2A3.5 3.5 0 0 1 17.5 16H7Z" />
                <path d="M9 18v3M7.5 19.5h3M15 18v3M13.5 19.5h3" />
            </>);
        case 'weather-storm':
            return (<>
                <path d="M7 14a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 2A3.5 3.5 0 0 1 17.5 15H7Z" />
                <path d="M12.5 14.5l-2 4.5h3l-1.5 4" />
            </>);
        case 'weather-moonstorm':
            return (<>
                <path d="M18 14.5A7.5 7.5 0 1 1 9.5 6a5.8 5.8 0 0 0 8.5 8.5Z" />
                <path d="M16 4.5c1.8.8 2.8 2.2 3 4M18 10c1.8.4 3-.4 3.5-1.5" opacity=".7" />
            </>);
        default:
            return <circle cx="12" cy="12" r="8" />;
    }
}

export default function GameGlyph({ name, size = 18, className, title, style }: GameGlyphProps) {
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={style}
            role={title ? 'img' : undefined}
            aria-hidden={title ? undefined : true}
            focusable="false"
        >
            {title ? <title>{title}</title> : null}
            {draw(name)}
        </svg>
    );
}
