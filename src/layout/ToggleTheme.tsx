import { tr } from "../shared/i18n/tr.ts";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useTheme } from "../hooks/useTheme";
export default () => {
    const { theme, toggleTheme } = useTheme();
    const isDark = theme === 'dark';
    return (<Button type="text" aria-label={isDark ? tr("\u5207\u6362\u5230\u6D45\u8272\u4E3B\u9898") : tr("\u5207\u6362\u5230\u6DF1\u8272\u4E3B\u9898")} title={isDark ? tr("\u5207\u6362\u5230\u6D45\u8272\u4E3B\u9898") : tr("\u5207\u6362\u5230\u6DF1\u8272\u4E3B\u9898")} icon={isDark ? <MoonOutlined /> : <SunOutlined />} onClick={toggleTheme}/>);
};
