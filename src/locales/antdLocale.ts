import zhCN from 'antd/locale/zh_CN';
import enUS from 'antd/locale/en_US';
import jaJP from 'antd/locale/ja_JP';
import koKR from 'antd/locale/ko_KR';
import esES from 'antd/locale/es_ES';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/en';
import 'dayjs/locale/ja';
import 'dayjs/locale/ko';
import 'dayjs/locale/es';

// Map the app language to Ant Design's locale and the corresponding Day.js locale.
const antdLocales = {
    zh: zhCN,
    en: enUS,
    jp: jaJP,
    kr: koKR,
    es: esES,
};

const dayjsLocales = {
    zh: 'zh-cn',
    en: 'en',
    jp: 'ja',
    kr: 'ko',
    es: 'es',
};

export function getAntdLocale(language: string) {
    return antdLocales[language as keyof typeof antdLocales] || enUS;
}

export function syncDayjsLocale(language: string) {
    dayjs.locale(dayjsLocales[language as keyof typeof dayjsLocales] || 'en');
}

