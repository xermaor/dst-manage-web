import { tr } from "../../shared/i18n/tr.ts";
import { Button, Card, Space, Typography } from 'antd';
import { CheckCircleFilled, LoadingOutlined, MinusCircleOutlined, } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import type { RoomOverview } from '../../entities/room/schemas';
import styles from './RoomPage.module.css';
export interface InitGuideProps {
    overview?: RoomOverview;
    configReady: boolean;
    configLoading: boolean;
    onOpenConfig: () => void;
}
interface GuideStep {
    key: string;
    title: string;
    description: string;
    done: boolean;
    optional?: boolean;
    actionLabel?: string;
    onAction?: () => void;
}
export default function InitGuide({ overview, configReady, configLoading, onOpenConfig, }: InitGuideProps) {
    const navigate = useNavigate();
    const worlds = overview?.worlds ?? [];
    const worldReady = worlds.length > 0;
    const luaJitReady = Boolean(overview?.luaJit?.installed);
    const started = (overview?.runningWorlds ?? 0) > 0;
    const steps: GuideStep[] = [
        {
            key: 'game-dir',
            title: tr("\u68C0\u67E5\u6E38\u620F\u76EE\u5F55"),
            description: tr("\u786E\u8BA4 DST \u670D\u52A1\u7AEF\u5B89\u88C5\u8DEF\u5F84\u3001\u8FD0\u884C\u6743\u9650\u4E0E\u78C1\u76D8\u7A7A\u95F4\u6B63\u5E38\u3002"),
            done: true,
            optional: true,
            actionLabel: tr("\u7CFB\u7EDF\u8BBE\u7F6E"),
            onAction: () => navigate('/system/config'),
        },
        {
            key: 'config',
            title: tr("\u914D\u7F6E\u623F\u95F4"),
            description: tr("\u8BBE\u7F6E\u623F\u95F4\u540D\u79F0\u3001\u4EBA\u6570\u4E0A\u9650\u3001\u6E38\u620F\u6A21\u5F0F\u3001\u7AEF\u53E3\u4E0E Token\u3002"),
            done: configReady,
            actionLabel: tr("\u524D\u5F80\u914D\u7F6E"),
            onAction: onOpenConfig,
        },
        {
            key: 'worlds',
            title: tr("\u521B\u5EFA\u6216\u786E\u8BA4\u4E16\u754C"),
            description: tr("\u81F3\u5C11\u9700\u8981\u4E00\u4E2A\u4E3B\u4E16\u754C\uFF08Master\uFF09\uFF0C\u6D1E\u7A74\u4E16\u754C\u4E3A\u53EF\u9009\u5206\u7247\u3002"),
            done: worldReady,
            actionLabel: tr("\u4E16\u754C\u7BA1\u7406"),
            onAction: () => navigate('/worlds'),
        },
        {
            key: 'luajit',
            title: tr("\u53EF\u9009 LuaJIT \u52A0\u901F"),
            description: tr("\u5B89\u88C5 LuaJIT \u53EF\u964D\u4F4E\u670D\u52A1\u7AEF CPU \u5360\u7528\uFF0C\u4E0D\u5B89\u88C5\u4E5F\u53EF\u6B63\u5E38\u8FD0\u884C\u3002"),
            done: luaJitReady,
            optional: true,
            actionLabel: tr("\u524D\u5F80 LuaJIT"),
            onAction: () => navigate('/system/luajit'),
        },
        {
            key: 'start',
            title: tr("\u542F\u52A8\u623F\u95F4"),
            description: tr("\u5728\u300C\u6982\u89C8\u4E0E\u542F\u52A8\u300D\u4E2D\u542F\u52A8\u5168\u90E8\u4E16\u754C\uFF0C\u968F\u540E\u73A9\u5BB6\u5373\u53EF\u52A0\u5165\u3002"),
            done: started,
        },
    ];
    return (<Card size="small" title={tr("\u521D\u59CB\u5316\u5F15\u5BFC")} className={styles.initGuide} extra={<Typography.Text type="secondary">{tr("\u5B8C\u6210\u4EE5\u4E0B\u6B65\u9AA4\u5373\u53EF\u5F00\u59CB\u4F7F\u7528\u623F\u95F4")}</Typography.Text>}>
            <div className={styles.checklist}>
                {steps.map((step, index) => {
            const icon = step.done ? (<CheckCircleFilled className={styles.checkDone}/>) : step.key === 'config' && configLoading ? (<LoadingOutlined className={styles.checkPending}/>) : step.optional ? (<MinusCircleOutlined className={styles.checkOptional}/>) : (<MinusCircleOutlined className={styles.checkPending}/>);
            return (<div key={step.key} className={styles.checklistItem}>
                            <div className={styles.checklistIndex}>{index + 1}</div>
                            <div className={styles.checklistIcon}>{icon}</div>
                            <div className={styles.checklistBody}>
                                <div className={styles.checklistTitle}>
                                    <Typography.Text strong>{step.title}</Typography.Text>
                                    {step.optional ? (<Typography.Text type="secondary">{tr("\uFF08\u53EF\u9009\uFF09")}</Typography.Text>) : null}
                                </div>
                                <Typography.Text type="secondary" className={styles.checklistDesc}>
                                    {step.description}
                                </Typography.Text>
                            </div>
                            {step.actionLabel && step.onAction ? (<Space className={styles.checklistActions}>
                                    <Button size="small" onClick={step.onAction}>
                                        {step.actionLabel}
                                    </Button>
                                </Space>) : null}
                        </div>);
        })}
            </div>
        </Card>);
}
