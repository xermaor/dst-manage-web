import {useEffect, useState} from 'react';
import {Modal, Image, Row, Col, message, Empty, Button, Card, Radio} from 'antd';
import {useTranslation} from 'react-i18next';
import {getModCommandIndexApi, getModCommandFileApi, ModCommandItem} from '../api/modCommandApi';
import {base64ToUtf8} from '../utils/encoding';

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

    useEffect(() => {
        if (open) {
            loadModCommands();
        }
    }, [open]);

    const loadModCommands = async () => {
        setLoading(true);
        try {
            const response = await getModCommandIndexApi();
            if (response.data) {
                const decoded = base64ToUtf8(response.data);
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
    };

    const handleSelect = async (command: ModCommandItem) => {
        setFetchingFile(true);
        try {
            const response = await getModCommandFileApi(command.file);
            if (response.data) {
                const data = JSON.parse(base64ToUtf8(response.data)) as Record<string, unknown>;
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
                    style={{width: '100%'}}
                >
                    <Row gutter={[16, 16]}>
                        {modCommands.map((cmd) => (
                            <Col xs={24} sm={24} md={12} lg={12} xl={12} key={cmd.file}>
                                <Radio value={cmd.file} style={{width: '100%'}}>
                                    <Card hoverable title={cmd.name} style={{width: '100%'}}>
                                        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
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
                    if (selectedFile) handleSelect(selectedFile);
                }}>
                    {t('remoteImport.import')}
                </Button>
                <br/>
                <Button type="primary" loading={fetchingFile} disabled={!selectedFile} block onClick={()=>{
                    if (selectedFile) handleSelect(selectedFile);
                }}>
                    {t('remoteImport.import')}
                </Button>
            </div>
        </Modal>
    );
}
