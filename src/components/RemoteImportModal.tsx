import {useCallback, useEffect, useState} from 'react';
import { Modal, Image, Row, Col, Empty, Button, Card, Radio } from 'antd';
import { message } from '../lib/feedback';
import {useTranslation} from 'react-i18next';
import {getModCommandFile, getModCommandIndex, type ModCommandItem} from '../api/validated/mod';
import {base64ToUtf8} from '../utils/encoding';
import styles from './RemoteImportModal.module.css';

interface RemoteImportModalProps {
    open: boolean;
    onCancel: () => void;
    onImport: (data: Record<string, unknown>) => void;
}

export default function RemoteImportModal({open, onCancel, onImport}: RemoteImportModalProps) {
    const {t} = useTranslation();
    const [loading, setLoading] = useState<boolean>(true);
    const [modCommands, setModCommands] = useState<ModCommandItem[]>([]);
    const [fetchingFile, setFetchingFile] = useState<boolean>(false);
    const [selectedFile, setSelectedFile] = useState<ModCommandItem | null>(null);

    const loadModCommands = useCallback(async () => {
        try {
            const encoded = await getModCommandIndex();
            if (encoded) {
                const decoded = base64ToUtf8(encoded);
                const data = JSON.parse(decoded) as ModCommandItem[];
                setModCommands(data);
            } else {
                message.error(t('remoteImport.fetchListError'));
            }
        } catch (error) {
            console.error('Error loading mod commands:', error);
            message.error(t('remoteImport.fetchListError'));
        } finally {
            setLoading(false);
        }
    }, [t]);

    useEffect(() => {
        if (open) {
            void Promise.resolve().then(() => loadModCommands());
        }
    }, [open, loadModCommands]);

    const handleSelect = async (command: ModCommandItem) => {
        setFetchingFile(true);
        try {
            const encoded = await getModCommandFile(command.file);
            if (encoded) {
                const data = JSON.parse(base64ToUtf8(encoded)) as Record<string, unknown>;
                onImport(data);
            } else {
                message.error(t('remoteImport.fetchFileError'));
            }
        } catch (error) {
            console.error('Error importing mod command:', error);
            message.error(t('tool.share.importError'));
        } finally {
            setFetchingFile(false);
        }
    };

    return (
        <Modal
            title={t('remoteImport.title')}
            open={open}
            onCancel={onCancel}
            footer={null}
            width={800}
        >
            <div>
                {modCommands.length === 0 && !loading && (
                    <Empty description={t('remoteImport.noAvailable')}/>
                )}
                <Radio.Group
                    value={selectedFile?.file}
                    onChange={(event) => setSelectedFile(modCommands.find((command) => command.file === event.target.value) ?? null)}
                    className={styles.fullWidth}
                >
                    <Row gutter={[16, 16]}>
                        {modCommands.map((cmd) => (
                            <Col xs={24} sm={24} md={12} lg={12} xl={12} key={cmd.file}>
                                <Radio value={cmd.file} className={styles.fullWidth}>
                                    <Card hoverable title={cmd.name} className={styles.fullWidth}>
                                        <div className={styles.cardRow}>
                                            <Image src={cmd.image} alt={cmd.name} preview={false} width={64} height={64}/>
                                            <span>{cmd.desc}</span>
                                        </div>
                                    </Card>
                                </Radio>
                            </Col>
                        ))}
                    </Row>
                </Radio.Group>
                <br/>
                <Button type="primary" loading={fetchingFile} disabled={!selectedFile} block onClick={() => {
                    if (selectedFile) void handleSelect(selectedFile);
                }}>
                    {t('remoteImport.import')}
                </Button>
            </div>
        </Modal>
    );
}
