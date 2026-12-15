import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Input, Select, Space, Spin } from 'antd';
import { message } from '../../../lib/feedback';
import { ReloadOutlined, SendOutlined } from '@ant-design/icons';
import { sendLevelCommand } from '../../../api/validated/game';
import { getErrorText } from '../../../lib/http';
import { useLevelsStore } from '../../../store/useLevelsStore';
import OtherIOrder from '../../TooManyItemsPlus/OtherIOrder';
import PageShell from '../../../components/ui/PageShell';
import styles from './index.module.css';

interface LevelInfo {
    key: string;
    levelName: string;
}

export default function RemoteControl() {
    const { t } = useTranslation();
    const levels = useLevelsStore((state) => state.levels) as unknown as LevelInfo[];
    const [levelUuid, setLevelUuid] = useState('');
    const [command, setCommand] = useState('');
    const [announcement, setAnnouncement] = useState('');
    const [pending, setPending] = useState(false);
    const [history, setHistory] = useState<string[]>(() => {
        try {
            const parsed = JSON.parse(localStorage.getItem('history') ?? 'null') as string[] | null;
            return parsed ?? [];
        } catch {
            return [];
        }
    });
    const activeLevelUuid = levelUuid || levels[0]?.key || '';

    const addHistory = (text: string) => {
        if (!text || history.includes(text)) return;
        const next = [...history, text].slice(-50);
        setHistory(next);
        localStorage.setItem('history', JSON.stringify(next));
    };

    const runCommand = async (text: string, recordHistory = true) => {
        if (!activeLevelUuid) {
            message.warning(t('panel.command.levelRequired', { defaultValue: '请选择世界' }));
            return;
        }
        setPending(true);
        try {
            await sendLevelCommand(activeLevelUuid, text);
            message.success(t('panel.command.send.success'));
            if (recordHistory) addHistory(text);
        } catch (error) {
            message.error(getErrorText(error, t('panel.command.send.error')));
        } finally {
            setPending(false);
        }
    };

    return (
        <PageShell>
            <Spin spinning={pending} description={t('panel.command.sending')}>
                <OtherIOrder />
                <div className={styles.topSpacing}>
                    <Alert
                        type="info"
                        showIcon
                        title={t('panel.remote.target', { defaultValue: '命令将发送到当前选择的世界' })}
                    />
                </div>
                <Space wrap className={styles.targetRow}>
                    <Select
                        value={activeLevelUuid || undefined}
                        className={styles.levelSelect}
                        placeholder={t('panel.levelName')}
                        onChange={setLevelUuid}
                        options={levels.map((level) => ({ value: level.key, label: level.levelName }))}
                    />
                </Space>
                <Input.TextArea
                    rows={4}
                    value={command}
                    onChange={(event) => setCommand(event.target.value)}
                    placeholder={t('panel.remote.commandPlaceholder', { defaultValue: '输入控制台命令' })}
                    className={styles.codeInput}
                />
                <div className={styles.actionBar}>
                    <Space wrap>
                        <Button
                            type="primary"
                            icon={<SendOutlined />}
                            onClick={() => void runCommand(command)}
                            disabled={pending || !command.trim()}
                        >
                            {t('panel.remote.send.command')}
                        </Button>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={() => void runCommand(command)}
                            disabled={pending || !command.trim()}
                        >
                            {t('panel.remote.runAgain', { defaultValue: '再次发送' })}
                        </Button>
                    </Space>
                </div>
                <div className={styles.broadcastBar}>
                    <Alert
                        type="info"
                        showIcon
                        title={t('panel.remote.broadcast', { defaultValue: '向大厅广播公告' })}
                    />
                </div>
                <Input.TextArea
                    rows={4}
                    value={announcement}
                    onChange={(event) => setAnnouncement(event.target.value)}
                    placeholder={t('panel.remote.messagePlaceholder', { defaultValue: '输入广播消息' })}
                    className={styles.announcementInput}
                />
                <Button
                    type="primary"
                    icon={<SendOutlined />}
                    onClick={() => void runCommand(`c_announce("${announcement}")`)}
                    disabled={pending || !announcement.trim()}
                    className={styles.sendButton}
                >
                    {t('panel.remote.send.message')}
                </Button>
            </Spin>
        </PageShell>
    );
}
