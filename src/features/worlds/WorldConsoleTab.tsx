import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { workspaceLinks } from '../../shared/workspace/links';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import { Alert, Button, Card, Checkbox, Input, Modal, Space, Tag, Typography } from 'antd';
import { ClearOutlined, SendOutlined } from '@ant-design/icons';
import StateView from '../../shared/ui/StateView';
import PrefabReferences from '../../shared/ui/PrefabReferences';
import { message } from '../../lib/feedback';
import { appendConsoleHistory, consoleHistoryStorageKey, formatDateTime, parseConsoleHistory, type ConsoleHistoryEntry, } from '../../entities/world/helpers';
import { sendConsoleCommand } from '../../entities/world/queries';
import type { ConsoleResult, World } from '../../entities/world/schemas';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';
function readHistory(uuid: string): ConsoleHistoryEntry[] {
    try {
        return parseConsoleHistory(localStorage.getItem(consoleHistoryStorageKey(uuid)));
    }
    catch {
        return [];
    }
}
export default function WorldConsoleTab({ uuid, world, }: {
    uuid: string;
    world: World;
}) {
    const [command, setCommand] = useState('');
    const [history, setHistory] = useState<ConsoleHistoryEntry[]>(() => readHistory(uuid));
    const [result, setResult] = useState<ConsoleResult | null>(null);
    const [submitError, setSubmitError] = useState<unknown>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [confirmChecked, setConfirmChecked] = useState(false);
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const persistHistory = (next: ConsoleHistoryEntry[]) => {
        setHistory(next);
        try {
            localStorage.setItem(consoleHistoryStorageKey(uuid), JSON.stringify(next));
        }
        catch {
            // Local storage may be unavailable; history stays in memory for this session.
        }
    };
    const running = world.running;
    const trimmedCommand = command.trim();
    useDialogDraft(!!trimmedCommand, submitting);
    const openConfirm = () => {
        if (!running) {
            message.warning(tr("\u4E16\u754C\u672A\u8FD0\u884C\uFF0C\u65E0\u6CD5\u53D1\u9001\u63A7\u5236\u53F0\u547D\u4EE4"));
            return;
        }
        if (!trimmedCommand) {
            message.warning(tr("\u8BF7\u8F93\u5165\u8981\u6267\u884C\u7684 Lua \u547D\u4EE4"));
            return;
        }
        setSubmitError(null);
        setConfirmChecked(false);
        setModalOpen(true);
    };
    const closeConfirm = () => {
        if (submitting)
            return;
        setModalOpen(false);
        setConfirmChecked(false);
        setReason('');
    };
    const handleConfirm = async () => {
        if (!confirmChecked || submitting || !trimmedCommand)
            return;
        const submittedCommand = trimmedCommand;
        const submittedReason = reason.trim();
        setSubmitting(true);
        setSubmitError(null);
        try {
            const response = await sendConsoleCommand(uuid, submittedCommand);
            setResult(response);
            const historyMessage = submittedReason
                ? trTpl("\u5907\u6CE8\uFF1A{0}{1}", submittedReason, response.message ? `；${response.message}` : '') : response.message;
            persistHistory(appendConsoleHistory(history, {
                command: submittedCommand,
                at: Date.now(),
                success: response.success,
                message: historyMessage,
            }, 50));
            if (response.success) {
                message.success(response.message || tr("\u547D\u4EE4\u5DF2\u6267\u884C"));
            }
            else {
                message.warning(response.message || tr("\u547D\u4EE4\u6267\u884C\u5931\u8D25"));
            }
            setModalOpen(false);
            setConfirmChecked(false);
            setReason('');
            setCommand('');
        }
        catch (error) {
            setSubmitError(error);
            const text = errorText(error, tr("\u53D1\u9001\u63A7\u5236\u53F0\u547D\u4EE4\u5931\u8D25"));
            message.error(text);
            persistHistory(appendConsoleHistory(history, {
                command: submittedCommand,
                at: Date.now(),
                success: false,
                message: text,
            }, 50));
        }
        finally {
            setSubmitting(false);
        }
    };
    const clearHistory = () => {
        persistHistory([]);
        message.success(tr("\u5DF2\u6E05\u7A7A\u672C\u4E16\u754C\u7684\u547D\u4EE4\u5386\u53F2"));
    };
    return (<div className={styles.tabContent}>
            <Alert type="warning" showIcon title={tr("\u539F\u59CB Lua \u547D\u4EE4\u53EF\u7834\u574F\u5B58\u6863")} description={tr("\u63A7\u5236\u53F0\u547D\u4EE4\u4F1A\u76F4\u63A5\u53D1\u9001\u5230\u4E16\u754C\u8FDB\u7A0B\u6267\u884C\u3002\u9519\u8BEF\u7684\u547D\u4EE4\u53EF\u80FD\u5BFC\u81F4\u5D29\u6E83\u3001\u6570\u636E\u635F\u574F\u6216\u5B58\u6863\u4E22\u5931\uFF0C\u8BF7\u786E\u8BA4\u547D\u4EE4\u6765\u6E90\u53EF\u9760\u540E\u518D\u6267\u884C\u3002")}/>

            {!running && <Alert type="info" showIcon title={tr('世界未运行，无法发送控制台命令')}
                action={<Link to={workspaceLinks.room('runtime', uuid)}>{tr('世界工作台')}</Link>} />}

            <Card className={styles.sectionCard} size="small" title={tr("\u53D1\u9001\u547D\u4EE4")}>
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    <div className={styles.consoleInputRow}>
                        <Input.TextArea className={`${styles.consoleInput} ${styles.monoTextarea}`} value={command} onChange={(event) => setCommand(event.target.value)} placeholder={tr('输入 Lua 命令，例如 c_save() 或 c_announce("hello")')} autoSize={{ minRows: 2, maxRows: 6 }} disabled={!running || submitting} spellCheck={false} aria-label={tr("\u63A7\u5236\u53F0\u547D\u4EE4")}/>
                        <Button type="primary" danger icon={<SendOutlined />} onClick={openConfirm} disabled={!running || !trimmedCommand}>{tr("\u53D1\u9001\u547D\u4EE4")}</Button>
                    </div>
                    <PrefabReferences text={trimmedCommand}/>
                    <Typography.Text type="secondary">{tr("\u53D1\u9001\u524D\u9700\u8981\u4E8C\u6B21\u786E\u8BA4\uFF1B\u547D\u4EE4\u4E0E\u7ED3\u679C\u4F1A\u8BB0\u5F55\u5728\u672C\u5730\u5386\u53F2\u4E2D\uFF08\u6BCF\u4E2A\u4E16\u754C\u6700\u591A\u4FDD\u7559 50 \u6761\uFF09\u3002")}</Typography.Text>

                    {submitError ? (<Alert type="error" showIcon closable onClose={() => setSubmitError(null)} title={tr("\u547D\u4EE4\u6267\u884C\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                                    <span>{errorText(submitError, tr("\u53D1\u9001\u63A7\u5236\u53F0\u547D\u4EE4\u5931\u8D25"))}</span>
                                    {errorRequestId(submitError) ? (<Typography.Text type="secondary">
                                            Request ID:{' '}
                                            <Typography.Text code>{errorRequestId(submitError)}</Typography.Text>
                                        </Typography.Text>) : null}
                                </Space>}/>) : null}

                    {result ? (<Alert type={result.success ? 'success' : 'error'} showIcon closable onClose={() => setResult(null)} title={result.success ? tr("\u547D\u4EE4\u6267\u884C\u6210\u529F") : tr("\u547D\u4EE4\u6267\u884C\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                                    <span className={styles.consoleCommand}>{result.command}</span>
                                    <PrefabReferences text={result.command}/>
                                    <span>{result.message || tr("\u670D\u52A1\u7AEF\u672A\u8FD4\u56DE\u6D88\u606F")}</span>
                                    <Typography.Text type="secondary">{tr("\u8BB0\u5F55\u65F6\u95F4\uFF1A")}{formatDateTime(result.recordedAt)}
                                    </Typography.Text>
                                </Space>}/>) : null}
                </Space>
            </Card>

            <Card className={styles.sectionCard} size="small" title={tr("\u547D\u4EE4\u5386\u53F2\uFF08\u672C\u5730\u4FDD\u5B58\uFF09")} extra={<Button size="small" icon={<ClearOutlined />} onClick={clearHistory} disabled={history.length === 0}>{tr("\u6E05\u7A7A\u5386\u53F2")}</Button>}>
                {history.length === 0 ? (<StateView status="empty" compact title={tr("\u6682\u65E0\u547D\u4EE4\u5386\u53F2")}/>) : (<div className={styles.consoleHistoryList}>
                        {history.map((entry, index) => (<div key={`${entry.at}-${index}`} className={styles.consoleHistoryItem}>
                                <div className={styles.consoleHistoryMain}>
                                    <span className={styles.consoleCommand}>{entry.command}</span>
                                    <PrefabReferences text={entry.command}/>
                                    <span className={styles.consoleMeta}>
                                        {formatDateTime(entry.at)}
                                        {entry.success === true ? tr(" \u00B7 \u6210\u529F") : entry.success === false ? tr(" \u00B7 \u5931\u8D25") : ''}
                                        {entry.message ? ` · ${entry.message}` : ''}
                                    </span>
                                </div>
                                <Space size={4} wrap>
                                    {entry.success === true ? (<Tag color="success">{tr("\u6210\u529F")}</Tag>) : entry.success === false ? (<Tag color="error">{tr("\u5931\u8D25")}</Tag>) : null}
                                    <Button size="small" onClick={() => setCommand(entry.command)} disabled={!running || submitting}>{tr("\u586B\u5165")}</Button>
                                </Space>
                            </div>))}
                    </div>)}
            </Card>

            <Modal open={modalOpen} title={tr("\u786E\u8BA4\u6267\u884C\u63A7\u5236\u53F0\u547D\u4EE4")} onCancel={closeConfirm} onOk={() => void handleConfirm()} okText={tr("\u786E\u8BA4\u6267\u884C")} cancelText={tr("\u53D6\u6D88")} confirmLoading={submitting} okButtonProps={{ danger: true, disabled: !confirmChecked || !trimmedCommand }} cancelButtonProps={{ disabled: submitting }} maskClosable={!submitting} closable={!submitting} destroyOnHidden>
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                    <Alert type="warning" showIcon title={tr("\u539F\u59CB Lua \u547D\u4EE4\u53EF\u7834\u574F\u5B58\u6863")} description={tr("\u8BF7\u786E\u8BA4\u547D\u4EE4\u5185\u5BB9\u65E0\u8BEF\u3002\u6267\u884C\u540E\u5C06\u7ACB\u5373\u4F5C\u7528\u4E8E\u8FD0\u884C\u4E2D\u7684\u4E16\u754C\u8FDB\u7A0B\u3002")}/>
                    <div>
                        <Typography.Text type="secondary">{tr("\u5373\u5C06\u6267\u884C\u7684\u547D\u4EE4\uFF1A")}</Typography.Text>
                        <code className={styles.codeBlock}>{trimmedCommand}</code>
                    </div>
                    <Checkbox checked={confirmChecked} onChange={(event) => setConfirmChecked(event.target.checked)} disabled={submitting}>{tr("\u6211\u5DF2\u786E\u8BA4\u8BE5\u547D\u4EE4\u7684\u5F71\u54CD\uFF0C\u5E76\u4E86\u89E3\u53EF\u80FD\u7834\u574F\u5B58\u6863\u7684\u98CE\u9669")}</Checkbox>
                    <Input.TextArea value={reason} onChange={(event) => setReason(event.target.value)} placeholder={tr("\u5907\u6CE8\uFF08\u53EF\u9009\uFF0C\u4EC5\u8BB0\u5F55\u5728\u672C\u5730\u5386\u53F2\uFF09")} autoSize={{ minRows: 2, maxRows: 4 }} disabled={submitting} aria-label={tr("\u547D\u4EE4\u5907\u6CE8")}/>
                    {submitError ? (<Alert type="error" showIcon title={tr("\u547D\u4EE4\u6267\u884C\u5931\u8D25")} description={errorText(submitError, tr("\u53D1\u9001\u63A7\u5236\u53F0\u547D\u4EE4\u5931\u8D25"))}/>) : null}
                </Space>
            </Modal>
        </div>);
}
