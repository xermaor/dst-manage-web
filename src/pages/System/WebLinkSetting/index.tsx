import { Button, Form, Input, Modal, Popconfirm, Space, Table, type TableColumnsType } from "antd";
import { message } from '../../../lib/feedback';
import { useEffect, useState } from "react";
import {useTranslation} from "react-i18next";
import {addWebLink, deleteWebLink, getWebLinks} from "../../../api/validated/webLink";
import {getErrorText} from "../../../lib/http";

interface WebLinkItem {
    ID: number | string;
    title: string;
    url: string;
    width: string | number;
    height: string | number;
}

interface WebLinkFormValues {
    title: string;
    url: string;
    width: string;
    height: string;
}

interface ModalProps {
    isModalOpen: boolean;
    setIsModalOpen: (open: boolean) => void;
}

interface FormValidationError {
    errorFields: { errors: string[] }[];
}


export default () => {
    const {t} = useTranslation()
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [data, setData] = useState<WebLinkItem[]>([]);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const dataSource = data.slice(startIndex, endIndex);

    const [isOpenAddJobTask, setIsOpenAddJobTask] = useState(false)

    function getJobTaskList() {
        getWebLinks()
            .then((links) => {
                setData(links as WebLinkItem[])
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error))
            })
    }

    useEffect(() => {
        getJobTaskList()
    }, [])

    const columns: TableColumnsType<WebLinkItem> = [
        {
            title: t('setting.webLinkSetting.field.title'),
            dataIndex: 'title',
            key: 'title',
        },
        {
            title: t('setting.webLinkSetting.field.url'),
            dataIndex: 'url',
            key: 'url',
        },
        {
            title: t('setting.webLinkSetting.field.width'),
            dataIndex: 'width',
            key: 'width',
        },
        {
            title: t('setting.webLinkSetting.field.height'),
            dataIndex: 'height',
            key: 'height',
        },
        {
            title: t('panel.action'),
            key: 'action',
            render: (_text, record) => (
                <Space size="middle">

                    <Popconfirm
                        title={t('setting.webLinkSetting.delete.title')}
                        description={t('setting.webLinkSetting.delete.desc')}
                        onConfirm={() => {
                            void deleteWebLink(record.ID)
                                .then(() => {
                                    message.success(t('setting.webLinkSetting.delete.ok'))
                                    getJobTaskList()
                                })
                                .catch((error: unknown) => {
                                    message.error(getErrorText(error, t('setting.webLinkSetting.delete.error')))
                                })
                        }}
                        onCancel={() => {

                        }}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                    >
                        <Button type="link" danger>{t('backup.delete')}</Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ]

    const AddWebLinkModal = ({isModalOpen, setIsModalOpen}: ModalProps) => {

        const [form] = Form.useForm<WebLinkFormValues>()
        const handleOk = () => {
            form.validateFields().then(() => {
                setIsModalOpen(false);
            }).catch((err: FormValidationError) => {
                // 验证不通过时进入
                message.error(err.errorFields[0].errors[0])
            });
            const data = form.getFieldsValue()
            void addWebLink(data)
                .then(() => {
                    getJobTaskList()
                    message.success(t('setting.webLinkSetting.create.ok'))
                })
                .catch((err: unknown) => {
                    message.error(getErrorText(err, t('setting.webLinkSetting.create.error')))
                })
        };

        return (
            <Modal title={t('setting.webLinkSetting.create.title')} open={isModalOpen} onOk={handleOk} onCancel={() => setIsModalOpen(false)}>
                <Form
                    form={form}
                    layout="horizontal"
                    labelCol={{
                        span: 6,
                    }}
                >
                    <Form.Item
                        label={t('setting.webLinkSetting.field.title')}
                        name='title'
                        rules={[{required: true, message: t('setting.webLinkSetting.form.title.required'),},]}
                    >
                        <Input placeholder={t('setting.webLinkSetting.form.title.required')}
                        />
                    </Form.Item>

                    <Form.Item
                        label={t('setting.webLinkSetting.field.url')}
                        name='url'
                        rules={[{required: true, message: t('setting.webLinkSetting.form.url.required'),},]}
                    >
                        <Input placeholder={t('setting.webLinkSetting.form.url.required')}
                        />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.webLinkSetting.field.width')}
                        name='width'
                        rules={[{required: true, message: t('setting.webLinkSetting.form.width.required'),},]}
                    >
                        <Input placeholder={t('setting.webLinkSetting.form.width.required')}
                        />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.webLinkSetting.field.height')}
                        name='height'
                        rules={[{required: true, message: t('setting.webLinkSetting.form.height.required'),},]}
                    >
                        <Input placeholder={t('setting.webLinkSetting.form.height.required')}
                        />
                    </Form.Item>

                </Form>
            </Modal>
        )
    }

    return (<>
                <div>
                    <Space size={16} wrap>
                        <Button type="primary" onClick={() => {
                            setIsOpenAddJobTask(true)
                        }}>
                            {t('setting.webLinkSetting.add')}
                        </Button>
                    </Space>
                </div>
                <br/>
                <Table
                    scroll={{
                        x: 600,
                    }}
                    columns={columns}
                    dataSource={dataSource}
                    pagination={{
                        current: currentPage,
                        pageSize,
                        total: data.length,
                        onChange: setCurrentPage,
                        showSizeChanger: true,
                        onShowSizeChange: (_current, size) => setPageSize(size),
                    }}
                />
            <AddWebLinkModal isModalOpen={isOpenAddJobTask} setIsModalOpen={setIsOpenAddJobTask}/>
    </>)
}