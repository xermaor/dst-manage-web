import { lazy, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from 'antd';
import { Link, useParams } from 'react-router-dom';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { fetchPreflight, fetchSaveSummary, fetchWorld, worldKeys } from '../../entities/world/queries';
import type { World } from '../../entities/world/schemas';
import { tr, trTpl } from '../../shared/i18n/tr';
import StateView from '../../shared/ui/StateView';
import { errorRequestId, errorText } from './errors';
import WorldControls from './WorldControls';
import WorldOverviewTab, { type WorldJobNotice } from './WorldOverviewTab';
import styles from './worlds.module.css';

const WorldConfigTab = lazy(() => import('./WorldConfigTab'));
const WorldTemplatesTab = lazy(() => import('./WorldTemplatesTab'));
const WorldMapTab = lazy(() => import('./WorldMapTab'));
const WorldLogsTab = lazy(() => import('./WorldLogsTab'));
const WorldConsoleTab = lazy(() => import('./WorldConsoleTab'));
const WorldBackupsTab = lazy(() => import('./WorldBackupsTab'));

function WorldSummary({ world, backups }: { world: World; backups: boolean }) {
    const { uuid } = world;
    const [lastJob, setLastJob] = useState<WorldJobNotice | null>(null);
    const summary = useQuery({
        queryKey: worldKeys.saveSummary(uuid), queryFn: () => fetchSaveSummary(uuid), staleTime: 10000,
    });
    const preflight = (action: 'clean' | 'delete') => ({
        queryKey: worldKeys.preflight(uuid, action), queryFn: () => fetchPreflight(uuid, action),
        enabled: !backups, refetchInterval: 15000, staleTime: 3000,
    });
    const clean = useQuery(preflight('clean'));
    const removal = useQuery(preflight('delete'));
    const retry = () => void summary.refetch();
    if (backups) {
        return <WorldBackupsTab uuid={uuid} active saveSummary={summary.data} loading={summary.isFetching}
            error={summary.error} onRetry={retry} />;
    }
    return <>
        <div className={styles.toolbar}>
            <span className={styles.cellMuted}>UUID: {uuid}</span>
            <WorldControls world={world} onSubmitted={setLastJob} />
        </div>
        <WorldOverviewTab world={world} saveSummary={summary.data} saveSummaryLoading={summary.isFetching}
            saveSummaryError={summary.error} onRetrySaveSummary={retry} cleanPreflight={clean.data}
            deletePreflight={removal.data} lastJob={lastJob} />
    </>;
}

/** Only mount the requested tool. A missing world must never redirect a write to Master. */
export default function WorldDetailPage() {
    const { uuid = '', tab } = useParams();
    const { currentWorld, loading, worldsError, refresh } = useWorkspace();
    const valid = currentWorld?.uuid === uuid;
    const worldQuery = useQuery({
        queryKey: worldKeys.detail(uuid), queryFn: () => fetchWorld(uuid),
        enabled: valid && tab !== 'generation', refetchInterval: 5000, staleTime: 2000,
    });
    if (tab === 'generation') return <WorldTemplatesTab active />;
    if ((!valid && loading) || worldQuery.isLoading) return <StateView status="loading" rows={5} />;
    const error = valid ? worldQuery.error : worldsError;
    if (error && (!valid || !worldQuery.data)) {
        return <StateView status="error" title={tr('加载世界信息失败')} description={errorText(error, tr('加载世界信息失败'))}
            requestId={errorRequestId(error)} onRetry={valid ? () => void worldQuery.refetch() : refresh} />;
    }
    const world = worldQuery.data;
    if (!valid || !world) {
        return <StateView status="empty" title={tr('未找到世界')} description={trTpl('找不到 UUID 为 {0} 的世界。', uuid)}
            action={<Link to="/worlds"><Button>{tr('世界管理')}</Button></Link>} />;
    }
    switch (tab) {
        case 'config': return <WorldConfigTab uuid={uuid} active />;
        case 'map': return <WorldMapTab uuid={uuid} active />;
        case 'logs': return <WorldLogsTab uuid={uuid} active />;
        case 'console': return <WorldConsoleTab uuid={uuid} world={world} />;
        default: return <WorldSummary world={world} backups={tab === 'backups'} />;
    }
}
