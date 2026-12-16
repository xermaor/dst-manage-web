import { tr, trTpl } from "../../shared/i18n/tr.ts";
import type { ReactNode } from 'react';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import { formatBytes, worldStatusTone, worldTypeOf, type WorldType } from '../../entities/world/helpers';
import type { Preflight, SaveSummary, World } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import { workspaceLinks } from '../../shared/workspace/links';
import styles from './worlds.module.css';
const TYPE_LABELS: Record<WorldType, string> = {
    master: 'Master',
    caves: 'Caves',
    custom: tr("\u81EA\u5B9A\u4E49"),
};
const TYPE_COLORS: Record<WorldType, string> = {
    master: 'blue',
    caves: 'cyan',
    custom: 'default',
};
export interface WorldJobNotice {
    label: string;
    jobId: number;
}
export function statusLabel(world: World): string {
    if (world.running)
        return tr("\u8FD0\u884C\u4E2D");
    if (world.status === 'starting')
        return tr("\u542F\u52A8\u4E2D");
    if (world.status === 'stopping')
        return tr("\u505C\u6B62\u4E2D");
    if (world.status === 'error' || world.status === 'failed')
        return tr("\u5F02\u5E38");
    return tr("\u5DF2\u505C\u6B62");
}
export function WorldTypeTag({ world }: {
    world: World;
}) {
    const type = worldTypeOf(world);
    return <Tag color={TYPE_COLORS[type]}>{TYPE_LABELS[type]}</Tag>;
}
interface PreflightNoticeProps {
    cleanPreflight?: Preflight;
    deletePreflight?: Preflight;
}
export function PreflightNotices({ cleanPreflight, deletePreflight }: PreflightNoticeProps) {
    const blockers = new Map<string, string>();
    const warnings = new Map<string, string>();
    for (const preflight of [cleanPreflight, deletePreflight]) {
        if (!preflight)
            continue;
        for (const issue of preflight.blockers) {
            blockers.set(`${issue.code}:${issue.message}`, issue.message || issue.code);
        }
        for (const issue of preflight.warnings) {
            warnings.set(`${issue.code}:${issue.message}`, issue.message || issue.code);
        }
    }
    if (blockers.size === 0 && warnings.size === 0)
        return null;
    return (<Space orientation="vertical" size={8} style={{ width: '100%' }}>
            {blockers.size > 0 ? (<Alert type="error" showIcon title={tr("\u64CD\u4F5C\u9884\u68C0\u672A\u901A\u8FC7")} description={<ul className={styles.alertList}>
                            {[...blockers.values()].map((message) => (<li key={message}>{message}</li>))}
                        </ul>}/>) : null}
            {warnings.size > 0 ? (<Alert type="warning" showIcon title={tr("\u64CD\u4F5C\u63D0\u793A")} description={<ul className={styles.alertList}>
                            {[...warnings.values()].map((message) => (<li key={message}>{message}</li>))}
                        </ul>}/>) : null}
        </Space>);
}
interface WorldOverviewTabProps {
    world: World;
    saveSummary?: SaveSummary;
    saveSummaryLoading: boolean;
    saveSummaryError: unknown;
    onRetrySaveSummary: () => void;
    cleanPreflight?: Preflight;
    deletePreflight?: Preflight;
    lastJob?: WorldJobNotice | null;
}
function SummaryCard({ label, value }: {
    label: string;
    value: ReactNode;
}) {
    return (<div className={styles.summaryCard}>
            <div className={styles.summaryLabel}>{label}</div>
            <div className={styles.summaryValue}>{value}</div>
        </div>);
}
export default function WorldOverviewTab({ world, saveSummary, saveSummaryLoading, saveSummaryError, onRetrySaveSummary, cleanPreflight, deletePreflight, lastJob, }: WorldOverviewTabProps) {
    const tone = worldStatusTone(world);
    return (<div className={styles.tabContent}>
            {lastJob ? (<Alert type="info" showIcon title={trTpl("\u5DF2\u63D0\u4EA4{0}\u4EFB\u52A1{1}", lastJob.label, lastJob.jobId ? ` #${lastJob.jobId}` : '')} description={<Space size={8} wrap>
                            <span>{tr("\u4EFB\u52A1\u5728\u540E\u53F0\u6267\u884C\uFF0C\u5B8C\u6210\u540E\u4E16\u754C\u72B6\u6001\u4F1A\u81EA\u52A8\u5237\u65B0\u3002")}</span>
                            <Link to="/system/jobs">{tr("\u524D\u5F80\u4EFB\u52A1\u4E2D\u5FC3")}</Link>
                        </Space>}/>) : null}

            <Card className={styles.sectionCard} size="small" title={tr("\u4E16\u754C\u72B6\u6001")}>
                <div className={styles.summaryGrid}>
                    <SummaryCard label={tr("\u72B6\u6001")} value={<Space size={6} wrap>
                                <StatusPill status={tone}>{statusLabel(world)}</StatusPill>
                                {world.exists ? null : <Tag color="red">{tr("\u6587\u4EF6\u7F3A\u5931")}</Tag>}
                            </Space>}/>
                    <SummaryCard label={tr("\u7AEF\u53E3")} value={world.port || '—'}/>
                    <SummaryCard label={tr("\u5728\u7EBF\u73A9\u5BB6")} value={world.playersOnline}/>
                    <SummaryCard label={tr("\u5DF2\u542F\u7528\u6A21\u7EC4")} value={world.modsEnabled}/>
                    <SummaryCard label={tr("\u8FD0\u884C\u6A21\u5F0F")} value={world.runtimeMode || '—'}/>
                    <SummaryCard label={tr("\u7C7B\u578B")} value={<WorldTypeTag world={world}/>}/>
                </div>
            </Card>

            <Card className={styles.sectionCard} size="small" title={tr("\u4E16\u754C\u5DE5\u4F5C\u53F0")}>
                <Space wrap size={8}>
                    <Link to={workspaceLinks.players(world.uuid)}>
                        <Button size="small">{tr("\u5728\u7EBF\u73A9\u5BB6")}</Button>
                    </Link>
                    <Link to={workspaceLinks.inventory(world.uuid)}>
                        <Button size="small">{tr("\u80CC\u5305\u5FEB\u7167")}</Button>
                    </Link>
                    <Link to={workspaceLinks.mods(world.uuid)}>
                        <Button size="small">{tr("\u6A21\u7EC4\u7BA1\u7406")}</Button>
                    </Link>
                    <Link to={workspaceLinks.modSelector(world.uuid)}>
                        <Button size="small">{tr("\u6A21\u7EC4\u9009\u62E9\u5668")}</Button>
                    </Link>
                    <Link to={workspaceLinks.luajit(world.uuid)}>
                        <Button size="small">{tr("LuaJIT \u542F\u52A8\u5668")}</Button>
                    </Link>
                    <Link to={workspaceLinks.monitor()}>
                        <Button size="small">{tr("\u76D1\u63A7")}</Button>
                    </Link>
                    <Link to={workspaceLinks.backups()}>
                        <Button size="small">{tr("\u5907\u4EFD\u7BA1\u7406")}</Button>
                    </Link>
                </Space>
            </Card>

            <PreflightNotices cleanPreflight={cleanPreflight} deletePreflight={deletePreflight}/>

            <Card className={styles.sectionCard} size="small" title={tr("\u5B58\u6863\u6982\u89C8")} extra={<Button size="small" icon={<ReloadOutlined />} onClick={onRetrySaveSummary} loading={saveSummaryLoading}>{tr("\u5237\u65B0")}</Button>}>
                {saveSummaryLoading && !saveSummary ? (<StateView status="loading" compact rows={2}/>) : saveSummaryError && !saveSummary ? (<StateView status="error" compact title={tr("\u83B7\u53D6\u5B58\u6863\u6982\u89C8\u5931\u8D25")} description={errorText(saveSummaryError, tr("\u83B7\u53D6\u5B58\u6863\u6982\u89C8\u5931\u8D25"))} requestId={errorRequestId(saveSummaryError)} onRetry={onRetrySaveSummary}/>) : saveSummary ? (<div className={styles.summaryGrid}>
                        <SummaryCard label={tr("\u5B58\u6863\u76EE\u5F55")} value={saveSummary.dirExists ? (<Tag color="success">{tr("\u5DF2\u5B58\u5728")}</Tag>) : (<Tag>{tr("\u672A\u521B\u5EFA")}</Tag>)}/>
                        <SummaryCard label={tr("\u5B58\u6863\u6587\u4EF6\u6570")} value={saveSummary.saveFiles}/>
                        <SummaryCard label={tr("\u5907\u4EFD\u6570\u91CF")} value={saveSummary.backups}/>
                        <SummaryCard label={tr("\u5360\u7528\u7A7A\u95F4")} value={formatBytes(saveSummary.sizeBytes)}/>
                    </div>) : (<Typography.Text type="secondary">{tr("\u6682\u65E0\u5B58\u6863\u4FE1\u606F")}</Typography.Text>)}
            </Card>
        </div>);
}
