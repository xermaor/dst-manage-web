import { useLocation, useNavigate } from 'react-router-dom';
import { HomeOutlined, RightOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { useWorkspace } from '../app/providers/useWorkspace';
import { tr } from '../shared/i18n/tr';
import { workspaceLinks } from '../shared/workspace/links';
import { switchWorldTarget } from '../shared/workspace/selection';
import styles from './WorkspaceBar.module.css';

export function WorldPicker({ onChange }: { onChange: (uuid: string) => void }) {
    const { worlds, currentWorld } = useWorkspace();
    return <span className={styles.picker}>
        <span className="status-dot" aria-hidden data-status={currentWorld?.running ? 'running' : currentWorld?.status} />
        <select aria-label={tr('切换当前世界')} value={currentWorld?.uuid ?? ''} disabled={!worlds.length}
            onChange={(event) => onChange(event.target.value)}>
            {!currentWorld && <option value="" disabled>{tr('选择世界')}</option>}
            {worlds.map((world) => <option key={world.uuid} value={world.uuid}
                title={`${world.name || world.uuid} · ${world.running ? tr('运行中') : tr('已停止')}`}>
                {world.name && world.name !== world.uuid ? `${world.name} (${world.uuid})` : world.uuid}
            </option>)}
        </select>
    </span>;
}

export default function WorkspaceBar() {
    const navigate = useNavigate();
    const location = useLocation();
    const { clusterName, worlds, currentWorld, loading } = useWorkspace();
    const home = workspaceLinks.room('runtime', currentWorld?.uuid);
    return (
        <nav className={styles.bar} aria-label={tr('工作台上下文')}>
            <button type="button" className={styles.room} title={tr('进入房间管理')} onClick={() => navigate(home)}>
                <HomeOutlined />
                <span>{clusterName || tr('当前房间')}</span>
            </button>
            <RightOutlined className={styles.divider} aria-hidden />
            {worlds.length || loading ? (
                <WorldPicker onChange={(uuid) => navigate(switchWorldTarget(location, uuid))} />
            ) : (
                <Button type="link" size="small" onClick={() => navigate(workspaceLinks.worlds())}>
                    {tr('世界管理')}
                </Button>
            )}
        </nav>
    );
}
