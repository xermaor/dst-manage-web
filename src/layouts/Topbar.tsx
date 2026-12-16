import { tr } from "../shared/i18n/tr.ts";
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar, Badge, Button, Dropdown, Space, Tooltip, Typography } from 'antd';
import { HomeOutlined, LogoutOutlined, MenuOutlined, ScheduleOutlined, SearchOutlined, UserOutlined, } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ToggleTheme from '../layout/ToggleTheme';
import { ToggleLanguage } from '../layout/Language';
import ConnectionIndicator from '../shared/ui/ConnectionIndicator';
const JobProgressDrawer = lazy(() => import('../shared/ui/JobProgressDrawer'));
import { api } from '../shared/api/http';
import { useRealtime } from '../app/providers/RealtimeProvider';
import { countActiveJobs } from '../entities/jobs/helpers';
import { jobsQueryKey, useJobsQuery } from '../entities/jobs/queries';
import { useUserStore } from '../store/useUserStore';
import { useLevelsStore } from '../store/useLevelsStore';
import styles from './Topbar.module.css';
export interface TopbarProps {
    onOpenMobileNav: () => void;
    onOpenCommandPalette: () => void;
}
export default function Topbar({ onOpenMobileNav, onOpenCommandPalette }: TopbarProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { subscribe } = useRealtime();
    const user = useUserStore((state) => state.user);
    const clearUser = useUserStore((state) => state.clearUser);
    const levels = useLevelsStore((state) => state.levels);
    const [loggingOut, setLoggingOut] = useState(false);
    const [jobsOpen, setJobsOpen] = useState(false);
    const jobsQuery = useJobsQuery({ enabled: Boolean(user) });
    const activeJobCount = countActiveJobs(jobsQuery.data?.items ?? []);
    useEffect(() => subscribe('job', () => {
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
    }), [queryClient, subscribe]);
    const roomContext = levels.length > 0
        ? `${t('nav.roomContext')} · ${levels.length}`
        : t('nav.roomContext');
    const handleLogout = useCallback(async () => {
        if (loggingOut)
            return;
        setLoggingOut(true);
        try {
            await api.post('/api/v2/auth/logout');
        }
        catch (error) {
            console.warn('logout failed:', error);
        }
        finally {
            clearUser();
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            setLoggingOut(false);
            navigate('/login', { replace: true });
        }
    }, [clearUser, loggingOut, navigate]);
    const displayName = user?.displayName || user?.username || '';
    const avatarLetter = displayName[0] || 'U';
    return (<>
            <header className={styles.topbar}>
                <Space size={8} className={styles.left}>
                    <Button type="text" className={styles.mobileMenuBtn} aria-label={t('nav.openMenu')} icon={<MenuOutlined />} onClick={onOpenMobileNav}/>
                    <Tooltip title={roomContext}>
                        <button type="button" className={styles.roomContext} aria-label={roomContext} onClick={() => navigate('/home/clusterIni')}>
                            <HomeOutlined />
                            <span className={styles.roomContextText}>{roomContext}</span>
                        </button>
                    </Tooltip>
                </Space>

                <Space size={4} className={styles.right}>
                    <Tooltip title={`${t('nav.commandPalette')} (Ctrl/Cmd+K)`}>
                        <Button type="text" className={styles.commandBtn} aria-label={t('nav.commandPalette')} icon={<SearchOutlined />} onClick={onOpenCommandPalette}>
                            <span className={styles.commandHint}>Ctrl K</span>
                        </Button>
                    </Tooltip>
                    <Badge count={activeJobCount} size="small" overflowCount={99}>
                        <Tooltip title={t('jobs.title')}>
                            <Button type="text" aria-label={t('jobs.title')} icon={<ScheduleOutlined />} onClick={() => setJobsOpen(true)}/>
                        </Tooltip>
                    </Badge>
                    <ConnectionIndicator className={styles.connection}/>
                    <span aria-label={tr("\u8BED\u8A00")}>
                        <ToggleLanguage />
                    </span>
                    <ToggleTheme />
                    <Dropdown trigger={['click']} placement="bottomRight" menu={{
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
                    disabled: loggingOut,
                    onClick: () => void handleLogout(),
                },
            ],
        }}>
                        <button type="button" className={styles.profileButton} aria-label={displayName || t('header.userProfile')}>
                            <Avatar size={26} src={user?.photoURL || undefined}>
                                {avatarLetter}
                            </Avatar>
                            <Typography.Text className={styles.userName} ellipsis>
                                {displayName}
                            </Typography.Text>
                        </button>
                    </Dropdown>
                </Space>
            </header>
            {jobsOpen ? (<Suspense fallback={null}>
                    <JobProgressDrawer open={jobsOpen} onClose={() => setJobsOpen(false)}/>
                </Suspense>) : null}
        </>);
}
