import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Checkbox, Input, Space, Tag, Typography } from 'antd';
import { actionDescription, collectActionParams, defaultActionParams, isConfirmTextSatisfied, MAX_BATCH_TARGETS, MAX_REASON_LENGTH, riskColor, riskLabel, validateActionParams, validateReason, } from '../../entities/player/helpers';
import type { ActionMeta, OperationResponse } from '../../entities/player/schemas';
import { submitPlayerOperation } from './api';
import { invalidatePlayerOperations, invalidatePlayerQueries, invalidateRoomAccessQueries, } from './invalidation';
import { describePlayerError, type PlayerActionErrorInfo } from './errors';
import ActionParamsFields from './ActionParamsFields';
import OperationResultView from './OperationResultView';
import styles from './PlayersPage.module.css';
export interface ActionTarget {
    kuId: string;
    name?: string;
    worldUuid?: string;
}
export interface ActionExecutionPanelProps {
    action: ActionMeta;
    targets: readonly ActionTarget[];
    worldUuid: string;
    canExecute: boolean;
    unavailableReason?: string;
    onSuccess?: (response: OperationResponse) => void;
    onOpenJobs?: () => void;
}
export default function ActionExecutionPanel({ action, targets, worldUuid, canExecute, unavailableReason, onSuccess, onOpenJobs, }: ActionExecutionPanelProps) {
    const queryClient = useQueryClient();
    const [values, setValues] = useState<Record<string, unknown>>(() => defaultActionParams(action.params));
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [attempted, setAttempted] = useState(false);
    const [reason, setReason] = useState('');
    const [reasonTouched, setReasonTouched] = useState(false);
    const [confirmChecked, setConfirmChecked] = useState(false);
    const [confirmText, setConfirmText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<OperationResponse | null>(null);
    const [errorInfo, setErrorInfo] = useState<PlayerActionErrorInfo | null>(null);
    const paramErrors = useMemo(() => validateActionParams(action.params, values), [action.params, values]);
    const visibleErrors = useMemo(() => {
        const visible: Record<string, string> = {};
        for (const [name, error] of Object.entries(paramErrors)) {
            if (attempted || touched[name])
                visible[name] = error;
        }
        return visible;
    }, [attempted, paramErrors, touched]);
    const reasonError = validateReason(action, reason);
    const showReasonError = Boolean(reasonError) && (attempted || reasonTouched);
    const confirmTextSatisfied = isConfirmTextSatisfied(action, confirmText);
    const confirmSatisfied = action.requiresConfirmText
        ? confirmTextSatisfied
        : (!action.requiresConfirm || confirmChecked);
    const paramsValid = Object.keys(paramErrors).length === 0;
    const reasonValid = !reasonError;
    const blockedReason = !action.enabled
        ? action.verificationNote || tr("\u8BE5\u52A8\u4F5C\u5C1A\u672A\u5F00\u653E")
        : action.onlineOnly && !canExecute
            ? unavailableReason || tr("\u4EC5\u5728\u7EBF\u73A9\u5BB6\u53EF\u6267\u884C\u8BE5\u64CD\u4F5C")
            : targets.length === 0
                ? tr("\u6CA1\u6709\u53EF\u64CD\u4F5C\u7684\u76EE\u6807\u73A9\u5BB6") : targets.length > MAX_BATCH_TARGETS
                ? trTpl("\u4E00\u6B21\u6700\u591A\u64CD\u4F5C {0} \u540D\u73A9\u5BB6", MAX_BATCH_TARGETS) : targets.length > 1 && !action.batchable
                ? tr("\u8BE5\u52A8\u4F5C\u4E0D\u652F\u6301\u6279\u91CF\u64CD\u4F5C") : unavailableReason ?? '';
    const canSubmit = !blockedReason && paramsValid && reasonValid && confirmSatisfied && !submitting;
    const targetNames = useMemo(() => {
        const names: Record<string, string> = {};
        for (const target of targets) {
            if (target.kuId)
                names[target.kuId] = target.name || target.kuId;
        }
        return names;
    }, [targets]);
    const handleParamChange = (name: string, value: unknown) => {
        setValues((previous) => ({ ...previous, [name]: value }));
        setTouched((previous) => (previous[name] ? previous : { ...previous, [name]: true }));
        setResult(null);
        setErrorInfo(null);
    };
    const handleSubmit = async () => {
        setAttempted(true);
        if (!canSubmit)
            return;
        setSubmitting(true);
        setErrorInfo(null);
        try {
            const response = await submitPlayerOperation({
                worldUuid,
                playerIds: targets.map((target) => target.kuId),
                action: action.id,
                params: collectActionParams(action.params, values),
                reason: reason.trim(),
                confirm: true,
                confirmText: action.requiresConfirmText ? confirmText : '',
            });
            setResult(response);
            const hasSuccess = response.jobId !== null || response.results.some((item) => item.ok);
            if (hasSuccess) {
                invalidatePlayerQueries(queryClient);
            }
            else {
                invalidatePlayerOperations(queryClient);
            }
            if (action.group === 'moderation')
                invalidateRoomAccessQueries(queryClient);
            onSuccess?.(response);
        }
        catch (error) {
            setErrorInfo(describePlayerError(error, tr("\u63D0\u4EA4\u73A9\u5BB6\u64CD\u4F5C\u5931\u8D25")));
            invalidatePlayerOperations(queryClient);
        }
        finally {
            setSubmitting(false);
        }
    };
    const submitLabel = targets.length > 1
        ? trTpl("\u6267\u884C\u6279\u91CF\u64CD\u4F5C\uFF08{0} \u540D\u73A9\u5BB6\uFF09", targets.length) : tr("\u6267\u884C\u64CD\u4F5C");
    return (<div className={styles.executionPanel}>
            <div className={styles.actionSummary}>
                <Space size={6} wrap>
                    <Typography.Text strong>{action.id}</Typography.Text>
                    <Tag color={riskColor(action.risk)}>{riskLabel(action.risk)}</Tag>
                    {action.onlineOnly ? <Tag color="blue">{tr("\u4EC5\u5728\u7EBF")}</Tag> : null}
                    {action.batchable ? <Tag>{tr("\u652F\u6301\u6279\u91CF")}</Tag> : null}
                    {action.requiresConfirmText ? <Tag color="red">{tr("\u9700\u8F93\u5165\u786E\u8BA4\u8BCD")}</Tag> : null}
                    {action.requiresReason ? <Tag color="orange">{tr("\u9700\u586B\u5199\u539F\u56E0")}</Tag> : null}
                </Space>
                {actionDescription(action) ? (<Typography.Paragraph type="secondary" className={styles.actionDesc}>
                        {actionDescription(action)}
                    </Typography.Paragraph>) : null}
            </div>

            {blockedReason ? (<Alert type="warning" showIcon title={tr("\u5F53\u524D\u4E0D\u53EF\u6267\u884C")} description={blockedReason}/>) : null}

            {action.enabled && action.onlineOnly && !canExecute ? (<Typography.Text type="secondary">{tr("\u8BE5\u52A8\u4F5C\u4EC5\u5BF9\u5728\u7EBF\u73A9\u5BB6\u751F\u6548\uFF1B\u79BB\u7EBF\u73A9\u5BB6\u53EF\u6267\u884C\u7BA1\u7406\u7C7B\u52A8\u4F5C\u3002")}</Typography.Text>) : null}

            <ActionParamsFields actionId={action.id} params={action.params} values={values} errors={visibleErrors} onChange={handleParamChange}/>

            <div className={styles.paramField}>
                <label className={styles.paramLabel} htmlFor={`player-action-reason-${action.id}`}>{tr("\u64CD\u4F5C\u539F\u56E0")}{action.requiresReason ? <span className={styles.requiredMark}> *</span> : tr("\uFF08\u53EF\u9009\uFF09")}
                </label>
                <Input.TextArea id={`player-action-reason-${action.id}`} value={reason} rows={2} maxLength={MAX_REASON_LENGTH} showCount status={showReasonError ? 'error' : undefined} placeholder={action.requiresReason ? tr("\u8BF7\u586B\u5199\u672C\u6B21\u64CD\u4F5C\u539F\u56E0\uFF08\u5FC5\u586B\uFF09") : tr("\u53EF\u586B\u5199\u672C\u6B21\u64CD\u4F5C\u539F\u56E0\uFF08\u6700\u591A 200 \u5B57\uFF09")} onChange={(event) => {
            setReason(event.target.value);
            setResult(null);
            setErrorInfo(null);
        }} onBlur={() => setReasonTouched(true)}/>
                {showReasonError ? (<Typography.Text type="danger" className={styles.paramError}>
                        {reasonError}
                    </Typography.Text>) : null}
            </div>

            {action.requiresConfirmText ? (<div className={styles.paramField}>
                    <label className={styles.paramLabel} htmlFor={`player-action-confirm-${action.id}`}>{tr("\u786E\u8BA4\u8BCD")}<span className={styles.requiredMark}> *</span>
                    </label>
                    <Typography.Text type="secondary">{tr("\u8BF7\u8F93\u5165")}<Typography.Text code copyable={{ text: action.confirmText }}>{action.confirmText}</Typography.Text>{tr("\u4EE5\u786E\u8BA4\u6267\u884C\u8BE5\u9AD8\u98CE\u9669\u64CD\u4F5C\u3002")}</Typography.Text>
                    <Input id={`player-action-confirm-${action.id}`} value={confirmText} autoComplete="off" placeholder={action.confirmText} status={confirmText.length > 0 && !confirmTextSatisfied ? 'error' : undefined} onChange={(event) => {
                setConfirmText(event.target.value);
                setResult(null);
            }}/>
                    {confirmText.length > 0 && !confirmTextSatisfied ? (<Typography.Text type="danger" className={styles.paramError}>{tr("\u786E\u8BA4\u8BCD\u5FC5\u987B\u4E0E\u8981\u6C42\u5B8C\u5168\u4E00\u81F4")}</Typography.Text>) : null}
                </div>) : action.requiresConfirm ? (<Checkbox checked={confirmChecked} onChange={(event) => {
                setConfirmChecked(event.target.checked);
                setResult(null);
            }}>{tr("\u6211\u5DF2\u77E5\u6653\u64CD\u4F5C\u98CE\u9669\u5E76\u786E\u8BA4\u6267\u884C")}</Checkbox>) : null}

            <Space wrap>
                <Button type="primary" danger={action.risk === 'high'} loading={submitting} disabled={!canSubmit} onClick={() => void handleSubmit()}>
                    {submitLabel}
                </Button>
                {blockedReason ? (<Typography.Text type="secondary">{tr("\u8BF7\u5148\u89E3\u51B3\u4E0D\u53EF\u6267\u884C\u539F\u56E0")}</Typography.Text>) : null}
            </Space>

            {errorInfo ? (<Alert type="error" showIcon title={errorInfo.message} description={<Space orientation="vertical" size={4}>
                            {errorInfo.errorCode ? (<span>{tr("\u9519\u8BEF\u7801\uFF1A")}<Typography.Text code copyable={{ text: errorInfo.errorCode }}>{errorInfo.errorCode}</Typography.Text>
                                </span>) : null}
                            {errorInfo.requestId ? (<span>
                                    Request ID：<Typography.Text code copyable={{ text: errorInfo.requestId }}>{errorInfo.requestId}</Typography.Text>
                                </span>) : null}
                        </Space>}/>) : null}

            {result ? (<OperationResultView response={result} targetNames={targetNames} onOpenJobs={onOpenJobs}/>) : null}
        </div>);
}
