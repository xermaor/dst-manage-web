import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Card, Input, Select, Space, Tag, Typography } from 'antd';
import StateView from '../../shared/ui/StateView';
import { ACTION_GROUP_ORDER, actionDescription, actionGroupLabel, actionLabel, filterActions, riskColor, riskLabel, } from '../../entities/player/helpers';
import type { ActionMeta } from '../../entities/player/schemas';
import type { PlayerActionErrorInfo } from './errors';
import ActionExecutionPanel from './ActionExecutionPanel';
import styles from './PlayersPage.module.css';
export interface PlayerActionsTabProps {
    kuId: string;
    name?: string;
    worldUuid: string;
    online: boolean;
    actions: readonly ActionMeta[];
    actionsLoading: boolean;
    actionsError?: PlayerActionErrorInfo | null;
    onRetryActions: () => void;
    selectedActionId: string | null;
    onSelectAction: (id: string | null) => void;
    onOpenJobs?: () => void;
}
export default function PlayerActionsTab({ kuId, name, worldUuid, online, actions, actionsLoading, actionsError, onRetryActions, selectedActionId, onSelectAction, onOpenJobs, }: PlayerActionsTabProps) {
    const [group, setGroup] = useState<string>('all');
    const [search, setSearch] = useState('');
    const panelRef = useRef<HTMLDivElement | null>(null);
    const selectedMeta = useMemo(() => (selectedActionId ? actions.find((item) => item.id === selectedActionId) ?? null : null), [actions, selectedActionId]);
    const groups = useMemo(() => {
        const known = new Set<string>(ACTION_GROUP_ORDER);
        const extra: string[] = [];
        for (const item of actions) {
            if (item.group && !known.has(item.group)) {
                known.add(item.group);
                extra.push(item.group);
            }
        }
        return [...ACTION_GROUP_ORDER, ...extra];
    }, [actions]);
    const groupOptions = useMemo(() => [
        { value: 'all', label: tr("\u5168\u90E8\u52A8\u4F5C\u7EC4") },
        ...groups.map((value) => ({ value, label: actionGroupLabel(value) })),
    ], [groups]);
    const targets = useMemo(() => [{ kuId, name, worldUuid }], [kuId, name, worldUuid]);
    useEffect(() => {
        if (!selectedActionId)
            return;
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [selectedActionId]);
    if (actionsLoading && actions.length === 0) {
        return <StateView status="loading" rows={6} compact title={tr("\u6B63\u5728\u52A0\u8F7D\u73A9\u5BB6\u52A8\u4F5C\u76EE\u5F55")}/>;
    }
    if (actionsError && actions.length === 0) {
        return (<StateView status="error" title={tr("\u52A0\u8F7D\u73A9\u5BB6\u52A8\u4F5C\u76EE\u5F55\u5931\u8D25")} description={actionsError.message} requestId={actionsError.requestId} onRetry={onRetryActions}/>);
    }
    const filteredGroups = groups
        .map((groupKey) => ({
        groupKey,
        items: filterActions(actions, groupKey, search),
    }))
        .filter((entry) => entry.items.length > 0);
    return (<div className={styles.tabStack}>
            {selectedMeta ? (<div ref={panelRef}>
                    <Card size="small" title={trTpl("\u6267\u884C\u52A8\u4F5C\uFF1A{0}", actionLabel(selectedMeta))} extra={(<Button size="small" onClick={() => onSelectAction(null)}>{tr("\u6536\u8D77")}</Button>)}>
                        <ActionExecutionPanel key={`${selectedMeta.id}:${kuId}`} action={selectedMeta} targets={targets} worldUuid={worldUuid} canExecute={online} onOpenJobs={onOpenJobs}/>
                    </Card>
                </div>) : selectedActionId && !actionsLoading ? (<Alert type="warning" showIcon title={trTpl("\u672A\u627E\u5230\u52A8\u4F5C\uFF1A{0}", selectedActionId)} description={tr("\u52A8\u4F5C\u76EE\u5F55\u53EF\u80FD\u5DF2\u66F4\u65B0\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002")}/>) : null}

            <div className={styles.filterBar}>
                <Input allowClear value={search} placeholder={tr("\u641C\u7D22\u52A8\u4F5C\u540D\u79F0\u3001ID \u6216\u63CF\u8FF0")} aria-label={tr("\u641C\u7D22\u52A8\u4F5C")} className={styles.filterSearch} onChange={(event) => setSearch(event.target.value)}/>
                <Select value={group} aria-label={tr("\u52A8\u4F5C\u5206\u7EC4\u7B5B\u9009")} className={styles.filterSelect} options={groupOptions} onChange={setGroup}/>
                <Typography.Text type="secondary">{tr("\u5171")}{actions.length}{tr("\u4E2A\u52A8\u4F5C\uFF0C\u5176\u4E2D")}{actions.filter((item) => item.enabled).length}{tr("\u4E2A\u5DF2\u5F00\u653E")}</Typography.Text>
            </div>

            {filteredGroups.length === 0 ? (<StateView status="empty" title={tr("\u6CA1\u6709\u5339\u914D\u7684\u52A8\u4F5C")} description={tr("\u8BF7\u8C03\u6574\u52A8\u4F5C\u5206\u7EC4\u6216\u641C\u7D22\u5173\u952E\u5B57\u3002")}/>) : (filteredGroups.map(({ groupKey, items }) => (<section key={groupKey} className={styles.actionGroup}>
                        <div className={styles.actionGroupHead}>
                            <Typography.Title level={5} className={styles.actionGroupTitle}>
                                {actionGroupLabel(groupKey)}
                            </Typography.Title>
                            <Tag>{items.length}</Tag>
                        </div>
                        <div className={styles.actionList}>
                            {items.map((meta) => {
                const selected = selectedActionId === meta.id;
                return (<div key={meta.id} className={styles.actionItem} data-disabled={!meta.enabled} data-selected={selected}>
                                        <div className={styles.actionItemHead}>
                                            <Space size={6} wrap>
                                                <Typography.Text strong>{actionLabel(meta)}</Typography.Text>
                                                <Typography.Text type="secondary" code>
                                                    {meta.id}
                                                </Typography.Text>
                                                <Tag color={riskColor(meta.risk)}>{riskLabel(meta.risk)}</Tag>
                                                {meta.onlineOnly ? <Tag color="blue">{tr("\u4EC5\u5728\u7EBF")}</Tag> : null}
                                                {meta.batchable ? <Tag>{tr("\u53EF\u6279\u91CF")}</Tag> : null}
                                                {meta.requiresConfirmText ? <Tag color="red">{tr("\u9700\u786E\u8BA4\u8BCD")}</Tag> : null}
                                                {meta.requiresReason ? <Tag color="orange">{tr("\u9700\u539F\u56E0")}</Tag> : null}
                                                {!meta.enabled ? <Tag>{tr("\u672A\u5F00\u653E")}</Tag> : null}
                                            </Space>
                                            <Button size="small" type={selected ? 'primary' : 'default'} disabled={!meta.enabled} onClick={() => onSelectAction(meta.id)}>
                                                {!meta.enabled ? tr("\u672A\u5F00\u653E") : selected ? tr("\u5DF2\u9009\u62E9") : tr("\u6267\u884C")}
                                            </Button>
                                        </div>
                                        <Typography.Text type="secondary">
                                            {actionDescription(meta) || '—'}
                                        </Typography.Text>
                                        {!meta.enabled ? (<Alert type="info" showIcon title={tr("\u6682\u672A\u5F00\u653E")} description={meta.verificationNote || tr("\u8BE5\u52A8\u4F5C\u5C1A\u672A\u901A\u8FC7\u76EE\u6807 DST \u7248\u672C\u9A8C\u8BC1\u3002")}/>) : null}
                                        {meta.enabled && meta.verificationNote ? (<Typography.Text type="warning">{tr("\u63D0\u793A\uFF1A")}{meta.verificationNote}
                                            </Typography.Text>) : null}
                                    </div>);
            })}
                        </div>
                    </section>)))}
        </div>);
}
