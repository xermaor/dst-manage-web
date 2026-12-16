import { lazy, Suspense, useState } from 'react';
import { Alert, Button, Dropdown, Modal, Space } from 'antd';
import { ClearOutlined, DeleteOutlined, MoreOutlined, PauseCircleOutlined, PlayCircleOutlined, SyncOutlined } from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { deleteWorld, fetchPreflight, submitWorldAction, worldKeys, type WorldAction } from '../../entities/world/queries';
import type { Preflight, World } from '../../entities/world/schemas';
import { message } from '../../lib/feedback';
import { tr, trTpl } from '../../shared/i18n/tr';
import { errorText } from './errors';
import type { WorldJobNotice } from './WorldOverviewTab';

const ConfirmAction = lazy(() => import('../../shared/ui/ConfirmAction'));

export default function WorldControls({ world, compact, onSubmitted }: {
    world: World;
    compact?: boolean;
    onSubmitted?: (job: WorldJobNotice) => void;
}) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { currentWorld, refresh } = useWorkspace();
    const [action, setAction] = useState<WorldAction | 'delete' | null>(null);
    const [busy, setBusy] = useState(false);
    const [blocked, setBlocked] = useState<Preflight | null>(null);
    const { uuid, running } = world;
    const name = world.name || uuid;
    const labels = { start: tr('启动'), stop: tr('停止'), restart: tr('重启'), clean: tr('清理存档'), delete: tr('删除世界') };
    const highRisk = action === 'delete' || action === 'clean';
    const openAction = async (next: WorldAction | 'delete') => {
        if (next === 'stop' || next === 'start') {
            setAction(next);
            return;
        }
        setBusy(true);
        try {
            const preflight = await fetchPreflight(uuid, next);
            if (preflight.canProceed) setAction(next);
            else setBlocked(preflight);
        } catch (error) {
            message.error(errorText(error, tr('操作前检查失败')));
        } finally {
            setBusy(false);
        }
    };
    const submit = async () => {
        if (!action) return;
        setBusy(true);
        try {
            const result = action === 'delete' ? await deleteWorld(uuid, name) : await submitWorldAction(uuid, action);
            const label = labels[action];
            message.success(trTpl('已提交{0}任务{1}', label, result.jobId ? ` #${result.jobId}` : ''));
            onSubmitted?.({ label, jobId: result.jobId });
            refresh();
            void queryClient.invalidateQueries({ queryKey: worldKeys.detail(uuid) });
            void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
            if (action === 'delete' && currentWorld?.uuid === uuid) navigate('/room', { replace: true });
        } finally {
            setBusy(false);
        }
    };
    const descriptions = {
        start: trTpl('仅启动当前世界：{0}', name),
        stop: tr('停止世界会中断当前游戏进程，在线玩家将被断开。'),
        restart: tr('重启会先停止该世界再重新启动，期间在线玩家将断开连接。'),
        clean: tr('清理操作会先备份当前世界目录，然后移除世界存档数据。请确认已了解操作影响。'),
        delete: tr('删除前会自动备份世界目录，完成后该世界将从房间中移除。运行中的世界无法删除。'),
    };
    const size = compact ? 'small' : 'middle';
    return (
        <Space wrap size={6}>
            <Button size={size} type={running ? 'default' : 'primary'} disabled={busy}
                icon={running ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={() => void openAction(running ? 'stop' : 'start')}>
                {running ? labels.stop : labels.start}
            </Button>
            <Button size={size} icon={<SyncOutlined />} disabled={busy} onClick={() => void openAction('restart')}>{labels.restart}</Button>
            <Dropdown trigger={['click']} disabled={busy} menu={{ items: [
                { key: 'clean', label: labels.clean, icon: <ClearOutlined />, disabled: running, danger: true,
                    title: running ? tr('世界正在运行，请先停止后再清理存档') : undefined, onClick: () => void openAction('clean') },
                { key: 'delete', label: labels.delete, icon: <DeleteOutlined />, disabled: running, danger: true,
                    title: running ? tr('世界正在运行，请先停止后再删除世界') : undefined, onClick: () => void openAction('delete') },
            ] }}>
                <Button size={size} icon={<MoreOutlined />} aria-label={tr('更多操作')} loading={busy} />
            </Dropdown>
            {action && <Suspense fallback={null}><ConfirmAction open risk={highRisk ? 'high' : action === 'start' ? 'low' : 'medium'}
                title={action === 'delete' ? trTpl('删除世界「{0}」', name) : action === 'clean'
                    ? trTpl('清理世界存档「{0}」', name) : trTpl('确认{0}世界「{1}」？', labels[action], name)} description={descriptions[action]}
                impact={highRisk ? tr('该操作不可撤销，请输入世界名称以确认。') : undefined}
                confirmText={highRisk ? name : undefined} okText={labels[action]}
                onCancel={() => { if (!busy) setAction(null); }} onConfirm={submit} onSuccess={() => setAction(null)} /></Suspense>}
            {blocked && <Modal open title={tr('操作预检未通过')} onCancel={() => setBlocked(null)}
                footer={<Button type="primary" onClick={() => setBlocked(null)}>{tr('我知道了')}</Button>}>
                <Alert type="error" showIcon title={name} description={blocked.blockers.map((item) => item.message || item.code).join('；')} />
                {blocked.warnings.map((item) => <Alert key={item.code} type="warning" showIcon title={item.message || item.code} />)}
                {blocked.backupRecommended && <p>{tr('建议在操作前先备份世界存档。')}</p>}
            </Modal>}
        </Space>
    );
}
