import { tr } from "../../shared/i18n/tr.ts";
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Checkbox, Input, Space, Tag, Typography } from 'antd';
import { ClearOutlined, DownloadOutlined, PauseOutlined, CaretRightOutlined, ReloadOutlined, } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { message } from '../../lib/feedback';
import { appendCappedLines, appendLogLine, filterLogLines, formatBytes, formatRelativeTime, parseLogEventData, parseStreamErrorMessage, } from '../../entities/world/helpers';
import { fetchWorldLogs, worldKeys, worldLogDownloadUrl, worldLogStreamUrl, } from '../../entities/world/queries';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';
const MAX_LINES = 2000;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;
const MAX_ATTEMPTS_BACKOFF = 4;
type StreamState = 'connecting' | 'connected' | 'reconnecting';
const STREAM_LABELS: Record<StreamState, string> = {
    connecting: tr("\u8FDE\u63A5\u4E2D"),
    connected: tr("\u5B9E\u65F6\u65E5\u5FD7\u5DF2\u8FDE\u63A5"),
    reconnecting: tr("\u65E5\u5FD7\u6D41\u91CD\u8FDE\u4E2D"),
};
const STREAM_TONES: Record<StreamState, 'pending' | 'running' | 'warning'> = {
    connecting: 'pending',
    connected: 'running',
    reconnecting: 'warning',
};
export default function WorldLogsTab({ uuid, active }: {
    uuid: string;
    active: boolean;
}) {
    const [lines, setLines] = useState<string[]>([]);
    const [keyword, setKeyword] = useState('');
    const [autoScroll, setAutoScroll] = useState(true);
    const [paused, setPaused] = useState(false);
    const [streamState, setStreamState] = useState<StreamState>(() => typeof EventSource === 'undefined' ? 'reconnecting' : 'connecting');
    const [streamError, setStreamError] = useState<string | null>(() => typeof EventSource === 'undefined'
        ? tr("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301 EventSource\uFF0C\u65E0\u6CD5\u5B9E\u65F6\u5237\u65B0\u65E5\u5FD7\u3002") : null);
    const pausedRef = useRef(false);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const lastAppliedDataRef = useRef<unknown>(null);
    const replaceOnNextDataRef = useRef(true);
    useEffect(() => {
        pausedRef.current = paused;
    }, [paused]);
    const logsQuery = useQuery({
        queryKey: worldKeys.logs(uuid, 500),
        queryFn: () => fetchWorldLogs(uuid, 500),
        enabled: active && Boolean(uuid),
        staleTime: 0,
        refetchOnWindowFocus: false,
    });
    useEffect(() => {
        if (!active)
            return;
        replaceOnNextDataRef.current = true;
    }, [active]);
    useEffect(() => {
        const data = logsQuery.data;
        if (!data || data === lastAppliedDataRef.current)
            return;
        lastAppliedDataRef.current = data;
        setLines((prev) => {
            if (replaceOnNextDataRef.current) {
                replaceOnNextDataRef.current = false;
                return appendCappedLines([], data.lines, MAX_LINES);
            }
            return appendCappedLines(prev, data.lines, MAX_LINES);
        });
    }, [logsQuery.data]);
    useEffect(() => {
        if (!active || !uuid)
            return;
        if (typeof EventSource === 'undefined')
            return;
        let cancelled = false;
        let source: EventSource | null = null;
        let reconnectTimer: number | null = null;
        let attempt = 0;
        const scheduleReconnect = () => {
            if (cancelled || reconnectTimer !== null)
                return;
            setStreamState('reconnecting');
            const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** Math.min(attempt, MAX_ATTEMPTS_BACKOFF));
            attempt += 1;
            reconnectTimer = window.setTimeout(() => {
                reconnectTimer = null;
                if (!cancelled)
                    connect();
            }, delay);
        };
        const connect = () => {
            if (cancelled)
                return;
            setStreamState(attempt === 0 ? 'connecting' : 'reconnecting');
            const es = new EventSource(worldLogStreamUrl(uuid, 200));
            source = es;
            es.onopen = () => {
                if (cancelled || source !== es)
                    return;
                attempt = 0;
                setStreamState('connected');
                setStreamError(null);
            };
            es.addEventListener('log', (event) => {
                if (cancelled || source !== es)
                    return;
                const rawData = 'data' in event ? (event as MessageEvent).data : null;
                const line = parseLogEventData(rawData);
                if (line === null)
                    return;
                if (pausedRef.current)
                    return;
                setLines((prev) => appendLogLine(prev, line, MAX_LINES));
            });
            es.addEventListener('error', (event) => {
                if (cancelled || source !== es)
                    return;
                const rawData = 'data' in event ? (event as MessageEvent).data : null;
                const serverMessage = parseStreamErrorMessage(rawData);
                if (serverMessage) {
                    setStreamError(serverMessage);
                }
                source = null;
                es.close();
                scheduleReconnect();
            });
        };
        connect();
        return () => {
            cancelled = true;
            if (reconnectTimer !== null) {
                window.clearTimeout(reconnectTimer);
                reconnectTimer = null;
            }
            const current = source;
            source = null;
            current?.close();
        };
    }, [uuid, active]);
    const displayLines = useMemo(() => filterLogLines(lines, keyword), [lines, keyword]);
    useEffect(() => {
        if (!autoScroll || paused)
            return;
        const panel = panelRef.current;
        if (panel)
            panel.scrollTop = panel.scrollHeight;
    }, [displayLines, autoScroll, paused]);
    const handleRefresh = async () => {
        replaceOnNextDataRef.current = true;
        lastAppliedDataRef.current = null;
        await logsQuery.refetch();
    };
    const handleClear = () => {
        setLines([]);
        message.success(tr("\u5DF2\u6E05\u7A7A\u65E5\u5FD7\u663E\u793A"));
    };
    const totalBytes = logsQuery.data?.totalBytes ?? 0;
    const path = logsQuery.data?.path;
    const updatedAt = logsQuery.data?.updatedAt;
    return (<div className={styles.tabContent}>
            <Card className={styles.sectionCard} size="small">
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    <div className={styles.logsToolbar}>
                        <Space size={8} wrap>
                            <StatusPill status={STREAM_TONES[streamState]}>
                                {STREAM_LABELS[streamState]}
                            </StatusPill>
                            {paused ? <Tag color="orange">{tr("\u5DF2\u6682\u505C")}</Tag> : null}
                            <span className={styles.logStatus}>
                                <span>{tr("\u5171")}{lines.length}{tr("\u884C")}</span>
                                {totalBytes > 0 ? <span>{tr("\u65E5\u5FD7\u5927\u5C0F")}{formatBytes(totalBytes)}</span> : null}
                                {updatedAt ? <span>{tr("\u66F4\u65B0\u4E8E")}{formatRelativeTime(updatedAt)}</span> : null}
                            </span>
                        </Space>
                        <div className={styles.logsControls}>
                            <Input allowClear size="middle" placeholder={tr("\u6309\u5173\u952E\u5B57\u8FC7\u6EE4\u65E5\u5FD7")} value={keyword} onChange={(event) => setKeyword(event.target.value)} style={{ width: 200 }} aria-label={tr("\u8FC7\u6EE4\u65E5\u5FD7\u5173\u952E\u5B57")}/>
                            <Checkbox checked={autoScroll} onChange={(event) => setAutoScroll(event.target.checked)}>{tr("\u81EA\u52A8\u6EDA\u52A8")}</Checkbox>
                            <Button icon={paused ? <CaretRightOutlined /> : <PauseOutlined />} onClick={() => setPaused((value) => !value)}>
                                {paused ? tr("\u7EE7\u7EED") : tr("\u6682\u505C")}
                            </Button>
                            <Button icon={<ReloadOutlined />} onClick={() => void handleRefresh()} loading={logsQuery.isFetching}>{tr("\u5237\u65B0")}</Button>
                            <Button icon={<ClearOutlined />} onClick={handleClear}>{tr("\u6E05\u7A7A")}</Button>
                            <Button icon={<DownloadOutlined />} href={worldLogDownloadUrl(uuid)}>{tr("\u4E0B\u8F7D\u65E5\u5FD7")}</Button>
                        </div>
                    </div>

                    {path ? (<Typography.Text className={styles.cellMuted} copyable={{ text: path }}>
                            {path}
                        </Typography.Text>) : null}

                    {streamError ? (<Alert type="warning" showIcon closable onClose={() => setStreamError(null)} title={tr("\u65E5\u5FD7\u6D41\u63D0\u793A")} description={streamError}/>) : null}

                    {logsQuery.isError && lines.length === 0 ? (<StateView status="error" title={tr("\u8BFB\u53D6\u4E16\u754C\u65E5\u5FD7\u5931\u8D25")} description={errorText(logsQuery.error, tr("\u8BFB\u53D6\u4E16\u754C\u65E5\u5FD7\u5931\u8D25"))} requestId={errorRequestId(logsQuery.error)} onRetry={() => void handleRefresh()}/>) : logsQuery.isLoading && lines.length === 0 ? (<StateView status="loading" rows={8}/>) : (<div ref={panelRef} className={styles.logPanel} tabIndex={0} role="log" aria-label={tr("\u4E16\u754C\u65E5\u5FD7")} aria-live="off">
                            {displayLines.length === 0 ? (<div className={styles.logEmpty}>
                                    {keyword.trim() ? tr("\u6CA1\u6709\u5339\u914D\u5173\u952E\u5B57\u7684\u65E5\u5FD7") : tr("\u6682\u65E0\u65E5\u5FD7")}
                                </div>) : (displayLines.map((line, index) => (<div key={`${index}-${line.slice(0, 24)}`} className={styles.logLine}>
                                        {line || ' '}
                                    </div>)))}
                        </div>)}
                </Space>
            </Card>
        </div>);
}
