import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Descriptions, Input, Modal, Space, Tag, Typography } from 'antd';
import { CodeOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { formatJson } from '../../entities/player/helpers';
import { callAiTool, fetchAiTools, systemKeys, type AiTool, } from '../../entities/system/api';
import { describeSystemError } from '../../entities/system/helpers';
import styles from './system.module.css';

function isJsonObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export default function AiToolsPage() {
    const query = useQuery({
        queryKey: systemKeys.aiTools,
        queryFn: ({ signal }) => fetchAiTools(signal),
        staleTime: 0,
        retry: false,
    });
    const tools = query.data ?? [];
    const loadError = describeSystemError(query.error, tr("加载 AI 工具失败"));
    const [activeTool, setActiveTool] = useState<AiTool | null>(null);
    const [argsText, setArgsText] = useState('{}');
    const [argsError, setArgsError] = useState<string | null>(null);
    const [resultText, setResultText] = useState<string | null>(null);
    const [calling, setCalling] = useState(false);
    const mcpSnippet = useMemo(() => JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
    }, null, 2), []);

    const openTool = (tool: AiTool) => {
        setActiveTool(tool);
        setArgsText('{}');
        setArgsError(null);
        setResultText(null);
    };

    const callTool = async () => {
        if (!activeTool)
            return;
        let parsed: unknown;
        try {
            parsed = JSON.parse(argsText.trim() || '{}');
        }
        catch {
            setArgsError(tr("参数必须是合法的 JSON 对象"));
            return;
        }
        if (!isJsonObject(parsed)) {
            setArgsError(tr("参数必须是 JSON 对象"));
            return;
        }
        setArgsError(null);
        setCalling(true);
        setResultText(null);
        try {
            const result = await callAiTool(activeTool.name, parsed);
            setResultText(formatJson(result));
            message.success(tr("工具调用完成"));
        }
        catch (error) {
            const info = describeSystemError(error, tr("调用工具失败"));
            setArgsError(info.requestId ? `${info.message}（Request ID: ${info.requestId}）` : info.message);
        }
        finally {
            setCalling(false);
        }
    };

    return (<div className={styles.page}>
        <PageHeader
            title={tr("AI 工具")}
            description={tr("查看并调用面板内置 AI/MCP 工具，所有调用沿用当前集群权限与审计。")}
            actions={<Button icon={<ReloadOutlined />} loading={query.isFetching} onClick={() => void query.refetch()}>{tr("刷新")}</Button>}
        />

        <Alert
            type="info"
            showIcon
            title={tr("MCP 接口")}
            description={(<Space orientation="vertical" size={6} style={{ width: '100%' }}>
                <Typography.Text>{tr("MCP 端点：POST /api/v2/mcp（JSON-RPC 2.0），支持 initialize、tools/list 与 tools/call。")}</Typography.Text>
                <pre className={styles.pre} style={{ margin: 0 }}>{mcpSnippet}</pre>
            </Space>)}
        />

        <Card title={trTpl("工具列表（{0}）", tools.length)} size="small">
            {query.isLoading && !query.data ? (<StateView status="loading" rows={4} />) : query.isError && !query.data ? (<StateView status="error" title={tr("加载 AI 工具失败")} description={loadError.message} requestId={loadError.requestId} onRetry={() => void query.refetch()} />) : tools.length === 0 ? (<StateView status="empty" title={tr("暂无可用工具")} description={tr("后台未返回任何 AI 工具。")} />) : (<div className={styles.cardsGrid}>
                {tools.map((tool) => (<Card key={tool.name} size="small" className={styles.statCard} title={<Space size={8} wrap>
                    <CodeOutlined />
                    <Typography.Text strong>{tool.name}</Typography.Text>
                </Space>} extra={<Button size="small" type="primary" onClick={() => openTool(tool)}>{tr("调用")}</Button>}>
                    <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>{tool.description || '—'}</Typography.Paragraph>
                    <pre className={styles.pre} style={{ margin: 0 }}>{JSON.stringify(tool.inputSchema, null, 2)}</pre>
                </Card>))}
            </div>)}
        </Card>

        <Modal
            open={activeTool !== null}
            title={activeTool ? trTpl("调用工具：{0}", activeTool.name) : tr("调用工具")}
            onCancel={() => {
                if (!calling)
                    setActiveTool(null);
            }}
            footer={(<Space>
                <Button onClick={() => setActiveTool(null)} disabled={calling}>{tr("关闭")}</Button>
                <Button type="primary" loading={calling} onClick={() => void callTool()}>{tr("执行")}</Button>
            </Space>)}
            width={680}
            destroyOnHidden
        >
            {activeTool ? (<Space orientation="vertical" size={12} style={{ width: '100%' }}>
                <Alert type="info" showIcon title={activeTool.description || activeTool.name} />
                <Descriptions size="small" column={1} items={[
                    { key: 'input', label: tr("输入参数"), children: (<pre className={styles.pre} style={{ margin: 0 }}>{JSON.stringify(activeTool.inputSchema, null, 2)}</pre>) },
                ]} />
                <div>
                    <Typography.Text strong>{tr("参数 JSON")}</Typography.Text>
                    <Input.TextArea
                        value={argsText}
                        onChange={(event) => {
                            setArgsText(event.target.value);
                            if (argsError)
                                setArgsError(null);
                        }}
                        rows={8}
                        spellCheck={false}
                        className={styles.mono}
                        status={argsError ? 'error' : undefined}
                        aria-label={tr("参数 JSON")}
                    />
                    {argsError ? <div className={styles.fieldError}>{argsError}</div> : null}
                </div>
                {resultText !== null ? (<div>
                    <Typography.Text strong>{tr("工具调用结果")}</Typography.Text>
                    <pre className={styles.pre}>{resultText}</pre>
                </div>) : null}
                <Space wrap size={6}>
                    <Tag color="blue">POST /api/v2/ai/call</Tag>
                    <Tag>current cluster</Tag>
                </Space>
            </Space>) : null}
        </Modal>
    </div>);
}
