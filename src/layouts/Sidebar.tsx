import { Button, Tag, Tooltip, Typography } from 'antd';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NAV_GROUPS, resolveActiveNavKey, type NavEntry } from './navigation';
import styles from './Sidebar.module.css';

export interface SidebarProps {
    collapsed?: boolean;
    onToggleCollapse?: () => void;
    onNavigate?: () => void;
    className?: string;
}

export default function Sidebar({
    collapsed = false,
    onToggleCollapse,
    onNavigate,
    className,
}: SidebarProps) {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();
    const activeKey = resolveActiveNavKey(location.pathname);

    const go = (entry: NavEntry) => {
        navigate(entry.path);
        onNavigate?.();
    };

    return (
        <aside
            className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${className ?? ''}`}
            aria-label="Sidebar"
        >
            <div className={styles.brand}>
                <div className={styles.logoMark} aria-hidden="true">D</div>
                {!collapsed ? (
                    <div className={styles.brandText}>
                        <Typography.Text strong ellipsis>DST Admin</Typography.Text>
                        <Tag variant="filled" color="var(--accent)" className={styles.versionTag}>
                            v{__APP_VERSION__}
                        </Tag>
                    </div>
                ) : null}
            </div>

            <nav className={styles.nav}>
                {NAV_GROUPS.map((group) => (
                    <div key={group.key} className={styles.group}>
                        {!collapsed ? (
                            <div className={styles.groupTitle}>{t(group.labelKey)}</div>
                        ) : null}
                        {group.items.map((item) => {
                            const active = activeKey === item.key;
                            const label = t(item.labelKey);
                            const button = (
                                <button
                                    key={item.key}
                                    type="button"
                                    className={`${styles.item} ${active ? styles.itemActive : ''}`}
                                    aria-current={active ? 'page' : undefined}
                                    aria-label={label}
                                    onClick={() => go(item)}
                                >
                                    <span className={styles.itemIcon} aria-hidden="true">
                                        {item.icon}
                                    </span>
                                    {!collapsed ? <span className={styles.itemLabel}>{label}</span> : null}
                                </button>
                            );
                            return collapsed ? (
                                <Tooltip key={item.key} title={label} placement="right">
                                    {button}
                                </Tooltip>
                            ) : (
                                button
                            );
                        })}
                    </div>
                ))}
            </nav>

            {onToggleCollapse ? (
                <div className={styles.footer}>
                    <Tooltip
                        title={collapsed ? t('nav.expandMenu') : t('nav.collapseMenu')}
                        placement="right"
                    >
                        <Button
                            type="text"
                            className={styles.collapseBtn}
                            aria-label={collapsed ? t('nav.expandMenu') : t('nav.collapseMenu')}
                            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                            onClick={onToggleCollapse}
                        />
                    </Tooltip>
                </div>
            ) : null}
        </aside>
    );
}
