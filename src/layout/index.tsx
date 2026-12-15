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
import styles from './index.module.css';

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
            className={styles.menu}
        />
    );

    const logoCollapsed = collapsed && !isMobile;
    const logo = (
        <div className={`${styles.logo} ${logoCollapsed ? styles.logoCollapsed : ''}`}>
            <div className={styles.logoMark}>D</div>
            {(!collapsed || isMobile) && (
                <Space size={6} className={styles.logoContent}>
                    <Typography.Text strong ellipsis>DST Admin</Typography.Text>
                    <Tag variant="filled" color={themeConfig.colorPrimary} className={styles.tagNoMargin}>
                        v{__APP_VERSION__}
                    </Tag>
                </Space>
            )}
        </div>
    );

    const shell = (showLogo: boolean) => (
        <Layout className={styles.shell}>
            {!isMobile && (
                <Sider
                    collapsible
                    collapsed={collapsed}
                    onCollapse={setCollapsed}
                    trigger={null}
                    width={232}
                    collapsedWidth={72}
                    theme={theme}
                    className={styles.sider}
                >
                    {showLogo ? logo : null}
                    {menu}
                </Sider>
            )}
            <Layout className={styles.innerLayout}>
                <Header
                    className={`${styles.header} ${isMobile ? styles.headerMobile : ''}`}
                >
                    <Space size={12} className={styles.headerLeft}>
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
                        <div className={styles.crumbWrap}>
                            {!isMobile && (
                                <Breadcrumb
                                    items={[
                                        ...(sectionTitle ? [{ title: sectionTitle }] : []),
                                        { title: pageTitle },
                                    ]}
                                />
                            )}
                            {isMobile && (
                                <Typography.Text strong ellipsis className={styles.mobileTitle}>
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
                            <Button
                                type="text"
                                className={`${styles.profileButton} ${isMobile ? styles.profileButtonMobile : ''}`}
                            >
                                <Space size={8}>
                                    <Avatar
                                        size={26}
                                        src={user?.photoURL || undefined}
                                        className={styles.avatar}
                                    >
                                        {user?.displayName?.[0] || user?.username?.[0] || 'U'}
                                    </Avatar>
                                    {!isMobile && (
                                        <Typography.Text className={styles.userText} ellipsis>
                                            {user?.displayName || user?.username || ''}
                                        </Typography.Text>
                                    )}
                                </Space>
                            </Button>
                        </Dropdown>
                    </Space>
                </Header>
                <Content className={styles.content}>
                    {loading && !initialized ? (
                        <div className={styles.fallback}>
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
                size={260}
                closable={false}
                classNames={{ body: styles.drawerBody }}
                title={null}
            >
                {logo}
                {menu}
            </Drawer>
        </>
    );
}
