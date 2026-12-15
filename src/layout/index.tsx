import {GithubFilled, LogoutOutlined, UserOutlined} from '@ant-design/icons';
import { Avatar, Card, ConfigProvider, Dropdown, Layout, Menu, Skeleton, Space, Tag, theme as antdTheme } from 'antd';
import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import defaultProps from './_defaultProps';
import {Outlet, useLocation, useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";

import {http} from '../utils/http';
import {ToggleLanguage} from "./Language.tsx";
import ToggleTheme from "./ToggleTheme.tsx";

import {useTheme} from "../hooks/useTheme";
import {useThemeConfigStore} from "../store/useThemeConfigStore";
import {useUserStore} from "../store/useUserStore";
import {syncDayjsLocale} from "../locales/antdLocale";

type MenuRoute = {path: string; name: string; icon?: ReactNode; routes?: MenuRoute[]};
const {Header, Sider, Content} = Layout;


export default () => {

    const firstPagePath = '/panel';
    const location = useLocation();
    const [collapsed, setCollapsed] = useState(false);

    const navigate = useNavigate();
    const {t, i18n} = useTranslation();

    useEffect(() => {
        syncDayjsLocale(i18n.resolvedLanguage || i18n.language || 'en');
    }, [i18n.resolvedLanguage]);

    const user = useUserStore((state) => state.user);
    const loading = useUserStore((state) => state.loading);
    const fetchUser = useUserStore((state) => state.fetchUser);
    const clearUser = useUserStore((state) => state.clearUser);

    useEffect(() => {
        fetchUser();
    }, [fetchUser]);

    const logout = async () => {
        clearUser();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        await http.get("/api/logout");
        navigate('/login', {replace: true});
    };

    const {theme} = useTheme();
    const {themeConfig} = useThemeConfigStore();
    const routes = defaultProps.route.routes as MenuRoute[];
    const menuItems = routes.map((item) => ({
        key: item.path,
        icon: item.icon,
        label: t(item.name),
        children: item.routes?.map((child) => ({
            key: child.path,
            label: t(child.name),
        })),
    }));
    const initialOpenKeys = routes
        .filter((item) => item.routes?.some((child) => child.path === location.pathname))
        .map((item) => item.path);

    const content = (location.pathname === firstPagePath
        || location.pathname === '/dashboard'
        || location.pathname === '/home/clusterIni')
        ? <Outlet/>
        : <Card><Outlet/></Card>;

    return (
        <div id="test-pro-layout" style={{minHeight: '100vh', background: theme === 'dark' ? '#000000' : '#f1f2f5', color: theme === 'dark' ? 'rgba(255, 255, 255, 0.88)' : 'rgba(0, 0, 0, 0.88)'}}>
            <Skeleton loading={loading}>
                <ConfigProvider
                    theme={{
                        algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
                        token: themeConfig,
                    }}
                >
                    <Layout style={{minHeight: '100vh'}}>
                        <Sider
                            breakpoint="lg"
                            collapsible
                            collapsed={collapsed}
                            onCollapse={setCollapsed}
                            theme={theme === 'dark' ? 'dark' : 'light'}
                            style={{background: theme === 'dark' ? '#000000' : '#FFFFFF'}}
                        >
                            <div style={{height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8}}>
                                {!collapsed && <strong>Dst-admin-go</strong>}
                                <Tag bordered={false} color={themeConfig.colorPrimary}>v{__APP_VERSION__}</Tag>
                            </div>
                            <Menu
                                mode="inline"
                                theme={theme === 'dark' ? 'dark' : 'light'}
                                selectedKeys={[location.pathname]}
                                defaultOpenKeys={initialOpenKeys}
                                items={menuItems}
                                onClick={({key}) => navigate(key)}
                                style={{borderInlineEnd: 0, background: 'transparent'}}
                            />
                        </Sider>
                        <Layout>
                            <Header style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: 24, background: theme === 'dark' ? '#141414' : '#FFFFFF'}}>
                                <Space>
                                    <div onClick={() => window.open('https://github.com/carrot-hu23/dst-admin-go', '_blank')} style={{cursor: 'pointer'}}>
                                        <GithubFilled/>
                                    </div>
                                </Space>
                                <Space>
                                    <ToggleLanguage/>
                                    <ToggleTheme/>
                                    <Dropdown menu={{items: [
                                        {key: 'logout', icon: <LogoutOutlined/>, label: t('header.logout'), onClick: logout},
                                        {key: 'userProfile', icon: <UserOutlined/>, label: t('header.userProfile'), onClick: () => navigate('/userProfile')},
                                    ]}}>
                                        <Space style={{cursor: 'pointer'}}>
                                            <Avatar src={user?.photoURL || undefined} style={{backgroundColor: themeConfig.colorPrimary}}>
                                                {user?.displayName?.[0]}
                                            </Avatar>
                                            {user?.displayName}
                                        </Space>
                                    </Dropdown>
                                </Space>
                            </Header>
                            <Content style={{padding: 24, background: theme === 'dark' ? '#000000' : '#F1F2F5'}}>
                                {content}
                            </Content>
                        </Layout>
                    </Layout>
                </ConfigProvider>
            </Skeleton>
        </div>
    );
};