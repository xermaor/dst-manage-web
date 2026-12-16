import { tr } from "../shared/i18n/tr.ts";
import { useTranslation } from "react-i18next";
import { Dropdown, type MenuProps } from "antd";
import { TranslationOutlined } from "@ant-design/icons";
import {loadLanguageResources} from "../locales/i18n.tsx";
import {loadAntdLocale} from "../locales/antdLocale";
import {loadTrDictionary} from "../shared/i18n/tr.ts";
export const LANGUAGES = [
    { key: 'en', label: 'English' },
    { key: 'zh', label: tr("\u4E2D\u6587") },
    { key: 'jp', label: tr("\u65E5\u672C\u8A9E") },
    { key: 'kr', label: '한국인' },
    { key: 'es', label: 'Español' },
];
export const ToggleLanguage = () => {
    const { i18n } = useTranslation();
    const onClick: MenuProps['onClick'] = async ({ key }) => {
        localStorage.setItem('language', key);
        await Promise.all([loadLanguageResources(key), loadAntdLocale(key), loadTrDictionary(key)])
        await i18n.changeLanguage(key);
        window.dispatchEvent(new Event('app-language-changed'));
    };
    return (<>

            <Dropdown menu={{
            items: LANGUAGES,
            onClick,
        }} placement="bottomRight">
                <TranslationOutlined />
            </Dropdown>
        </>);
};
