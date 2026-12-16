import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useEffect, useMemo, useRef, useState } from 'react';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Form, Input, Modal, Segmented, Select, Space, Tag, Tooltip, Typography, Upload, type TableColumnsType, type UploadFile, } from 'antd';
import { CloudDownloadOutlined, CopyOutlined, DeleteOutlined, DownloadOutlined, PlayCircleOutlined, ReloadOutlined, RollbackOutlined, ToolOutlined, UploadOutlined, } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import JobProgressDrawer from '../../shared/ui/JobProgressDrawer';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { message } from '../../lib/feedback';
import { formatBytes } from '../../entities/jobs/helpers';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { parseJob } from '../../entities/jobs/helpers';
import { fetchWorlds, submitWorldAction, worldKeys, } from '../../entities/world/queries';
import type { World } from '../../entities/world/schemas';
import { SUPPORT_REQUIREMENTS, UPSTREAM_ACCESS_HINT, canInstallDirectly, channelColor, channelDescription, channelLabel, jobStageLabel, luajitJobKindLabel, needsDownloadFirst, normalizeRuntimeMode, releaseCacheColor, releaseCacheLabel, releaseCacheState, runtimeModeColor, runtimeModeLabel, selectRecommendedRelease, shaShort, type RuntimeMode, } from '../../entities/luajit/helpers';
import type { LuaJitJobAccepted, LuaJitModeResult, LuaJitRelease, } from '../../entities/luajit/schemas';
import { downloadLuaJitRelease, fetchLuaJitCatalog, fetchLuaJitStatus, installLuaJitRelease, luajitKeys, rollbackLuaJit, saveLuaJitWorldMode, stopAllWorlds, uninstallLuaJit, uploadLuaJitPackage, } from './api';
import { describeLuaJitError } from './errorUtils';
import styles from './LuaJitPage.module.css';
interface JobNotice {
    jobId: number;
    label: string;
}
interface ActionErrorState {
    title: string;
    message: string;
    requestId?: string;
    showJobs: boolean;
}
interface RunningConflict {
    retry?: () => void;
}
interface RestartTarget {
    world: World;
    mode: RuntimeMode;
}
const MODE_OPTIONS: {
    label: string;
    value: RuntimeMode;
}[] = [
    { label: tr("\u539F\u7248 Game Lua"), value: 'game' },
    { label: 'LuaJIT', value: 'luajit' },
    { label: tr("\u5B9E\u9A8C\u6027\u5206\u4EE3 GC (arena-gc)"), value: 'arena-gc' },
];
const SHA_PATTERN = /^[0-9a-fA-F]{64}$/;
const HTTPS_PATTERN = /^https:\/\/.+/i;
export default function LuaJitPage() {
    const queryClient = useQueryClient();
    const { subscribe } = useRealtime();
    const { currentWorld } = useWorkspace();
    const focusWorld = currentWorld?.uuid;
    const [installationId, setInstallationId] = useState('default');
    const [pending, setPending] = useState<string | null>(null);
    const [jobNotice, setJobNotice] = useState<JobNotice | null>(null);
    const [jobDrawerOpen, setJobDrawerOpen] = useState(false);
    const [actionError, setActionError] = useState<ActionErrorState | null>(null);
    const [upstreamWarning, setUpstreamWarning] = useState('');
    const [runningConflict, setRunningConflict] = useState<RunningConflict | null>(null);
    const [conflictStopped, setConflictStopped] = useState(false);
    const [downloadTarget, setDownloadTarget] = useState<LuaJitRelease | null>(null);
    const [uninstallOpen, setUninstallOpen] = useState(false);
    const [modeDrafts, setModeDrafts] = useState<Record<string, RuntimeMode>>({});
    const [modeResults, setModeResults] = useState<Record<string, LuaJitModeResult>>({});
    const [restartTarget, setRestartTarget] = useState<RestartTarget | null>(null);
    const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
    const [uploading, setUploading] = useState(false);
    const [uploadedRelease, setUploadedRelease] = useState<LuaJitRelease | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [urlForm] = Form.useForm();
    const pendingChainRef = useRef<{
        jobId: number;
        releaseId: string;
    } | null>(null);
    const installRef = useRef<(releaseId: string) => void>(() => undefined);
    const catalogQuery = useQuery({
        queryKey: luajitKeys.catalog,
        queryFn: () => fetchLuaJitCatalog(false),
        staleTime: Infinity,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchInterval: false,
    });
    const statusQuery = useQuery({
        queryKey: luajitKeys.status,
        queryFn: () => fetchLuaJitStatus(false),
        staleTime: Infinity,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchInterval: false,
    });
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 5000,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchInterval: false,
    });
    const catalog = catalogQuery.data;
    const status = statusQuery.data;
    const worlds = worldsQuery.data ?? [];
    useDialogDraft(worlds.some((world) => modeDrafts[world.uuid] && modeDrafts[world.uuid] !== normalizeRuntimeMode(world.runtimeMode)), !!pending);
    const releases = useMemo(() => catalog?.releases ?? [], [catalog?.releases]);
    const installations = catalog?.installations ?? [];
    const installation = installations.find((item) => item.id === installationId) ?? installations[0];
    const supported = status ? status.supported : (installation?.supported ?? false);
    const supportReason = status?.reason || installation?.reason || '';
    const busy = pending !== null;
    const recommendedRelease = useMemo(() => selectRecommendedRelease(releases, catalog?.recommendedId), [releases, catalog?.recommendedId]);
    const latestRelease = useMemo(() => releases.find((release) => release.id === status?.latestReleaseId) ?? null, [releases, status?.latestReleaseId]);
    const installedReleaseId = status?.installedReleaseId ?? '';
    const rollbackCandidates = useMemo(() => releases.filter((release) => release.id !== installedReleaseId && releaseCacheState(release) !== 'download'), [releases, installedReleaseId]);
    const canRollback = Boolean((status?.installed || status?.needsRepair) && rollbackCandidates.length > 0);
    const runningWorlds = worlds.filter((world) => world.running);
    const invalidateLuaJit = () => {
        void queryClient.invalidateQueries({ queryKey: luajitKeys.all });
    };
    const handleJobAccepted = (response: LuaJitJobAccepted, label: string) => {
        setJobNotice({ jobId: response.jobId, label });
        message.success(trTpl("\u5DF2\u63D0\u4EA4{0}\u4EFB\u52A1{1}", label, response.jobId ? ` #${response.jobId}` : ''));
        invalidateLuaJit();
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
    };
    const handleActionError = (error: unknown, fallback: string, retry?: () => void) => {
        const info = describeLuaJitError(error, fallback);
        if (info.isGameRunning) {
            setRunningConflict({ retry });
            setConflictStopped(false);
            return info;
        }
        if (info.isLeaseBusy) {
            setActionError({
                title: tr("\u5DF2\u6709\u5B89\u88C5/\u4E0B\u8F7D\u4EFB\u52A1\u8FDB\u884C\u4E2D"),
                message: info.message,
                requestId: info.requestId,
                showJobs: true,
            });
            message.warning(tr("\u5DF2\u6709\u5B89\u88C5/\u4E0B\u8F7D\u4EFB\u52A1\u8FDB\u884C\u4E2D"));
            return info;
        }
        setActionError({
            title: info.isUnsupported ? tr("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301 LuaJIT2") : tr("\u64CD\u4F5C\u5931\u8D25"),
            message: info.message,
            requestId: info.requestId,
            showJobs: false,
        });
        message.error(info.message);
        return info;
    };
    const submitInstall = async (releaseId: string, source: 'runtime' | 'controller' = 'runtime') => {
        setPending(`install:${releaseId}`);
        setActionError(null);
        try {
            const response = await installLuaJitRelease(releaseId, source);
            handleJobAccepted(response, trTpl("\u5B89\u88C5 LuaJIT2 ({0})", shaShort(releaseId)));
        }
        catch (error) {
            handleActionError(error, tr("\u5B89\u88C5 LuaJIT2 \u5931\u8D25"), () => {
                void submitInstall(releaseId, source);
            });
        }
        finally {
            setPending(null);
        }
    };
    const handleConfirmUninstall = async () => {
        setPending('uninstall');
        setActionError(null);
        try {
            const response = await uninstallLuaJit();
            handleJobAccepted(response, tr("\u5378\u8F7D LuaJIT2 \u5E76\u6062\u590D\u539F\u7248"));
        }
        catch (error) {
            handleActionError(error, tr("\u5378\u8F7D LuaJIT \u5931\u8D25"), () => {
                void handleConfirmUninstall();
            });
            throw error;
        }
        finally {
            setPending(null);
        }
    };
    const handleRollback = async () => {
        setPending('rollback');
        setActionError(null);
        try {
            const response = await rollbackLuaJit();
            handleJobAccepted(response, tr("\u56DE\u6EDA\u5230\u4E0A\u4E00\u7F13\u5B58\u7248\u672C"));
        }
        catch (error) {
            handleActionError(error, tr("\u56DE\u6EDA LuaJIT \u5931\u8D25"), () => {
                void handleRollback();
            });
        }
        finally {
            setPending(null);
        }
    };
    const handleConfirmDownload = async () => {
        const release = downloadTarget;
        if (!release)
            return;
        if (!release.sourceUrl) {
            message.warning(tr("\u8BE5\u7248\u672C\u6CA1\u6709\u4E0B\u8F7D\u6765\u6E90\u5730\u5740\uFF0C\u8BF7\u624B\u52A8\u4E0A\u4F20 ZIP \u5230\u7F13\u5B58"));
            return;
        }
        setPending(`download:${release.id}`);
        setActionError(null);
        try {
            const response = await downloadLuaJitRelease(release.sourceUrl, (release.sha256 || release.id).toLowerCase());
            pendingChainRef.current = { jobId: response.jobId, releaseId: release.id };
            setDownloadTarget(null);
            handleJobAccepted(response, trTpl("\u4E0B\u8F7D\u5E76\u7F13\u5B58 {0}", release.version || shaShort(release.id)));
            message.info(tr("\u4E0B\u8F7D\u4EFB\u52A1\u5B8C\u6210\u540E\u4F1A\u81EA\u52A8\u63D0\u4EA4\u5B89\u88C5\u4EFB\u52A1"));
        }
        catch (error) {
            handleActionError(error, tr("\u4E0B\u8F7D LuaJIT \u5B89\u88C5\u5305\u5931\u8D25"), () => {
                void handleConfirmDownload();
            });
        }
        finally {
            setPending(null);
        }
    };
    const handleInstallRow = (release: LuaJitRelease) => {
        if (needsDownloadFirst(release)) {
            setDownloadTarget(release);
            return;
        }
        if (!canInstallDirectly(release)) {
            message.warning(tr("\u8BE5\u7248\u672C\u5C1A\u672A\u7F13\u5B58\u4E14\u6CA1\u6709\u53EF\u7528\u4E0B\u8F7D\u6765\u6E90\uFF0C\u8BF7\u5148\u4E0B\u8F7D\u6216\u4E0A\u4F20 ZIP"));
            return;
        }
        void submitInstall(release.id);
    };
    const handleCheckUpstream = async () => {
        setPending('upstream');
        setActionError(null);
        try {
            const fresh = await queryClient.fetchQuery({
                queryKey: luajitKeys.status,
                queryFn: () => fetchLuaJitStatus(true),
                staleTime: 0,
                retry: false,
            });
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: luajitKeys.catalog }),
                queryClient.invalidateQueries({ queryKey: luajitKeys.releases }),
            ]);
            if (fresh.warning) {
                setUpstreamWarning(fresh.warning);
                message.warning(tr("\u68C0\u67E5\u4E0A\u6E38\u66F4\u65B0\u5931\u8D25\uFF0C\u5DF2\u4FDD\u7559\u672C\u5730\u7F13\u5B58\u4E0E\u5185\u7F6E\u5305"));
            }
            else {
                setUpstreamWarning('');
                message.success(tr("\u4E0A\u6E38\u66F4\u65B0\u68C0\u67E5\u5B8C\u6210"));
            }
        }
        catch (error) {
            const info = describeLuaJitError(error, tr("\u68C0\u67E5\u4E0A\u6E38\u66F4\u65B0\u5931\u8D25"));
            setUpstreamWarning(info.message);
            message.warning(tr("\u68C0\u67E5\u4E0A\u6E38\u66F4\u65B0\u5931\u8D25\uFF0C\u5DF2\u4FDD\u7559\u672C\u5730\u7F13\u5B58\u4E0E\u5185\u7F6E\u5305"));
        }
        finally {
            setPending(null);
        }
    };
    const handleRefreshLocal = async () => {
        setPending('refresh');
        setActionError(null);
        try {
            await Promise.all([catalogQuery.refetch(), statusQuery.refetch()]);
            message.success(tr("\u5DF2\u5237\u65B0\u672C\u5730\u76EE\u5F55"));
        }
        catch (error) {
            const info = describeLuaJitError(error, tr("\u5237\u65B0\u672C\u5730\u76EE\u5F55\u5931\u8D25"));
            message.error(info.message);
        }
        finally {
            setPending(null);
        }
    };
    const handleStopAllWorlds = async () => {
        setPending('stop-all');
        try {
            const response = await stopAllWorlds();
            setJobNotice({ jobId: response.jobId, label: tr("\u505C\u6B62\u5168\u90E8\u4E16\u754C") });
            setConflictStopped(true);
            message.success(trTpl("\u5DF2\u63D0\u4EA4\u505C\u6B62\u5168\u90E8\u4E16\u754C\u4EFB\u52A1{0}\uFF0C\u505C\u6B62\u5B8C\u6210\u540E\u8BF7\u91CD\u8BD5", response.jobId ? ` #${response.jobId}` : ''));
            invalidateLuaJit();
            void queryClient.invalidateQueries({ queryKey: worldKeys.all });
            void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
        }
        catch (error) {
            const info = describeLuaJitError(error, tr("\u505C\u6B62\u5168\u90E8\u4E16\u754C\u5931\u8D25"));
            message.error(info.message);
        }
        finally {
            setPending(null);
        }
    };
    const handleSaveMode = async (worldUuid: string, mode: RuntimeMode): Promise<LuaJitModeResult | null> => {
        setPending(`mode:${worldUuid}`);
        setActionError(null);
        try {
            const result = await saveLuaJitWorldMode(worldUuid, mode);
            const key = result.worldUuid || worldUuid;
            setModeResults((prev) => ({ ...prev, [key]: result }));
            setModeDrafts((prev) => {
                if (!(worldUuid in prev))
                    return prev;
                const next = { ...prev };
                delete next[worldUuid];
                return next;
            });
            message.success(result.restartRequired
                ? tr("\u6A21\u5F0F\u5DF2\u4FDD\u5B58\uFF0C\u9700\u8981\u91CD\u542F\u8FD0\u884C\u4E2D\u7684\u4E16\u754C\u624D\u80FD\u5207\u6362\u5B9E\u9645\u6A21\u5F0F") : tr("\u4E16\u754C\u8FD0\u884C\u6A21\u5F0F\u5DF2\u4FDD\u5B58"));
            invalidateLuaJit();
            void queryClient.invalidateQueries({ queryKey: worldKeys.all });
            void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
            return result;
        }
        catch (error) {
            handleActionError(error, tr("\u4FDD\u5B58\u4E16\u754C\u8FD0\u884C\u6A21\u5F0F\u5931\u8D25"), () => {
                void handleSaveMode(worldUuid, mode);
            });
            return null;
        }
        finally {
            setPending(null);
        }
    };
    const handleConfirmRestart = async () => {
        const target = restartTarget;
        if (!target)
            return;
        const savedMode = normalizeRuntimeMode(target.world.runtimeMode);
        if (target.mode !== savedMode) {
            const saved = await handleSaveMode(target.world.uuid, target.mode);
            if (!saved) {
                throw new Error(tr("\u4FDD\u5B58\u8FD0\u884C\u6A21\u5F0F\u5931\u8D25\uFF0C\u672A\u63D0\u4EA4\u91CD\u542F\u4EFB\u52A1"));
            }
        }
        try {
            const response = await submitWorldAction(target.world.uuid, 'restart');
            setJobNotice({
                jobId: response.jobId,
                label: trTpl("\u91CD\u542F\u4E16\u754C {0}", target.world.name || target.world.uuid),
            });
            message.success(trTpl("\u5DF2\u63D0\u4EA4\u91CD\u542F\u4EFB\u52A1{0}", response.jobId ? ` #${response.jobId}` : ''));
            setRestartTarget(null);
            invalidateLuaJit();
            void queryClient.invalidateQueries({ queryKey: worldKeys.all });
            void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
        }
        catch (error) {
            const info = describeLuaJitError(error, tr("\u91CD\u542F\u4E16\u754C\u5931\u8D25"));
            message.error(info.message);
            throw error;
        }
    };
    const handleUploadSubmit = async () => {
        const origin = uploadFiles[0]?.originFileObj as File | undefined;
        if (!origin) {
            message.warning(tr("\u8BF7\u9009\u62E9 ZIP \u5B89\u88C5\u5305"));
            return;
        }
        setUploading(true);
        setUploadError(null);
        setUploadedRelease(null);
        try {
            const release = await uploadLuaJitPackage(origin);
            setUploadedRelease(release);
            setUploadFiles([]);
            message.success(trTpl("\u4E0A\u4F20\u5E76\u6821\u9A8C\u6210\u529F\uFF1A{0}", release.version || shaShort(release.id)));
            invalidateLuaJit();
        }
        catch (error) {
            const info = describeLuaJitError(error, tr("\u4E0A\u4F20\u5B89\u88C5\u5305\u5931\u8D25"));
            const suffix = info.requestId ? `（Request ID: ${info.requestId}）` : '';
            setUploadError(`${info.message}${suffix}`);
            message.error(info.message);
        }
        finally {
            setUploading(false);
        }
    };
    const handleUrlSubmit = async (values: {
        url?: string;
        sha256?: string;
    }) => {
        const url = (values.url ?? '').trim();
        const sha = (values.sha256 ?? '').trim().toLowerCase();
        if (!HTTPS_PATTERN.test(url)) {
            message.error(tr("\u4E0B\u8F7D\u5730\u5740\u5FC5\u987B\u4E3A HTTPS"));
            return;
        }
        if (!SHA_PATTERN.test(sha)) {
            message.error(tr("SHA-256 \u5FC5\u987B\u4E3A 64 \u4F4D\u5341\u516D\u8FDB\u5236"));
            return;
        }
        setPending('url');
        setActionError(null);
        try {
            const response = await downloadLuaJitRelease(url, sha);
            urlForm.resetFields();
            handleJobAccepted(response, tr("\u4E0B\u8F7D\u5E76\u7F13\u5B58\u5B89\u88C5\u5305"));
        }
        catch (error) {
            handleActionError(error, tr("\u63D0\u4EA4\u4E0B\u8F7D\u4EFB\u52A1\u5931\u8D25"), () => {
                void handleUrlSubmit({ url, sha256: sha });
            });
        }
        finally {
            setPending(null);
        }
    };
    const handleCopySha = async (sha: string) => {
        try {
            await navigator.clipboard.writeText(sha);
            message.success(tr("\u5DF2\u590D\u5236 SHA-256"));
        }
        catch {
            message.error(tr("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u590D\u5236"));
        }
    };
    useEffect(() => {
        installRef.current = (releaseId: string) => {
            void submitInstall(releaseId);
        };
    });
    useEffect(() => subscribe('job', (data) => {
        const job = parseJob(data);
        void queryClient.invalidateQueries({ queryKey: luajitKeys.all });
        void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
        if (!job)
            return;
        const relevant = job.kind.startsWith('luajit.')
            || job.kind.startsWith('world.')
            || job.kind.startsWith('room.');
        if (relevant) {
            void queryClient.invalidateQueries({ queryKey: worldKeys.all });
        }
        const chain = pendingChainRef.current;
        if (chain && job.id === chain.jobId) {
            if (job.status === 'succeeded') {
                pendingChainRef.current = null;
                installRef.current(chain.releaseId);
            }
            else if (job.status === 'failed'
                || job.status === 'cancelled'
                || job.status === 'interrupted') {
                pendingChainRef.current = null;
                message.error(trTpl("\u4E0B\u8F7D\u4EFB\u52A1 #{0} \u672A\u6210\u529F{1}\uFF0C\u5DF2\u53D6\u6D88\u81EA\u52A8\u5B89\u88C5", job.id, job.error ? `：${job.error}` : ''));
            }
        }
    }), [subscribe, queryClient]);
    const warningText = upstreamWarning || status?.warning || catalog?.warning || '';
    const upstreamFailed = Boolean(upstreamWarning)
        || /上游/.test(status?.warning ?? '')
        || /上游/.test(catalog?.warning ?? '');
    const releaseColumns: TableColumnsType<LuaJitRelease> = [
        {
            title: tr("\u7248\u672C"),
            key: 'version',
            render: (_value, release) => (<div className={styles.releaseMeta}>
                    <Space size={6} wrap>
                        <Typography.Text strong>{release.version || tr("\u672A\u77E5\u7248\u672C")}</Typography.Text>
                        {release.id === recommendedRelease?.id ? <Tag color="gold">{tr("\u63A8\u8350")}</Tag> : null}
                        {release.id === installedReleaseId && (status?.installed || status?.needsRepair) ? (<Tag color="green">{tr("\u5F53\u524D\u5B89\u88C5")}</Tag>) : null}
                    </Space>
                    <span className={styles.releaseUuid}>{release.os || 'linux'} / {release.arch || 'amd64'}</span>
                </div>),
        },
        {
            title: tr("\u6E20\u9053"),
            key: 'channel',
            width: 130,
            render: (_value, release) => (<Tag color={channelColor(release.channel)}>{channelLabel(release.channel)}</Tag>),
        },
        {
            title: 'revision',
            dataIndex: 'revision',
            key: 'revision',
            width: 160,
            render: (value: string) => value || '—',
        },
        {
            title: tr("\u5927\u5C0F"),
            dataIndex: 'size',
            key: 'size',
            width: 110,
            render: (value: number) => formatBytes(value),
        },
        {
            title: 'SHA-256',
            key: 'sha256',
            render: (_value, release) => {
                const sha = release.sha256 || release.id;
                return (<span className={styles.shaCell}>
                        <Tooltip title={sha}>
                            <span>{shaShort(sha)}</span>
                        </Tooltip>
                        <Button size="small" type="text" icon={<CopyOutlined />} aria-label={tr("\u590D\u5236 SHA-256")} disabled={!sha} onClick={() => void handleCopySha(sha)}/>
                    </span>);
            },
        },
        {
            title: tr("\u7F13\u5B58\u72B6\u6001"),
            key: 'cache',
            width: 120,
            render: (_value, release) => {
                const state = releaseCacheState(release);
                return <Tag color={releaseCacheColor(state)}>{releaseCacheLabel(state)}</Tag>;
            },
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 140,
            render: (_value, release) => {
                const needsDownload = needsDownloadFirst(release);
                const isCurrent = release.id === installedReleaseId;
                const rowBusy = pending === `install:${release.id}` || pending === `download:${release.id}`;
                return (<Button size="small" type="primary" icon={needsDownload ? <DownloadOutlined /> : undefined} disabled={!supported || busy} loading={rowBusy} onClick={() => handleInstallRow(release)}>
                        {needsDownload ? tr("\u4E0B\u8F7D\u5E76\u5B89\u88C5") : isCurrent ? tr("\u91CD\u65B0\u5B89\u88C5") : tr("\u5B89\u88C5")}
                    </Button>);
            },
        },
    ];
    const renderWorldModeCard = (world: World) => {
        const savedMode = normalizeRuntimeMode(world.runtimeMode);
        const selectedMode = modeDrafts[world.uuid] ?? savedMode;
        const result = modeResults[world.uuid];
        const actualMode = result?.actualMode ?? world.actualMode ?? null;
        const lastRuntimeMode = result?.lastRuntimeMode || world.lastRuntimeMode;
        const dirty = selectedMode !== savedMode;
        const needsRestart = world.running && (dirty
            || Boolean(result?.restartRequired)
            || (actualMode !== null && actualMode !== selectedMode));
        const savingMode = pending === `mode:${world.uuid}`;
        return (<Card key={world.uuid} size="small" className={`${styles.worldCard} ${world.uuid === focusWorld ? styles.worldCardFocused : ''}`}>
                <div className={styles.worldHead}>
                    <div>
                        <div className={styles.worldName}>{world.name || world.uuid}</div>
                        <div className={styles.worldUuid}>{world.uuid}</div>
                    </div>
                    <Space size={6}>
                        {world.uuid === focusWorld ? <Tag color="blue">{tr("\u5F53\u524D\u4E16\u754C")}</Tag> : null}
                        <StatusPill status={world.running ? 'running' : 'stopped'}>
                            {world.running ? tr("\u8FD0\u884C\u4E2D") : tr("\u5DF2\u505C\u6B62")}
                        </StatusPill>
                    </Space>
                </div>
                <Segmented block options={MODE_OPTIONS.map((option) => ({ label: option.label, value: option.value }))} value={selectedMode} disabled={!supported || busy} onChange={(value) => {
                const next = normalizeRuntimeMode(String(value));
                setModeDrafts((prev) => ({ ...prev, [world.uuid]: next }));
            }}/>
                <div className={styles.modeMeta}>
                    <span>{tr("\u5DF2\u4FDD\u5B58\uFF1A")}<Tag color={runtimeModeColor(savedMode)}>{runtimeModeLabel(savedMode)}</Tag>
                    </span>
                    <span>{tr("\u5B9E\u9645\u6A21\u5F0F\uFF1A")}{actualMode ? (<Tag color={runtimeModeColor(actualMode)}>{runtimeModeLabel(actualMode)}</Tag>) : (<Tag>{world.running ? tr("\u672A\u77E5") : tr("\u672A\u8FD0\u884C")}</Tag>)}
                    </span>
                    {lastRuntimeMode ? (<span>{tr("\u4E0A\u6B21\u6210\u529F\u6A21\u5F0F\uFF1A")}{runtimeModeLabel(lastRuntimeMode)}</span>) : null}
                </div>
                {result?.restartRequired ? (<Alert type="warning" showIcon title={tr("\u9700\u8981\u91CD\u542F\u6B64\u4E16\u754C\u624D\u80FD\u5207\u6362\u5B9E\u9645\u8FD0\u884C\u6A21\u5F0F")}/>) : null}
                {!world.running ? (<div className={styles.modeHint}>{tr("\u4FDD\u5B58\u540E\u5C06\u5728\u4E0B\u6B21\u542F\u52A8\u8BE5\u4E16\u754C\u65F6\u6309\u6240\u9009\u6A21\u5F0F\u751F\u6548\u3002")}</div>) : null}
                {dirty ? (<div className={styles.modeHint}>{tr("\u5F53\u524D\u9009\u62E9\u4E0E\u5DF2\u4FDD\u5B58\u6A21\u5F0F\u4E0D\u540C\uFF0C\u4FDD\u5B58\u540E\u8BB0\u5F55\u4E3A\u671F\u671B\u6A21\u5F0F\u3002")}</div>) : null}
                <div className={styles.modeActions}>
                    <Button size="small" type="primary" disabled={!supported || !dirty || busy} loading={savingMode} onClick={() => void handleSaveMode(world.uuid, selectedMode)}>{tr("\u4FDD\u5B58\u6A21\u5F0F")}</Button>
                    {needsRestart ? (<Button size="small" icon={<PlayCircleOutlined />} disabled={!supported || busy} onClick={() => setRestartTarget({ world, mode: selectedMode })}>{tr("\u66F4\u6539\u65B9\u5F0F\u5E76\u91CD\u542F\u6B64\u4E16\u754C")}</Button>) : null}
                </div>
            </Card>);
    };
    const headerActions = (<Space wrap>
            <Button icon={<ReloadOutlined />} loading={pending === 'refresh'} disabled={busy} onClick={() => void handleRefreshLocal()}>{tr("\u5237\u65B0\u672C\u5730\u76EE\u5F55")}</Button>
            <Space orientation="vertical" size={2}>
                <Button icon={<CloudDownloadOutlined />} loading={pending === 'upstream'} disabled={busy} onClick={() => void handleCheckUpstream()}>{tr("\u68C0\u67E5\u4E0A\u6E38\u66F4\u65B0")}</Button>
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>{tr("\u4EC5\u624B\u52A8\u68C0\u67E5\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u4E0B\u8F7D\u6216\u5B89\u88C5")}</Typography.Text>
            </Space>
        </Space>);
    return (<div className={styles.page}>
            <PageHeader title={tr("LuaJIT \u7BA1\u7406")} description={tr("\u5B89\u88C5\u548C\u66F4\u65B0 Don't Starve Together \u7684 LuaJIT2 \u8FD0\u884C\u65F6\uFF0C\u5E76\u6309\u4E16\u754C\u9009\u62E9\u8FD0\u884C\u6A21\u5F0F\u3002")} actions={headerActions}/>

            {actionError ? (<Alert type="error" showIcon closable onClose={() => setActionError(null)} title={actionError.title} description={(<Space orientation="vertical" size={4}>
                            <span>{actionError.message}</span>
                            {actionError.requestId ? (<Typography.Text type="secondary">
                                    Request ID:{' '}
                                    <Typography.Text code copyable={{ text: actionError.requestId }}>
                                        {actionError.requestId}
                                    </Typography.Text>
                                </Typography.Text>) : null}
                        </Space>)} action={actionError.showJobs ? (<Button size="small" onClick={() => setJobDrawerOpen(true)}>{tr("\u67E5\u770B\u4EFB\u52A1")}</Button>) : undefined}/>) : null}

            {jobNotice ? (<Alert type="info" showIcon title={trTpl("\u5DF2\u63D0\u4EA4\u4EFB\u52A1{0}\uFF1A{1}", jobNotice.jobId ? ` #${jobNotice.jobId}` : '', jobNotice.label)} description={(<Space size={8} wrap>
                            <span>{tr("\u4EFB\u52A1\u5728\u540E\u53F0\u6267\u884C\uFF0C\u5B8C\u6210\u540E\u72B6\u6001\u4F1A\u81EA\u52A8\u5237\u65B0\uFF1B\u53EF\u5728\u4EFB\u52A1\u62BD\u5C49\u67E5\u770B\u9636\u6BB5\u8FDB\u5EA6\u3002")}</span>
                            <Button size="small" onClick={() => setJobDrawerOpen(true)}>{tr("\u67E5\u770B\u4EFB\u52A1")}</Button>
                        </Space>)}/>) : null}

            <Card title={tr("\u5B89\u88C5\u72B6\u6001")} className={styles.stack}>
                {catalogQuery.isLoading && statusQuery.isLoading ? (<StateView status="loading" rows={4} compact/>) : catalogQuery.isError || statusQuery.isError ? (<StateView status="error" title={tr("\u8BFB\u53D6 LuaJIT \u72B6\u6001\u5931\u8D25")} description={describeLuaJitError(catalogQuery.error ?? statusQuery.error, tr("\u65E0\u6CD5\u8BFB\u53D6 LuaJIT \u72B6\u6001")).message} requestId={describeLuaJitError(catalogQuery.error ?? statusQuery.error, tr("\u65E0\u6CD5\u8BFB\u53D6 LuaJIT \u72B6\u6001")).requestId} onRetry={() => {
                void catalogQuery.refetch();
                void statusQuery.refetch();
            }}/>) : (<div className={styles.stack}>
                        <Space wrap className={styles.inlineMeta}>
                            <Typography.Text strong>{tr("\u76EE\u6807 / \u5B89\u88C5\uFF1A")}</Typography.Text>
                            <Select style={{ minWidth: 220 }} value={installation?.id ?? 'default'} disabled={installations.length <= 1 || busy} onChange={setInstallationId} options={installations.length > 0
                ? installations.map((item) => ({
                    value: item.id,
                    label: `${item.name || item.id}（${item.id}）`,
                }))
                : [{ value: 'default', label: tr("\u672C\u673A / \u9ED8\u8BA4\u5B89\u88C5") }]}/>
                            <Tag color={supported ? 'green' : 'red'}>
                                {supported ? tr("\u5728\u7EBF \u00B7 \u652F\u6301") : tr("\u4E0D\u652F\u6301")}
                            </Tag>
                            {installation?.layoutRoot ? (<Typography.Text type="secondary" className={styles.worldUuid}>{tr("\u5B89\u88C5\u76EE\u5F55\uFF1A")}{installation.layoutRoot}
                                </Typography.Text>) : null}
                        </Space>

                        {!supported ? (<Alert type="error" showIcon title={tr("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301 LuaJIT2")} description={(<Space orientation="vertical" size={4}>
                                        {supportReason ? <span>{tr("\u539F\u56E0\uFF1A")}{supportReason}</span> : null}
                                        <span>{SUPPORT_REQUIREMENTS}</span>
                                    </Space>)}/>) : null}

                        <Space wrap>
                            {status?.installed && !status.needsRepair ? (<StatusPill status="success">{tr("\u5DF2\u5B89\u88C5")}</StatusPill>) : null}
                            {status?.needsRepair ? (<StatusPill status="warning">{tr("\u9700\u8981\u4FEE\u590D")}</StatusPill>) : null}
                            {!status?.installed && !status?.needsRepair ? (<StatusPill status="stopped">{tr("\u672A\u5B89\u88C5")}</StatusPill>) : null}
                            {status?.updateAvailable ? (<Tag color="gold">{tr("\u53EF\u66F4\u65B0")}{status.latestVersion ? ` → ${status.latestVersion}` : ''}
                                </Tag>) : null}
                            {status?.gameRunning ? (<StatusPill status="running">{tr("\u4E16\u754C\u8FD0\u884C\u4E2D")}</StatusPill>) : null}
                        </Space>

                        {status?.installed ? (<Space wrap className={styles.inlineMeta}>
                                <span>{tr("\u5DF2\u5B89\u88C5\u7248\u672C\uFF1A")}<Typography.Text strong>{status.version || tr("\u672A\u77E5")}</Typography.Text>
                                </span>
                                <span>revision：{status.revision || '—'}</span>
                                <span>{tr("\u6E20\u9053\uFF1A")}<Tag color={channelColor(status.channel)}>
                                        {channelLabel(status.channel)}
                                    </Tag>
                                </span>
                                {status.packageVersion ? (<span>{tr("\u5305\u7248\u672C\uFF1A")}{status.packageVersion}</span>) : null}
                                {status.canEnable ? <Tag color="green">{tr("\u53EF\u542F\u7528")}</Tag> : <Tag color="red">{tr("\u4E0D\u53EF\u542F\u7528")}</Tag>}
                                {status.installedReleaseId ? (<Typography.Text type="secondary" className={styles.worldUuid}>
                                        Release：{shaShort(status.installedReleaseId)}
                                    </Typography.Text>) : null}
                            </Space>) : null}

                        {status?.needsRepair ? (<Alert type="warning" showIcon title={tr("\u542F\u52A8\u5165\u53E3\u5DF2\u88AB\u6E38\u620F\u66F4\u65B0\u8986\u76D6\uFF0C\u8BF7\u4FEE\u590D")} description={tr("\u8BF7\u70B9\u51FB\u201C\u4FEE\u590D/\u91CD\u88C5\u5F53\u524D\u7248\u672C\u201D\u91CD\u65B0\u5199\u5165\u6258\u7BA1\u542F\u52A8\u5165\u53E3\u4E0E LuaJIT2 \u6587\u4EF6\u3002")}/>) : null}

                        {status?.gameRunning ? (<Alert type="warning" showIcon title={tr("\u68C0\u6D4B\u5230\u4E16\u754C\u6B63\u5728\u8FD0\u884C")} description={tr("\u5B89\u88C5\u3001\u5378\u8F7D\u4E0E\u56DE\u6EDA\u524D\u9700\u8981\u5148\u505C\u6B62\u6B63\u5728\u8FD0\u884C\u7684\u4E16\u754C\uFF1B\u4E5F\u53EF\u5728\u64CD\u4F5C\u88AB\u963B\u6B62\u65F6\u6309\u63D0\u793A\u505C\u6B62\u5168\u90E8\u4E16\u754C\uFF0C\u672C\u9875\u4E0D\u4F1A\u81EA\u52A8\u505C\u670D\u3002")}/>) : null}

                        {status && status.issues.length > 0 ? (<Alert type="warning" showIcon title={tr("\u68C0\u6D4B\u5230\u5B89\u88C5\u95EE\u9898")} description={(<ul className={styles.worldList}>
                                        {status.issues.map((issue) => (<li key={issue}>{issue}</li>))}
                                    </ul>)}/>) : null}

                        {warningText ? (<Alert type={upstreamFailed ? 'warning' : 'info'} showIcon title={upstreamFailed ? tr("\u68C0\u67E5\u4E0A\u6E38\u66F4\u65B0\u5931\u8D25") : tr("\u63D0\u793A")} description={(<Space orientation="vertical" size={4}>
                                        <span>{warningText}</span>
                                        {upstreamFailed ? (<span>{tr("\u5DF2\u4FDD\u7559\u672C\u5730\u7F13\u5B58\u4E0E\u5185\u7F6E\u5305\uFF0C\u53EF\u7EE7\u7EED\u5B89\u88C5\u3002")}{UPSTREAM_ACCESS_HINT}
                                            </span>) : null}
                                    </Space>)}/>) : null}

                        {worlds.length > 0 ? (<div className={styles.modeMeta}>
                                {worlds.map((world) => {
                    const saved = normalizeRuntimeMode(world.runtimeMode);
                    const result = modeResults[world.uuid];
                    const actual = result?.actualMode ?? world.actualMode ?? null;
                    return (<span key={world.uuid}>
                                            {world.name || world.uuid}{tr("\uFF1A\u5DF2\u4FDD\u5B58")}{runtimeModeLabel(saved)}
                                            {' / '}{tr("\u5B9E\u9645")}{actual ? runtimeModeLabel(actual) : (world.running ? tr("\u672A\u77E5") : tr("\u672A\u8FD0\u884C"))}
                                        </span>);
                })}
                            </div>) : null}

                        <div className={styles.actionsRow}>
                            <Button type="primary" icon={<DownloadOutlined />} disabled={!supported || !recommendedRelease || busy} loading={Boolean(recommendedRelease) && (pending === `install:${recommendedRelease?.id}` || pending === `download:${recommendedRelease?.id}`)} onClick={() => {
                if (recommendedRelease)
                    handleInstallRow(recommendedRelease);
            }}>{tr("\u5B89\u88C5\u63A8\u8350\u7248\u672C")}{recommendedRelease?.version ? ` ${recommendedRelease.version}` : ''}
                            </Button>
                            {status?.updateAvailable && latestRelease ? (<Button type="primary" ghost icon={<DownloadOutlined />} disabled={!supported || busy} loading={pending === `install:${latestRelease.id}` || pending === `download:${latestRelease.id}`} onClick={() => handleInstallRow(latestRelease)}>{tr("\u5B89\u88C5\u65B0\u7248\u672C")}{status.latestVersion}
                                </Button>) : null}
                            <Button icon={<ToolOutlined />} disabled={!supported || !status?.installedReleaseId || busy} loading={Boolean(status?.installedReleaseId) && pending === `install:${status?.installedReleaseId}`} onClick={() => {
                if (status?.installedReleaseId)
                    void submitInstall(status.installedReleaseId);
            }}>{tr("\u4FEE\u590D/\u91CD\u88C5\u5F53\u524D\u7248\u672C")}</Button>
                            <Tooltip title={canRollback ? tr("\u91CD\u65B0\u5B89\u88C5\u4E0A\u4E00\u53EF\u7528\u7F13\u5B58\u7248\u672C") : tr("\u6CA1\u6709\u53EF\u56DE\u6EDA\u7684\u5386\u53F2\u7F13\u5B58\u7248\u672C")}>
                                <span>
                                    <Button icon={<RollbackOutlined />} disabled={!supported || !canRollback || busy} loading={pending === 'rollback'} onClick={() => void handleRollback()}>{tr("\u56DE\u6EDA\u5230\u4E0A\u4E00\u7248\u672C")}</Button>
                                </span>
                            </Tooltip>
                            <Button danger icon={<DeleteOutlined />} disabled={!supported || !(status?.installed || status?.needsRepair) || busy} loading={pending === 'uninstall'} onClick={() => setUninstallOpen(true)}>{tr("\u5378\u8F7D\u5E76\u6062\u590D\u539F\u7248")}</Button>
                        </div>
                    </div>)}
            </Card>

            <Card title={tr("\u7248\u672C\u5217\u8868")}>
                <div className={styles.stack}>
                    <Alert type="info" showIcon title={tr("\u6E20\u9053\u8BF4\u660E")} description={(<Space orientation="vertical" size={2}>
                                <span>{channelDescription('compatibility')}</span>
                                <span>{channelDescription('upstream')}</span>
                            </Space>)}/>
                    {catalogQuery.isLoading ? (<StateView status="loading" compact rows={4}/>) : catalogQuery.isError ? (<StateView status="error" title={tr("\u8BFB\u53D6\u7248\u672C\u76EE\u5F55\u5931\u8D25")} description={describeLuaJitError(catalogQuery.error, tr("\u65E0\u6CD5\u8BFB\u53D6\u7248\u672C\u76EE\u5F55")).message} requestId={describeLuaJitError(catalogQuery.error, tr("\u65E0\u6CD5\u8BFB\u53D6\u7248\u672C\u76EE\u5F55")).requestId} onRetry={() => void catalogQuery.refetch()}/>) : releases.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u53EF\u7528\u7248\u672C")} description={tr("\u53EF\u5C1D\u8BD5\u68C0\u67E5\u4E0A\u6E38\u66F4\u65B0\u3001\u5237\u65B0\u672C\u5730\u76EE\u5F55\uFF0C\u6216\u5728\u9AD8\u7EA7\u64CD\u4F5C\u4E2D\u4E0A\u4F20 ZIP / \u901A\u8FC7 URL \u4E0B\u8F7D\u5B89\u88C5\u5305\u3002")}/>) : (<DataTable<LuaJitRelease> rowKey="id" columns={releaseColumns} dataSource={releases} pagination={false}/>)}
                </div>
            </Card>

            <Card title={tr("\u9AD8\u7EA7\u64CD\u4F5C")}>
                <Collapse items={[
            {
                key: 'upload',
                label: tr("\u4E0A\u4F20 ZIP \u5230\u7F13\u5B58"),
                children: (<div className={styles.stack}>
                                    <Typography.Text type="secondary">{tr("\u4E0A\u4F20 ZIP \u4EC5\u6821\u9A8C\u5F52\u6863/ELF/\u7248\u672C\u5E76\u5199\u5165\u672C\u5730\u7F13\u5B58\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u5B89\u88C5\uFF1B\u7F13\u5B58\u6210\u529F\u540E\u53EF\u70B9\u51FB\u201C\u5B89\u88C5\u6B64\u7248\u672C\u201D\u3002")}</Typography.Text>
                                    <Form layout="vertical" className={styles.advancedForm} onFinish={() => void handleUploadSubmit()}>
                                        <Form.Item label={tr("ZIP \u5B89\u88C5\u5305")} required>
                                            <Upload accept=".zip" maxCount={1} fileList={uploadFiles} beforeUpload={(file) => {
                        setUploadFiles([{
                                uid: file.uid,
                                name: file.name,
                                size: file.size,
                                type: file.type,
                                status: 'done',
                                originFileObj: file,
                            }]);
                        setUploadError(null);
                        setUploadedRelease(null);
                        return false;
                    }} onRemove={() => {
                        setUploadFiles([]);
                        setUploadError(null);
                    }}>
                                                <Button icon={<UploadOutlined />}>{tr("\u9009\u62E9 ZIP \u6587\u4EF6")}</Button>
                                            </Upload>
                                        </Form.Item>
                                        <Button type="primary" htmlType="submit" loading={uploading} disabled={uploadFiles.length === 0 || uploading}>{tr("\u4E0A\u4F20\u5E76\u6821\u9A8C")}</Button>
                                    </Form>
                                    {uploadedRelease ? (<Alert type="success" showIcon title={trTpl("\u5DF2\u5199\u5165\u7F13\u5B58\uFF1A{0}", uploadedRelease.version || shaShort(uploadedRelease.id))} description={(<Space orientation="vertical" size={6}>
                                                    <span>SHA-256：{uploadedRelease.sha256 || uploadedRelease.id}</span>
                                                    <Space wrap>
                                                        <Tag color={channelColor(uploadedRelease.channel)}>
                                                            {channelLabel(uploadedRelease.channel)}
                                                        </Tag>
                                                        <span>{tr("\u5927\u5C0F\uFF1A")}{formatBytes(uploadedRelease.size)}</span>
                                                        <Button size="small" type="primary" disabled={!supported || busy} loading={pending === `install:${uploadedRelease.id}`} onClick={() => void submitInstall(uploadedRelease.id)}>{tr("\u5B89\u88C5\u6B64\u7248\u672C")}</Button>
                                                    </Space>
                                                </Space>)}/>) : null}
                                    {uploadError ? (<Alert type="error" showIcon title={tr("\u4E0A\u4F20/\u6821\u9A8C\u5931\u8D25")} description={uploadError}/>) : null}
                                </div>),
            },
            {
                key: 'url',
                label: tr("\u7531\u8282\u70B9\u4E0B\u8F7D URL + SHA-256"),
                children: (<div className={styles.stack}>
                                    <Typography.Text type="secondary">{tr("\u4EC5\u63A5\u53D7 HTTPS \u5730\u5740\u4E0E 64 \u4F4D SHA-256\uFF1B\u7531\u5F53\u524D\u8282\u70B9\u4E0B\u8F7D\u5E76\u6821\u9A8C\u540E\u5199\u5165\u7F13\u5B58\uFF0C\u4EFB\u52A1\u5B8C\u6210\u540E\u53EF\u5728\u7248\u672C\u5217\u8868\u4E2D\u5B89\u88C5\u3002\u7528\u6237 URL \u4E0D\u8D70 GitHub \u4EE3\u7406\u3002")}</Typography.Text>
                                    <Form form={urlForm} layout="vertical" className={styles.advancedForm} onFinish={(values) => void handleUrlSubmit(values)}>
                                        <Form.Item name="url" label={tr("HTTPS \u4E0B\u8F7D\u5730\u5740")} rules={[
                        { required: true, message: tr("\u8BF7\u8F93\u5165\u4E0B\u8F7D\u5730\u5740") },
                        { pattern: HTTPS_PATTERN, message: tr("\u4EC5\u652F\u6301 HTTPS \u5730\u5740") },
                    ]}>
                                            <Input placeholder="https://example.com/luajit2.zip"/>
                                        </Form.Item>
                                        <Form.Item name="sha256" label={tr("SHA-256\uFF0864 \u4F4D\u5341\u516D\u8FDB\u5236\uFF09")} rules={[
                        { required: true, message: tr("\u8BF7\u8F93\u5165 SHA-256") },
                        { pattern: SHA_PATTERN, message: tr("SHA-256 \u5FC5\u987B\u4E3A 64 \u4F4D\u5341\u516D\u8FDB\u5236") },
                    ]}>
                                            <Input placeholder={tr("64 \u4F4D SHA-256")} maxLength={64}/>
                                        </Form.Item>
                                        <Button type="primary" htmlType="submit" icon={<DownloadOutlined />} loading={pending === 'url'} disabled={busy}>{tr("\u4E0B\u8F7D\u5E76\u7F13\u5B58")}</Button>
                                    </Form>
                                </div>),
            },
            {
                key: 'cache',
                label: tr("\u7F13\u5B58\u76EE\u5F55\u4E0E\u5B89\u88C5\u4FE1\u606F"),
                children: (<div className={styles.stack}>
                                    <ul className={styles.worldList}>
                                        <li>{tr("\u76EE\u6807\u5B89\u88C5\uFF1A")}{installation?.name || tr("\u9ED8\u8BA4\u5B89\u88C5")}（{installation?.id || 'default'}）</li>
                                        <li>{tr("\u5B89\u88C5\u76EE\u5F55\uFF1A")}{installation?.layoutRoot || tr("\u540E\u7AEF\u672A\u8FD4\u56DE")}</li>
                                        <li>{tr("\u4E0A\u6E38\u68C0\u67E5\u65F6\u95F4\uFF1A")}{catalog?.upstreamCheckedAt || tr("\u5C1A\u672A\u68C0\u67E5")}
                                            {status?.lastCheckedAt ? trTpl("\uFF1B\u72B6\u6001\u8BFB\u53D6\u65F6\u95F4\uFF1A{0}", status.lastCheckedAt) : ''}
                                        </li>
                                        <li>{tr("\u7F13\u5B58\u76EE\u5F55\u7531\u540E\u7AEF DST_ADMIN_LUAJIT_RELEASE_DIR \u6216\u6570\u636E\u76EE\u5F55\u4E0B luajit-releases \u7BA1\u7406\u3002")}</li>
                                    </ul>
                                    <Typography.Text type="secondary">{tr("\u4EFB\u52A1\u9636\u6BB5\uFF1A")}{['prepare', 'download', 'verify', 'install', 'inspect', 'done']
                        .map((stage) => jobStageLabel(stage))
                        .join(' → ')}
                                    </Typography.Text>
                                </div>),
            },
        ]}/>
            </Card>

            <Card title={tr("\u4E16\u754C\u8FD0\u884C\u6A21\u5F0F")}>
                <div className={styles.stack}>
                    <Alert type="info" showIcon title={tr("LuaJIT \u5DF2\u5B89\u88C5\u4E0D\u8868\u793A\u5F53\u524D\u4E16\u754C\u6B63\u5728\u4F7F\u7528 LuaJIT")} description={tr("\u6BCF\u4E2A\u4E16\u754C\u53EF\u72EC\u7ACB\u9009\u62E9\u539F\u7248 Game Lua\u3001LuaJIT \u6216\u5B9E\u9A8C\u6027\u5206\u4EE3 GC (arena-gc)\u3002\u4FDD\u5B58\u6A21\u5F0F\u53EA\u8BB0\u5F55\u671F\u671B\u503C\uFF0C\u4E0D\u56FA\u5B9A\u5B89\u88C5\u5305\u7248\u672C\uFF1B\u6B63\u5728\u8FD0\u884C\u7684\u4E16\u754C\u9700\u8981\u91CD\u542F\u624D\u4F1A\u5207\u6362\u5B9E\u9645\u6A21\u5F0F\u3002")}/>
                    {!supported ? (<Alert type="warning" showIcon title={tr("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u5207\u6362 LuaJIT \u8FD0\u884C\u6A21\u5F0F")} description={supportReason || SUPPORT_REQUIREMENTS}/>) : null}
                    {worldsQuery.isLoading ? (<StateView status="loading" compact rows={3}/>) : worldsQuery.isError ? (<StateView status="error" title={tr("\u8BFB\u53D6\u4E16\u754C\u5217\u8868\u5931\u8D25")} description={describeLuaJitError(worldsQuery.error, tr("\u65E0\u6CD5\u8BFB\u53D6\u4E16\u754C\u5217\u8868")).message} requestId={describeLuaJitError(worldsQuery.error, tr("\u65E0\u6CD5\u8BFB\u53D6\u4E16\u754C\u5217\u8868")).requestId} onRetry={() => void worldsQuery.refetch()}/>) : worlds.length === 0 ? (<StateView status="empty" title={tr("\u6682\u65E0\u4E16\u754C")} description={tr("\u521B\u5EFA\u4E16\u754C\u540E\u53EF\u4E3A\u6BCF\u4E2A\u4E16\u754C\u9009\u62E9\u8FD0\u884C\u6A21\u5F0F\u3002")}/>) : (<div className={styles.modeGrid}>
                            {worlds.map((world) => renderWorldModeCard(world))}
                        </div>)}
                </div>
            </Card>

            <ConfirmAction open={uninstallOpen} risk="high" title={tr("\u5378\u8F7D\u5E76\u6062\u590D\u539F\u7248\u542F\u52A8\u5165\u53E3")} confirmText={tr("\u5378\u8F7D")} okText={tr("\u5378\u8F7D\u5E76\u6062\u590D\u539F\u7248")} cancelText={tr("\u53D6\u6D88")} description={tr("\u5C06\u5220\u9664 LuaJIT2 mod \u76EE\u5F55\u3001marker \u4E0E\u6CE8\u5165\u6587\u4EF6\uFF0C\u5E76\u6062\u590D\u539F\u7248\u542F\u52A8\u5165\u53E3\u3002\u6B63\u5728\u8FD0\u884C\u7684\u4E16\u754C\u9700\u5148\u505C\u6B62\u3002")} impact={tr("\u5378\u8F7D\u540E\u4E16\u754C\u5C06\u4EE5\u539F\u7248 Game Lua \u542F\u52A8\uFF1B\u5DF2\u4FDD\u5B58\u7684 LuaJIT \u6A21\u5F0F\u4E0D\u4F1A\u81EA\u52A8\u751F\u6548\uFF0C\u9700\u8981\u91CD\u65B0\u5B89\u88C5 LuaJIT2\u3002")} onCancel={() => {
            if (pending !== 'uninstall')
                setUninstallOpen(false);
        }} onConfirm={handleConfirmUninstall} onSuccess={() => setUninstallOpen(false)}/>

            <ConfirmAction open={restartTarget !== null} risk="medium" title={tr("\u66F4\u6539\u65B9\u5F0F\u5E76\u91CD\u542F\u6B64\u4E16\u754C")} okText={tr("\u4FDD\u5B58\u5E76\u91CD\u542F")} cancelText={tr("\u53D6\u6D88")} description={restartTarget
            ? trTpl("\u5C06\u628A\u4E16\u754C\u201C{0}\u201D\u7684\u6A21\u5F0F\u4FDD\u5B58\u4E3A {1}\uFF0C\u7136\u540E\u91CD\u542F\u8BE5\u4E16\u754C\u4EE5\u5207\u6362\u5B9E\u9645\u8FD0\u884C\u6A21\u5F0F\u3002", restartTarget.world.name || restartTarget.world.uuid, runtimeModeLabel(restartTarget.mode)) : ''} impact={tr("\u91CD\u542F\u4F1A\u4E2D\u65AD\u5F53\u524D\u4E16\u754C\u4E2D\u7684\u73A9\u5BB6\u4E0E\u8FDB\u884C\u4E2D\u7684\u6E38\u620F\u8FDB\u7A0B\uFF1B\u8BF7\u786E\u8BA4\u53EF\u4EE5\u7ACB\u5373\u91CD\u542F\u3002")} onCancel={() => setRestartTarget(null)} onConfirm={handleConfirmRestart}/>

            <Modal open={downloadTarget !== null} title={tr("\u4E0B\u8F7D\u5E76\u7F13\u5B58\u5B89\u88C5\u5305")} okText={tr("\u5F00\u59CB\u4E0B\u8F7D\u5E76\u5B89\u88C5")} cancelText={tr("\u53D6\u6D88")} confirmLoading={Boolean(pending && pending.startsWith('download:'))} okButtonProps={{ disabled: !supported || !downloadTarget?.sourceUrl }} onOk={() => void handleConfirmDownload()} onCancel={() => {
            if (!(pending && pending.startsWith('download:')))
                setDownloadTarget(null);
        }} destroyOnHidden>
                {downloadTarget ? (<Space orientation="vertical" size={12} style={{ width: '100%' }}>
                        <Typography.Text>{tr("\u8BE5\u7248\u672C\u5C1A\u672A\u7F13\u5B58\uFF0C\u786E\u8BA4\u540E\u5C06\u5206\u4E24\u6B65\u6267\u884C\uFF08\u5206\u522B\u5728\u4EFB\u52A1\u62BD\u5C49\u4E2D\u663E\u793A\u8FDB\u5EA6\uFF09\uFF1A")}</Typography.Text>
                        <ol className={styles.worldList}>
                            <li>{tr("\u7531\u5F53\u524D\u8282\u70B9\u4ECE\u6765\u6E90\u5730\u5740\u4E0B\u8F7D\u5E76\u6821\u9A8C SHA-256\uFF0C\u5199\u5165\u672C\u5730\u7F13\u5B58\uFF08\u4EFB\u52A1")}{luajitJobKindLabel('luajit.download')}）。</li>
                            <li>{tr("\u4E0B\u8F7D\u6210\u529F\u540E\u81EA\u52A8\u63D0\u4EA4\u5B89\u88C5\u4EFB\u52A1\uFF08\u4EFB\u52A1")}{luajitJobKindLabel('luajit.install')}）。</li>
                        </ol>
                        <ul className={styles.worldList}>
                            <li>{tr("\u7248\u672C\uFF1A")}{downloadTarget.version || tr("\u672A\u77E5")}</li>
                            <li>{tr("\u6E20\u9053\uFF1A")}<Tag color={channelColor(downloadTarget.channel)}>
                                    {channelLabel(downloadTarget.channel)}
                                </Tag>
                            </li>
                            <li>revision：{downloadTarget.revision || '—'}</li>
                            <li>{tr("\u5927\u5C0F\uFF1A")}{formatBytes(downloadTarget.size)}</li>
                            <li>SHA-256：{downloadTarget.sha256 || downloadTarget.id}</li>
                            <li>{tr("\u6765\u6E90\uFF1A\u8282\u70B9\u4E0B\u8F7D\uFF08")}{downloadTarget.sourceUrl}）</li>
                        </ul>
                        {!downloadTarget.sourceUrl ? (<Alert type="warning" showIcon title={tr("\u8BE5\u7248\u672C\u6CA1\u6709\u4E0B\u8F7D\u6765\u6E90\u5730\u5740")} description={tr("\u8BF7\u5728\u4E0A\u65B9\u9AD8\u7EA7\u64CD\u4F5C\u4E2D\u624B\u52A8\u4E0A\u4F20 ZIP \u5230\u7F13\u5B58\u540E\u518D\u5B89\u88C5\u3002")}/>) : null}
                    </Space>) : null}
            </Modal>

            <Modal open={runningConflict !== null} title={tr("\u6709\u4E16\u754C\u6B63\u5728\u8FD0\u884C")} onCancel={() => {
            if (pending !== 'stop-all') {
                setRunningConflict(null);
                setConflictStopped(false);
            }
        }} footer={[
            <Button key="cancel" disabled={pending === 'stop-all'} onClick={() => {
                    setRunningConflict(null);
                    setConflictStopped(false);
                }}>{tr("\u53D6\u6D88")}</Button>,
            conflictStopped ? (<Button key="retry" type="primary" disabled={busy} onClick={() => {
                    const retry = runningConflict?.retry;
                    setRunningConflict(null);
                    setConflictStopped(false);
                    retry?.();
                }}>{tr("\u91CD\u8BD5\u64CD\u4F5C")}</Button>) : (<Button key="stop" danger loading={pending === 'stop-all'} disabled={pending === 'stop-all'} onClick={() => void handleStopAllWorlds()}>{tr("\u505C\u6B62\u5168\u90E8\u4E16\u754C")}</Button>),
        ]}>
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    <Typography.Text>{tr("\u6267\u884C LuaJIT \u64CD\u4F5C\u524D\u9700\u8981\u5148\u505C\u6B62\u6240\u6709\u6B63\u5728\u8FD0\u884C\u7684\u4E16\u754C\uFF0C\u672C\u9875\u4E0D\u4F1A\u81EA\u52A8\u505C\u670D\u3002")}</Typography.Text>
                    {runningWorlds.length > 0 ? (<ul className={styles.worldList}>
                            {runningWorlds.map((world) => (<li key={world.uuid}>
                                    {world.name || world.uuid}（{world.uuid}）
                                </li>))}
                        </ul>) : (<Typography.Text type="secondary">{tr("\u5F53\u524D\u672A\u67E5\u8BE2\u5230\u8FD0\u884C\u4E2D\u7684\u4E16\u754C\uFF0C\u53EF\u80FD\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u53EF\u76F4\u63A5\u91CD\u8BD5\u64CD\u4F5C\u3002")}</Typography.Text>)}
                    {conflictStopped ? (<Alert type="success" showIcon title={tr("\u5DF2\u63D0\u4EA4\u505C\u6B62\u5168\u90E8\u4E16\u754C\u4EFB\u52A1")} description={tr("\u7B49\u5F85\u505C\u6B62\u4EFB\u52A1\u5B8C\u6210\u540E\u70B9\u51FB\u201C\u91CD\u8BD5\u64CD\u4F5C\u201D\uFF1B\u82E5\u4ECD\u88AB\u963B\u6B62\uFF0C\u8BF7\u91CD\u65B0\u70B9\u51FB\u64CD\u4F5C\u3002")}/>) : null}
                    {!conflictStopped && runningConflict?.retry ? (<Button size="small" disabled={busy} onClick={() => {
                const retry = runningConflict.retry;
                setRunningConflict(null);
                setConflictStopped(false);
                retry?.();
            }}>{tr("\u6211\u5DF2\u624B\u52A8\u505C\u6B62\uFF0C\u91CD\u8BD5\u64CD\u4F5C")}</Button>) : null}
                </Space>
            </Modal>

            <JobProgressDrawer open={jobDrawerOpen} onClose={() => setJobDrawerOpen(false)}/>
        </div>);
}
