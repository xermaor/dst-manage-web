import {MoonOutlined, SunOutlined} from "@ant-design/icons";
import {Button} from "antd";
import {useTheme} from "../hooks/useTheme";

export default () => {
    const {theme, toggleTheme} = useTheme();
    const isDark = theme === 'dark';

    return (
        <Button
            type="text"
            aria-label={isDark ? '切换到浅色主题' : '切换到深色主题'}
            title={isDark ? '切换到浅色主题' : '切换到深色主题'}
            icon={isDark ? <MoonOutlined /> : <SunOutlined />}
            onClick={toggleTheme}
        />
    );
}