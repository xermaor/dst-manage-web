import { useState, type ReactNode } from 'react';
import { App, Modal } from 'antd';
import { HomeOutlined, RightOutlined } from '@ant-design/icons';
import { useLocation, useMatch, useNavigate, type Location } from 'react-router-dom';
import { useWorkspace } from '../app/providers/useWorkspace';
import { WorldPicker } from './WorkspaceBar';
import { tr } from '../shared/i18n/tr';
import { DialogDrafts } from '../shared/workspace/dialogDraft';
import { workspaceLinks } from '../shared/workspace/links';
import { switchWorldTarget } from '../shared/workspace/selection';
import styles from './WorkspaceDialog.module.css';

function roomTitle(tab: string | null) {
    switch (tab) {
        case 'config': return tr('房间配置');
        case 'access': return tr('访问名单');
        case 'join': return tr('加入信息');
        case 'health': return tr('房间健康');
    }
}

function worldTitle(tab?: string) {
    switch (tab) {
        case 'config': return tr('世界配置');
        case 'generation': return tr('世界模板');
        case 'map': return tr('世界地图');
        case 'logs': return tr('日志');
        case 'console': return tr('控制台');
        case 'backups': return tr('存档概览');
        default: return tr('世界详情');
    }
}

export default function WorkspaceDialog({ origin, children }: { origin: Location | null; children: ReactNode }) {
    const location = useLocation();
    const navigate = useNavigate();
    const { modal, message } = App.useApp();
    const { clusterName, worlds, currentWorld } = useWorkspace();
    const [drafts] = useState(() => new Set<{ dirty: boolean; saving: boolean }>());
    const worldRoute = useMatch('/worlds/:uuid/:tab?');
    const { pathname, search } = location;
    const roomTab = pathname === '/room/access' ? 'access' : pathname === '/room' ? new URLSearchParams(search).get('tab') : null;
    const modEditor = useMatch('/tools/mod-selector');
    const title = modEditor ? tr('模组配置') : worldRoute ? worldTitle(worldRoute.params.tab) : roomTitle(roomTab);
    const canSwitch = modEditor || (worldRoute && worldRoute.params.tab !== 'generation');
    const uuid = currentWorld?.uuid;
    const guard = (proceed: () => void) => {
        if (!drafts.size) return proceed();
        if (Array.from(drafts).some((draft) => draft.saving)) {
            void message.info(tr('正在保存，请稍候'));
            return;
        }
        modal.confirm({
            title: tr('放弃未保存的修改？'),
            okText: tr('放弃修改'),
            okButtonProps: { danger: true },
            cancelText: tr('取消'),
            onOk: proceed,
        });
    };
    const close = () => {
        const original = origin && new URLSearchParams(origin.search);
        let target = origin ? origin.pathname + origin.search : workspaceLinks.room('runtime', uuid);
        if (origin && uuid && original && !original.has('scope') &&
            (original.has('world') || original.has('level')) && original.get('world') !== uuid) {
            target = switchWorldTarget(origin, uuid);
        }
        navigate(target, { replace: true });
    };
    const width = roomTab === 'config' ? 980 : roomTab ? 820 : worldRoute ? 1080 : 1240;
    return (
        <Modal
            open centered footer={null} width={width}
            className={styles.dialog}
            onCancel={() => guard(close)}
            title={<div className={styles.title}>
                <span className={styles.room}><HomeOutlined />{clusterName || tr('当前房间')}</span>
                {canSwitch && worlds.length > 0 && <>
                    <RightOutlined className={styles.divider} />
                    <WorldPicker onChange={(value) => guard(() => navigate(switchWorldTarget(location, value), { replace: true }))} />
                </>}
                {title && <><RightOutlined className={styles.divider} /><span>{title}</span></>}
            </div>}
        >
            <DialogDrafts.Provider value={drafts} key={roomTab ?? pathname}>
                {children}
            </DialogDrafts.Provider>
        </Modal>
    );
}
