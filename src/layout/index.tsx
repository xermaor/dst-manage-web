import { useCallback, useEffect, useState } from 'react';
import {
    Avatar,
    Breadcrumb,
    Button,
    Drawer,
    Dropdown,
    Grid,
    Layout,
    Menu,
    Skeleton,
    Space,
    Tag,
    Typography,
} from 'antd';
import {
    GithubFilled,
    LogoutOutlined,
    MenuFoldOutlined,
    MenuOutlined,
    MenuUnfoldOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { MenuProps } from 'antd';
import { ToggleLanguage } from './Language';
import ToggleTheme from './ToggleTheme';
import {
    navigation,
    resolveExtraLabelKey,
    resolveNavMeta,
    resolveOpenKey,
    resolveSelectedKey,
    type NavItem,
} from './navigation';
import { useTheme } from '../hooks/useTheme';
import { useThemeConfigStore } from '../store/useThemeConfigStore';
import { useUserStore } from '../store/useUserStore';
import { logout as logoutApi } from '../api/validated/auth';
import { getErrorText } from '../lib/http';

const { Header, Sider, Content } = Layout;

function useIsMobile() {
    const screens = Grid.useBreakpoint();
    return !screens.lg;
}

export default function AppLayout() {
    const location = useLocation();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { theme } = useTheme();
    const { themeConfig } = useThemeConfigStore();
    const isMobile = useIsMobile();

    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [logoutPending, setLogoutPending] = useState(false);

    const user = useUserStore((state) => state.user);
    const loading = useUserStore((state) => state.loading);
    const initialized = useUserStore((state) => state.initialized);
    const fetchUser = useUserStore((state) => state.fetchUser);
    const clearUser = useUserStore((state) => state.clearUser);

    useEffect(() => {
        void fetchUser();
    }, [fetchUser]);

    const handleLogout = useCallback(async () => {
        if (logoutPending) return;
        setLogoutPending(true);
        try {
            await logoutApi();
        } catch (error) {
            console.error('logout failed:', getErrorText(error));
        } finally {
            clearUser();
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            setLogoutPending(false);
            navigate('/login', { replace: true });
        }
    }, [clearUser, logoutPending, navigate]);

    const menuItems: MenuProps['items'] = navigation.map((item: NavItem) => ({
        key: item.key,
        icon: item.icon,
        label: t(item.labelKey),
        children: item.children?.map((child) => ({
            key: child.key,
            label: t(child.labelKey),
        })),
    }));

    const selectedKey = resolveSelectedKey(location.pathname);
    const openKey = resolveOpenKey(location.pathname);
    const navMeta = resolveNavMeta(location.pathname);
    const extraLabelKey = resolveExtraLabelKey(location.pathname);
    const pageTitle = navMeta
        ? t(navMeta.labelKey)
        : extraLabelKey
            ? t(extraLabelKey)
            : t('menu.dashboard');
    const sectionTitle = navMeta?.sectionLabelKey ? t(navMeta.sectionLabelKey) : '';

    const onMenuClick: MenuProps['onClick'] = ({ key }) => {
        navigate(key);
        setMobileOpen(false);
    };

    const menu = (
        <Menu
            mode="inline"
            theme={theme}
            selectedKeys={[selectedKey]}
            defaultOpenKeys={openKey ? [openKey] : []}
            items={menuItems}
            onClick={onMenuClick}
            style={{ borderInlineEnd: 0, background: 'transparent', paddingInline: 8 }}
        />
    );

    const logo = (
        <div
            style={{
                height: 56,
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
                gap: 8,
                paddingInline: collapsed && !isMobile ? 0 : 20,
                borderBottom: '1px solid var(--app-border)',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
            }}
        >
            <div
                style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: themeConfig.colorPrimary,
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 700,
                    fontSize: 13,
                    flex: 'none',
                }}
            >
                D
            </div>
            {(!collapsed || isMobile) && (
                <Space size={6} style={{ minWidth: 0 }}>
                    <Typography.Text strong ellipsis>DST Admin</Typography.Text>
                    <Tag variant="filled" color={themeConfig.colorPrimary} style={{ marginInlineEnd: 0 }}>
                        v{__APP_VERSION__}
                    </Tag>
                </Space>
            )}
        </div>
    );

    const shell = (showLogo: boolean) => (
        <Layout style={{ minHeight: '100vh', background: 'var(--app-bg)' }}>
            {!isMobile && (
                <Sider
                    collapsible
                    collapsed={collapsed}
                    onCollapse={setCollapsed}
                    trigger={null}
                    width={232}
                    collapsedWidth={72}
                    theme={theme}
                    style={{
                        background: 'var(--app-surface)',
                        borderInlineEnd: '1px solid var(--app-border)',
                        position: 'sticky',
                        top: 0,
                        height: '100vh',
                        overflow: 'auto',
                    }}
                >
                    {showLogo ? logo : null}
                    {menu}
                </Sider>
            )}
            <Layout style={{ background: 'transparent', minWidth: 0 }}>
                <Header
                    style={{
                        height: 56,
                        lineHeight: '56px',
                        paddingInline: isMobile ? 12 : 20,
                        background: 'var(--app-surface)',
                        borderBottom: '1px solid var(--app-border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        position: 'sticky',
                        top: 0,
                        zIndex: 20,
                    }}
                >
                    <Space size={12} style={{ minWidth: 0 }}>
                        {isMobile ? (
                            <Button
                                type="text"
                                aria-label={t('nav.openMenu')}
                                icon={<MenuOutlined />}
                                onClick={() => setMobileOpen(true)}
                            />
                        ) : (
                            <Button
                                type="text"
                                aria-label={collapsed ? t('nav.expandMenu') : t('nav.collapseMenu')}
                                icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                                onClick={() => setCollapsed((value) => !value)}
                            />
                        )}
                        <div style={{ minWidth: 0 }}>
                            {!isMobile && (
                                <Breadcrumb
                                    items={[
                                        ...(sectionTitle ? [{ title: sectionTitle }] : []),
                                        { title: pageTitle },
                                    ]}
                                />
                            )}
                            {isMobile && (
                                <Typography.Text strong ellipsis style={{ maxWidth: 180, display: 'block' }}>
                                    {pageTitle}
                                </Typography.Text>
                            )}
                        </div>
                    </Space>
                    <Space size={isMobile ? 0 : 4}>
                        <Button
                            type="text"
                            aria-label="GitHub"
                            icon={<GithubFilled />}
                            onClick={() => window.open('https://github.com/carrot-hu23/dst-admin-go', '_blank')}
                        />
                        <ToggleLanguage />
                        <ToggleTheme />
                        <Dropdown
                            trigger={['click']}
                            menu={{
                                items: [
                                    {
                                        key: 'profile',
                                        icon: <UserOutlined />,
                                        label: t('header.userProfile'),
                                        onClick: () => navigate('/userProfile'),
                                    },
                                    {
                                        key: 'logout',
                                        icon: <LogoutOutlined />,
                                        label: t('header.logout'),
                                        danger: true,
                                        onClick: () => void handleLogout(),
                                    },
                                ],
                            }}
                        >
                            <Button type="text" style={{ paddingInline: isMobile ? 6 : 10 }}>
                                <Space size={8}>
                                    <Avatar
                                        size={26}
                                        src={user?.photoURL || undefined}
                                        style={{ backgroundColor: themeConfig.colorPrimary }}
                                    >
                                        {user?.displayName?.[0] || user?.username?.[0] || 'U'}
                                    </Avatar>
                                    {!isMobile && (
                                        <Typography.Text style={{ maxWidth: 120 }} ellipsis>
                                            {user?.displayName || user?.username || ''}
                                        </Typography.Text>
                                    )}
                                </Space>
                            </Button>
                        </Dropdown>
                    </Space>
                </Header>
                <Content style={{ padding: 'var(--app-content-padding)', minWidth: 0 }}>
                    {loading && !initialized ? (
                        <div style={{ maxWidth: 1240, margin: '0 auto', padding: 8 }}>
                            <Skeleton active paragraph={{ rows: 8 }} />
                        </div>
                    ) : (
                        <div key={location.pathname} className="route-transition">
                            <Outlet />
                        </div>
                    )}
                </Content>
            </Layout>
        </Layout>
    );

    return (
        <>
            {shell(true)}
            <Drawer
                open={mobileOpen}
                onClose={() => setMobileOpen(false)}
                placement="left"
                width={260}
                closable={false}
                styles={{ body: { padding: 0, background: 'var(--app-surface)' } }}
                title={null}
            >
                {logo}
                {menu}
            </Drawer>
        </>
    );
}
