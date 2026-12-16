import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { Alert, Modal, Space, Tag, Typography } from 'antd';
import { actionDescription, actionLabel, distinctWorlds, riskColor, riskLabel, } from '../../entities/player/helpers';
import type { ActionMeta, OperationResponse } from '../../entities/player/schemas';
import type { OnlinePlayer } from '../../entities/player/helpers';
import ActionExecutionPanel from './ActionExecutionPanel';
import styles from './PlayersPage.module.css';
export interface BatchActionModalProps {
    open: boolean;
    action: ActionMeta | null;
    players: readonly OnlinePlayer[];
    worldNames: Record<string, string>;
    onCancel: () => void;
    onOpenJobs?: () => void;
    onSuccess?: (response: OperationResponse) => void;
}
export default function BatchActionModal({ open, action, players, worldNames, onCancel, onOpenJobs, onSuccess, }: BatchActionModalProps) {
    if (!action)
        return null;
    const worlds = distinctWorlds(players);
    const sameWorld = worlds.length <= 1;
    const worldUuid = sameWorld ? worlds[0] ?? '' : '';
    const blockedByWorlds = action.onlineOnly && !sameWorld;
    return (<Modal open={open} onCancel={onCancel} footer={null} width={680} destroyOnHidden title={trTpl("\u6279\u91CF\u64CD\u4F5C\uFF1A{0}", actionLabel(action))}>
            <div className={styles.batchModalBody}>
                <Space size={6} wrap>
                    <Tag color={riskColor(action.risk)}>{riskLabel(action.risk)}</Tag>
                    <Tag>{players.length}{tr("\u540D\u73A9\u5BB6")}</Tag>
                    {worlds.length > 0 ? (<Tag color="blue">
                            {worlds.map((world) => worldNames[world] || world).join(' / ')}
                        </Tag>) : null}
                </Space>
                {actionDescription(action) ? (<Typography.Paragraph type="secondary" className={styles.actionDesc}>
                        {actionDescription(action)}
                    </Typography.Paragraph>) : null}

                <div className={styles.batchTargets}>
                    <Typography.Text strong>{tr("\u76EE\u6807\u73A9\u5BB6")}</Typography.Text>
                    <div className={styles.batchTargetList}>
                        {players.map((player) => (<div key={`${player.worldUuid}-${player.kuId}`} className={styles.batchTargetRow}>
                                <Space size={6} wrap>
                                    <Typography.Text>{player.name || player.kuId}</Typography.Text>
                                    <Typography.Text code copyable={{ text: player.kuId }}>
                                        {player.kuId}
                                    </Typography.Text>
                                </Space>
                                <Typography.Text type="secondary">
                                    {worldNames[player.worldUuid] || player.worldUuid || tr("\u672A\u77E5\u4E16\u754C")}
                                </Typography.Text>
                            </div>))}
                    </div>
                </div>

                {blockedByWorlds ? (<Alert type="warning" showIcon title={tr("\u6240\u9009\u73A9\u5BB6\u6765\u81EA\u591A\u4E2A\u4E16\u754C")} description={tr("\u4EC5\u5728\u7EBF\u52A8\u4F5C\u8981\u6C42\u6240\u6709\u76EE\u6807\u4F4D\u4E8E\u540C\u4E00\u4E16\u754C\u3002\u8BF7\u6309\u4E16\u754C\u5206\u522B\u9009\u62E9\u73A9\u5BB6\uFF0C\u6216\u6539\u7528\u7BA1\u7406\u7C7B\u52A8\u4F5C\u3002")}/>) : null}

                <ActionExecutionPanel key={`${action.id}:${players.map((player) => player.kuId).join(',')}`} action={action} targets={players.map((player) => ({
            kuId: player.kuId,
            name: player.name,
            worldUuid: player.worldUuid,
        }))} worldUuid={worldUuid} canExecute={!blockedByWorlds} unavailableReason={blockedByWorlds ? tr("\u6240\u9009\u73A9\u5BB6\u6765\u81EA\u591A\u4E2A\u4E16\u754C\uFF0C\u5728\u7EBF\u52A8\u4F5C\u4EC5\u652F\u6301\u540C\u4E00\u4E16\u754C\u3002") : undefined} onOpenJobs={onOpenJobs} onSuccess={onSuccess}/>
            </div>
        </Modal>);
}
