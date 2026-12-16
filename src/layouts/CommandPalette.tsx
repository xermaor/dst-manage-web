import { useMemo, useState } from 'react';
import { Input, List, Modal, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { NAV_ENTRIES, navTarget, type NavLeaf } from './navigation';
import { useWorkspace } from '../app/providers/useWorkspace';
import styles from './CommandPalette.module.css';

export interface CommandPaletteProps {
    open: boolean;
    onClose: () => void;
}

export default function CommandPalette({ open, onClose }: CommandPaletteProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { currentWorld } = useWorkspace();
    const [query, setQuery] = useState('');

    const results = useMemo(() => {
        const keyword = query.trim().toLowerCase();
        if (!keyword) return NAV_ENTRIES;
        return NAV_ENTRIES.filter((entry) => {
            const label = t(entry.labelKey);
            return (
                label.toLowerCase().includes(keyword) ||
                entry.path.toLowerCase().includes(keyword) ||
                entry.key.toLowerCase().includes(keyword)
            );
        });
    }, [query, t]);

    const select = (entry: NavLeaf) => {
        navigate(navTarget(entry, currentWorld?.uuid) ?? entry.path);
        setQuery('');
        onClose();
    };

    return (
        <Modal
            open={open}
            onCancel={() => {
                setQuery('');
                onClose();
            }}
            footer={null}
            title={t('nav.commandPalette')}
            width={560}
            destroyOnHidden
        >
            <Input
                autoFocus
                allowClear
                prefix={<SearchOutlined />}
                placeholder={t('commandPalette.placeholder')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onPressEnter={() => {
                    if (results.length > 0) select(results[0]);
                }}
            />
            <List
                className={styles.list}
                dataSource={results}
                locale={{
                    emptyText: (
                        <Typography.Text type="secondary">
                            {t('commandPalette.empty')}
                        </Typography.Text>
                    ),
                }}
                renderItem={(entry) => (
                    <List.Item
                        className={styles.item}
                        onClick={() => select(entry)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                select(entry);
                            }
                        }}
                    >
                        <span className={styles.itemIcon} aria-hidden="true">{entry.icon}</span>
                        <span className={styles.itemBody}>
                            <span className={styles.itemLabel}>{t(entry.labelKey)}</span>
                            <span className={styles.itemPath}>{navTarget(entry, currentWorld?.uuid)}</span>
                        </span>
                    </List.Item>
                )}
            />
        </Modal>
    );
}
