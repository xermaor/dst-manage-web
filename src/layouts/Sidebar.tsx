import { useState } from 'react';
import { Button, Dropdown, Tag, Tooltip, Typography } from 'antd';
import { DownOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { entryContainsKey, NAV_GROUPS, navTarget, resolveActiveNavKey, type NavEntry } from './navigation';
import { useWorkspace } from '../app/providers/useWorkspace';
import DstEmblem from '../shared/ui/DstEmblem';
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
    const { currentWorld } = useWorkspace();
    const [expandedBranches, setExpandedBranches] = useState<Record<string, boolean>>({});

    const go = (entry: NavEntry) => {
        const target = navTarget(entry, currentWorld?.uuid);
        if (!target)
            return;
        navigate(target);
        onNavigate?.();
    };

    const toggleBranch = (key: string, open: boolean) => {
        setExpandedBranches((current) => ({ ...current, [key]: !open }));
    };

    const renderEntry = (entry: NavEntry, depth = 0) => {
        const label = t(entry.labelKey);
        const hasChildren = Boolean(entry.children && entry.children.length > 0);
        const active = activeKey === entry.key && !hasChildren;
        const containsActive = hasChildren && entryContainsKey(entry, activeKey);
        const open = expandedBranches[entry.key] ?? containsActive;
        if (hasChildren && !collapsed) {
            return (<div key={entry.key} className={styles.branch}>
                    <button
                        type="button"
                        className={`${styles.item} ${containsActive ? styles.itemBranchActive : ''}`}
                        style={{ paddingLeft: 12 + depth * 16 }}
                        aria-expanded={open}
                        aria-label={label}
                        onClick={() => toggleBranch(entry.key, open)}
                    >
                        <span className={styles.itemIcon} aria-hidden="true">{entry.icon}</span>
                        <span className={styles.itemLabel}>{label}</span>
                        <DownOutlined className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`} aria-hidden="true"/>
                    </button>
                    {open ? (<div className={styles.children}>
                            {entry.children?.map((child) => renderEntry(child, depth + 1))}
                        </div>) : null}
                </div>);
        }
        const button = (<button
                key={entry.key}
                type="button"
                className={`${styles.item} ${active || containsActive ? styles.itemActive : ''}`}
                style={!collapsed && depth > 0 ? { paddingLeft: 12 + depth * 16 } : undefined}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                onClick={hasChildren ? undefined : () => go(entry)}
            >
                <span className={styles.itemIcon} aria-hidden="true">{entry.icon}</span>
                {!collapsed ? <span className={styles.itemLabel}>{label}</span> : null}
            </button>);
        if (entry.children?.length) {
            return <Dropdown key={entry.key} trigger={['click']} placement="bottomLeft" menu={{
                items: entry.children.map((child) => ({
                    key: child.key, icon: child.icon, label: t(child.labelKey), onClick: () => go(child),
                })),
            }}>{button}</Dropdown>;
        }
        return collapsed ? (<Tooltip key={entry.key} title={label} placement="right">
                {button}
            </Tooltip>) : button;
    };

    return (
        <aside
            className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${className ?? ''}`}
            aria-label="Sidebar"
        >
            <div className={styles.brand}>
                <div className={styles.logoMark} aria-hidden="true"><DstEmblem size={24}/></div>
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
                            <div className={styles.groupTitle}>
                                {t(group.labelKey)}{group.key === 'world' && currentWorld ? ` · ${currentWorld.name || currentWorld.uuid}` : ''}
                            </div>
                        ) : null}
                        {group.items.map((item) => renderEntry(item))}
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
