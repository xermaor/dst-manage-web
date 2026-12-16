import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { Alert, Button, Collapse, Space, Tag, Typography } from 'antd';
import StatusPill from '../../shared/ui/StatusPill';
import { formatJson, operationStatusLabel, operationStatusTone, summarizeResults, } from '../../entities/player/helpers';
import type { OperationResponse, OperationResult } from '../../entities/player/schemas';
import styles from './PlayersPage.module.css';
export interface OperationResultViewProps {
    response: OperationResponse;
    targetNames?: Record<string, string>;
    onOpenJobs?: () => void;
}
function hasJsonValue(value: unknown): boolean {
    if (value === undefined || value === null || value === '')
        return false;
    if (typeof value === 'string' && (value.trim() === '' || value.trim() === 'null'))
        return false;
    return true;
}
function ResultSnapshots({ result }: {
    result: OperationResult;
}) {
    const items = [];
    if (hasJsonValue(result.before)) {
        items.push({
            key: 'before',
            label: tr("\u6267\u884C\u524D\u5FEB\u7167"),
            children: <pre className={styles.jsonBlock}>{formatJson(result.before)}</pre>,
        });
    }
    if (hasJsonValue(result.after)) {
        items.push({
            key: 'after',
            label: tr("\u6267\u884C\u540E\u5FEB\u7167"),
            children: <pre className={styles.jsonBlock}>{formatJson(result.after)}</pre>,
        });
    }
    if (items.length === 0)
        return null;
    return <Collapse size="small" items={items} className={styles.resultCollapse}/>;
}
export default function OperationResultView({ response, targetNames, onOpenJobs, }: OperationResultViewProps) {
    if (response.jobId !== null && response.jobId !== undefined) {
        return (<Alert type="success" showIcon title={trTpl("\u5DF2\u63D0\u4EA4\u4EFB\u52A1 #{0}", response.jobId)} description={tr("\u6279\u91CF\u64CD\u4F5C\u5DF2\u8FDB\u5165\u540E\u53F0\u4EFB\u52A1\u961F\u5217\u3002\u6700\u7EC8\u6267\u884C\u7ED3\u679C\u4E0E\u5931\u8D25\u660E\u7EC6\u53EF\u5728\u4EFB\u52A1\u8FDB\u5EA6\u6216\u64CD\u4F5C\u5386\u53F2\u4E2D\u67E5\u770B\u3002")} action={onOpenJobs ? (<Button size="small" onClick={onOpenJobs}>{tr("\u67E5\u770B\u4EFB\u52A1")}</Button>) : undefined}/>);
    }
    const results = response.results ?? [];
    const summary = summarizeResults(results);
    if (results.length === 0) {
        return (<Alert type="warning" showIcon title={tr("\u64CD\u4F5C\u672A\u8FD4\u56DE\u7ED3\u679C")} description={tr("\u670D\u52A1\u7AEF\u54CD\u5E94\u4E2D\u6CA1\u6709\u9010\u76EE\u6807\u6267\u884C\u7ED3\u679C\uFF0C\u8BF7\u524D\u5F80\u64CD\u4F5C\u5386\u53F2\u4E2D\u786E\u8BA4\u3002")}/>);
    }
    const failedOrOther = summary.failed + summary.other;
    const alertType = failedOrOther === 0 ? 'success' : summary.ok > 0 ? 'warning' : 'error';
    const alertTitle = failedOrOther === 0
        ? tr("\u64CD\u4F5C\u6267\u884C\u6210\u529F") : summary.ok > 0
        ? tr("\u64CD\u4F5C\u90E8\u5206\u5B8C\u6210") : tr("\u64CD\u4F5C\u6267\u884C\u5931\u8D25");
    return (<div className={styles.resultStack}>
            <Alert type={alertType} showIcon title={alertTitle} description={<Space orientation="vertical" size={6}>
                        <Space size={6} wrap>
                            <Tag color="green">{tr("\u5DF2\u786E\u8BA4")}{summary.confirmed}</Tag>
                            <Tag color="blue">{tr("\u5DF2\u63D0\u4EA4")}{summary.submitted}</Tag>
                            <Tag color="red">{tr("\u5931\u8D25")}{summary.failed}</Tag>
                            {summary.other > 0 ? <Tag color="orange">{tr("\u5176\u4ED6")}{summary.other}</Tag> : null}
                        </Space>
                        {summary.partialFailure ? (<Typography.Text type="secondary">{tr("\u90E8\u5206\u76EE\u6807\u672A\u6210\u529F\uFF0C\u8BF7\u5728\u4EFB\u52A1\u8FDB\u5EA6\u6216\u64CD\u4F5C\u5386\u53F2\u4E2D\u67E5\u770B\u8BE6\u7EC6\u7ED3\u679C\u3002")}</Typography.Text>) : null}
                    </Space>} action={summary.partialFailure && onOpenJobs ? (<Button size="small" onClick={onOpenJobs}>{tr("\u67E5\u770B\u4EFB\u52A1")}</Button>) : undefined}/>

            {results.map((result, index) => {
            const name = targetNames?.[result.kuId];
            return (<div key={`${result.kuId}-${index}`} className={styles.resultItem}>
                        <div className={styles.resultHead}>
                            <Space size={6} wrap>
                                <Typography.Text strong>{name || result.kuId || tr("\u672A\u77E5\u73A9\u5BB6")}</Typography.Text>
                                {result.kuId ? (<Typography.Text code copyable={{ text: result.kuId }}>
                                        {result.kuId}
                                    </Typography.Text>) : null}
                            </Space>
                            <StatusPill status={operationStatusTone(result.status)}>
                                {operationStatusLabel(result.status)}
                            </StatusPill>
                        </div>
                        {result.message ? (<Typography.Text>{result.message}</Typography.Text>) : null}
                        {result.errorCode ? (<Typography.Text type="danger">{tr("\u9519\u8BEF\u7801\uFF1A")}<Typography.Text code copyable={{ text: result.errorCode }}>{result.errorCode}</Typography.Text>
                            </Typography.Text>) : null}
                        {result.listStatus || result.kickStatus ? (<Space size={4} wrap>
                                {result.listStatus ? <Tag>{tr("\u540D\u5355\uFF1A")}{result.listStatus}</Tag> : null}
                                {result.kickStatus ? <Tag>{tr("\u8E22\u51FA\uFF1A")}{result.kickStatus}</Tag> : null}
                            </Space>) : null}
                        <ResultSnapshots result={result}/>
                    </div>);
        })}
        </div>);
}
