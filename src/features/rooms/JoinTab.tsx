import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { Alert, Button, Card, Space, Tag, Typography } from 'antd';
import { CopyOutlined, EyeInvisibleOutlined, EyeOutlined, GlobalOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { buildJoinInfo } from '../../entities/room/helpers';
import { useRoomConfigQuery, useRoomOverviewQuery } from './hooks';
import { describeRoomError } from './errorUtils';
import styles from './RoomPage.module.css';
async function copyText(text: string, label: string) {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        }
        else {
            throw new Error('clipboard unavailable');
        }
        message.success(trTpl("{0}\u5DF2\u590D\u5236", label));
    }
    catch {
        message.error(tr("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u62E9\u6587\u672C\u590D\u5236"));
    }
}
export default function JoinTab() {
    const navigate = useNavigate();
    const overviewQuery = useRoomOverviewQuery();
    const configQuery = useRoomConfigQuery(false);
    const [showPassword, setShowPassword] = useState(false);
    const overview = overviewQuery.data;
    const config = configQuery.data?.config;
    const loading = overviewQuery.isLoading || configQuery.isLoading;
    if (loading && !overview && !config) {
        return <StateView status="loading" rows={6} title={tr("\u6B63\u5728\u52A0\u8F7D\u52A0\u5165\u4FE1\u606F")}/>;
    }
    const overviewError = overviewQuery.error ? describeRoomError(overviewQuery.error) : null;
    const configError = configQuery.error ? describeRoomError(configQuery.error) : null;
    if (!overview && !config && (overviewError || configError)) {
        return (<StateView status="error" title={tr("\u52A0\u8F7D\u52A0\u5165\u4FE1\u606F\u5931\u8D25")} description={overviewError?.message ?? configError?.message ?? tr("\u672A\u77E5\u9519\u8BEF")} requestId={overviewError?.requestId ?? configError?.requestId} onRetry={() => {
                void overviewQuery.refetch();
                void configQuery.refetch();
            }} retryText={tr("\u91CD\u8BD5")}/>);
    }
    const info = buildJoinInfo(overview, config);
    const password = config?.clusterPassword ?? '';
    return (<div className={styles.joinContainer}>
            {!info.hasWorlds ? (<Alert type="warning" showIcon title={tr("\u5C1A\u672A\u521B\u5EFA\u4EFB\u4F55\u4E16\u754C")} description={tr("\u5F53\u524D\u623F\u95F4\u6CA1\u6709\u53EF\u7528\u4E16\u754C\uFF0C\u52A0\u5165\u4FE1\u606F\u53EF\u80FD\u4E0D\u5B8C\u6574\u3002\u8BF7\u5148\u5728\u300C\u4E16\u754C\u7BA1\u7406\u300D\u4E2D\u521B\u5EFA\u6216\u786E\u8BA4\u4E3B\u4E16\u754C\u3002")} action={<Button size="small" type="primary" onClick={() => navigate('/worlds')}>{tr("\u524D\u5F80\u4E16\u754C\u7BA1\u7406")}</Button>}/>) : null}

            {overviewError || configError ? (<Alert type="warning" showIcon title={tr("\u90E8\u5206\u4FE1\u606F\u52A0\u8F7D\u5931\u8D25")} description={overviewError?.message ?? configError?.message ?? tr("\u65E0\u6CD5\u83B7\u53D6\u5B8C\u6574\u7684\u623F\u95F4\u4FE1\u606F")} action={<Button size="small" onClick={() => {
                    void overviewQuery.refetch();
                    void configQuery.refetch();
                }}>{tr("\u91CD\u8BD5")}</Button>}/>) : null}

            <Card size="small" title={tr("\u52A0\u5165\u4FE1\u606F")} extra={<Button size="small" icon={<GlobalOutlined />} onClick={() => navigate('/worlds')}>{tr("\u67E5\u770B\u4E16\u754C")}</Button>}>
                <div className={styles.joinList}>
                    <div className={styles.joinRow}>
                        <div className={styles.joinLabel}>{tr("\u623F\u95F4\u540D\u79F0")}</div>
                        <div className={styles.joinValue}>
                            <Typography.Text strong>{info.roomName || tr("\u672A\u914D\u7F6E")}</Typography.Text>
                            {info.roomName ? (<Button size="small" type="text" icon={<CopyOutlined />} onClick={() => void copyText(info.roomName, tr("\u623F\u95F4\u540D\u79F0"))}>{tr("\u590D\u5236")}</Button>) : null}
                        </div>
                    </div>

                    <div className={styles.joinRow}>
                        <div className={styles.joinLabel}>{tr("\u8FDE\u63A5\u7AEF\u53E3")}</div>
                        <div className={styles.joinValue}>
                            {info.ports.length > 0 ? (<Space wrap>
                                    {info.ports.map((port) => (<Tag key={port} className={styles.monoText}>
                                            {port}
                                        </Tag>))}
                                    <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => void copyText(info.ports.join(', '), tr("\u7AEF\u53E3\u5217\u8868"))}>{tr("\u590D\u5236\u5168\u90E8")}</Button>
                                </Space>) : (<Typography.Text type="secondary">{tr("\u672A\u914D\u7F6E")}</Typography.Text>)}
                        </div>
                    </div>

                    <div className={styles.joinRow}>
                        <div className={styles.joinLabel}>{tr("\u516C\u7F51 IP / \u7ED1\u5B9A\u5730\u5740")}</div>
                        <div className={styles.joinValue}>
                            {info.publicIp ? (<>
                                    <Typography.Text className={styles.monoText}>
                                        {info.publicIp}
                                    </Typography.Text>
                                    <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => void copyText(info.publicIp ?? '', tr("\u5730\u5740"))}>{tr("\u590D\u5236")}</Button>
                                </>) : (<Typography.Text type="secondary">{tr("\u672A\u914D\u7F6E")}</Typography.Text>)}
                            <Typography.Text type="secondary" className={styles.joinHint}>{tr("\u516C\u7F51\u76F4\u8FDE\u9700\u81EA\u884C\u914D\u7F6E\u516C\u7F51\u5730\u5740\u6216\u7AEF\u53E3\u8F6C\u53D1\u3002")}</Typography.Text>
                        </div>
                    </div>

                    <div className={styles.joinRow}>
                        <div className={styles.joinLabel}>{tr("\u623F\u95F4\u5BC6\u7801")}</div>
                        <div className={styles.joinValue}>
                            {!info.passwordSet ? (<Typography.Text type="secondary">{tr("\u672A\u8BBE\u7F6E")}</Typography.Text>) : (<>
                                    <Typography.Text className={styles.monoText}>
                                        {showPassword ? password : '********'}
                                    </Typography.Text>
                                    <Button size="small" type="text" icon={showPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />} onClick={() => setShowPassword((prev) => !prev)}>
                                        {showPassword ? tr("\u9690\u85CF\u5BC6\u7801") : tr("\u663E\u793A\u5BC6\u7801")}
                                    </Button>
                                    {showPassword ? (<Button size="small" type="text" icon={<CopyOutlined />} onClick={() => void copyText(password, tr("\u5BC6\u7801"))}>{tr("\u590D\u5236")}</Button>) : null}
                                </>)}
                        </div>
                    </div>

                    <div className={styles.joinRow}>
                        <div className={styles.joinLabel}>Cluster Token</div>
                        <div className={styles.joinValue}>
                            {info.tokenSet ? (<Tag color="green">{tr("\u5DF2\u8BBE\u7F6E\uFF08\u51FA\u4E8E\u5B89\u5168\u8003\u8651\u4E0D\u5C55\u793A\uFF09")}</Tag>) : (<Typography.Text type="secondary">{tr("\u672A\u8BBE\u7F6E")}</Typography.Text>)}
                        </div>
                    </div>

                    <div className={styles.joinRow}>
                        <div className={styles.joinLabel}>{tr("\u4E16\u754C\u72B6\u6001")}</div>
                        <div className={styles.joinValue}>
                            <Typography.Text>
                                {info.hasWorlds
            ? trTpl("\u5171 {0} \u4E2A\u4E16\u754C\uFF0C\u8FD0\u884C\u4E2D {1} \u4E2A", info.totalWorlds, info.runningWorlds) : tr("\u5C1A\u672A\u521B\u5EFA\u4E16\u754C")}
                            </Typography.Text>
                        </div>
                    </div>
                </div>
            </Card>
        </div>);
}
