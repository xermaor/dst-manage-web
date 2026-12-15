export type ModConfigValue =
    | string
    | number
    | boolean
    | null
    | undefined
    | ModConfigValue[]
    | { [key: string]: ModConfigValue };

export type ModConfigValues = Record<string, ModConfigValue>;

export interface ModConfigOptionItem {
    data: ModConfigValue;
    description?: string;
    [key: string]: unknown;
}

export interface ModConfigOption {
    name?: string | null;
    label?: string;
    hover?: string;
    default?: ModConfigValue;
    options?: ModConfigOptionItem[];
    [key: string]: unknown;
}

export interface ModConfig {
    author?: string;
    version?: string;
    description?: string;
    dont_starve_compatible?: boolean;
    configuration_options?: ModConfigOption[];
    [key: string]: unknown;
}

export interface ModInfo {
    modid: string;
    name: string;
    img?: string;
    update?: boolean;
    installed?: boolean;
    enable?: boolean;
    last_time?: number;
    mod_config?: ModConfig;
    [key: string]: unknown;
}

export interface ModLevel {
    uuid: string;
    levelName?: string;
    modoverrides: string;
    [key: string]: unknown;
}

export interface ApiResult<T> {
    code: number;
    msg?: string;
    data: T;
}

export interface WorkshopModInfo {
    id: string;
    name: string;
    author?: string;
    img?: string;
    sub?: number;
    time: number;
    vote?: {
        star?: number;
        num?: number;
    } | null;
    favorited?: number;
    favorite?: number;
    [key: string]: unknown;
}

export interface WorkshopSearchPage {
    data: WorkshopModInfo[];
    page: number;
    size: number;
    total: number;
}
