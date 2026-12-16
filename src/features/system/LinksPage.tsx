import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Form, Input, Modal, Space, Typography, type TableColumnsType, } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import DataTable from '../../shared/ui/DataTable';
import { message } from '../../lib/feedback';
import { describeSystemError, formatDateTime, validateWebLinkInput, } from '../../entities/system/helpers';
import { createWebLink, deleteWebLink, fetchWebLinks, systemKeys, updateWebLink, type WebLink, } from '../../entities/system/api';
import styles from './system.module.css';
interface WebLinkFormValues {
    title: string;
    url: string;
    width?: string;
    height?: string;
}
function isFormValidationError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'errorFields' in error;
}
export default function LinksPage() {
    const queryClient = useQueryClient();
    const [form] = Form.useForm<WebLinkFormValues>();
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<WebLink | null>(null);
    const [saving, setSaving] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<WebLink | null>(null);
    const linksQuery = useQuery({
        queryKey: systemKeys.webLinks,
        queryFn: fetchWebLinks,
        staleTime: 0,
        retry: false,
    });
    const links = linksQuery.data ?? [];
    const errorInfo = describeSystemError(linksQuery.error, tr("\u52A0\u8F7D\u5916\u94FE\u5217\u8868\u5931\u8D25"));
    const refresh = () => {
        void queryClient.invalidateQueries({ queryKey: systemKeys.webLinks });
    };
    const openCreate = () => {
        setEditing(null);
        form.resetFields();
        form.setFieldsValue({ title: '', url: '', width: '', height: '' });
        setModalOpen(true);
    };
    const openEdit = (link: WebLink) => {
        setEditing(link);
        form.resetFields();
        form.setFieldsValue({
            title: link.title,
            url: link.url,
            width: link.width,
            height: link.height,
        });
        setModalOpen(true);
    };
    const submit = async () => {
        let values: WebLinkFormValues;
        try {
            values = await form.validateFields();
        }
        catch {
            return;
        }
        const parsed = validateWebLinkInput({
            title: values.title ?? '',
            url: values.url ?? '',
            width: values.width ?? '',
            height: values.height ?? '',
        });
        if (!parsed.ok) {
            const field = parsed.field === 'url' || parsed.field === 'title' || parsed.field === 'height'
                ? parsed.field
                : 'width';
            form.setFields([{ name: field, errors: [parsed.message] }]);
            return;
        }
        setSaving(true);
        try {
            if (editing) {
                await updateWebLink(editing.id, parsed.value);
                message.success(tr("\u5916\u94FE\u5DF2\u66F4\u65B0"));
            }
            else {
                await createWebLink(parsed.value);
                message.success(tr("\u5916\u94FE\u5DF2\u521B\u5EFA"));
            }
            setModalOpen(false);
            refresh();
        }
        catch (error) {
            if (isFormValidationError(error))
                return;
            message.error(describeSystemError(error, tr("\u4FDD\u5B58\u5916\u94FE\u5931\u8D25")).message);
        }
        finally {
            setSaving(false);
        }
    };
    const handleDelete = async () => {
        if (!deleteTarget)
            return;
        try {
            await deleteWebLink(deleteTarget.id);
            message.success(tr("\u5916\u94FE\u5DF2\u5220\u9664"));
            refresh();
        }
        catch (error) {
            throw describeSystemError(error, tr("\u5220\u9664\u5916\u94FE\u5931\u8D25")).message;
        }
    };
    const columns: TableColumnsType<WebLink> = [
        {
            title: tr("\u6807\u9898"),
            dataIndex: 'title',
            key: 'title',
            render: (title: string) => <Typography.Text strong>{title}</Typography.Text>,
        },
        {
            title: tr("\u94FE\u63A5\u5730\u5740"),
            dataIndex: 'url',
            key: 'url',
            render: (url: string) => (<a href={url} target="_blank" rel="noreferrer" className={styles.mono}>
                    {url}
                </a>),
        },
        {
            title: tr("\u5D4C\u5165\u5C3A\u5BF8"),
            key: 'size',
            width: 140,
            render: (_value, link) => `${link.width || '100%'} × ${link.height || tr("\u81EA\u52A8")}`,
        },
        {
            title: tr("\u66F4\u65B0\u65F6\u95F4"),
            dataIndex: 'updatedAt',
            key: 'updatedAt',
            width: 170,
            render: (value: string) => formatDateTime(value),
        },
        {
            title: tr("\u64CD\u4F5C"),
            key: 'actions',
            width: 140,
            render: (_value, link) => (<Space wrap size={4}>
                    <Button size="small" onClick={() => openEdit(link)}>{tr("\u7F16\u8F91")}</Button>
                    <Button size="small" danger onClick={() => setDeleteTarget(link)}>{tr("\u5220\u9664")}</Button>
                </Space>),
        },
    ];
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5916\u94FE\u7BA1\u7406")} description={tr("\u7BA1\u7406\u7528\u4E8E\u5D4C\u5165\u9875\u9762\u6216\u5BFC\u822A\u7684\u5916\u94FE\uFF0C\u6807\u9898\u6700\u957F 128 \u4E2A\u5B57\u7B26\uFF0C\u94FE\u63A5\u4EC5\u652F\u6301 http/https \u4E14\u4E0D\u80FD\u5305\u542B\u7528\u6237\u540D\u5BC6\u7801\u3002")} actions={<>
                        <Button icon={<ReloadOutlined />} loading={linksQuery.isFetching} onClick={() => void linksQuery.refetch()}>{tr("\u5237\u65B0")}</Button>
                        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{tr("\u65B0\u589E\u5916\u94FE")}</Button>
                    </>}/>

            {linksQuery.isLoading && !linksQuery.data ? (<StateView status="loading" rows={5}/>) : linksQuery.isError && !linksQuery.data ? (<StateView status="error" title={tr("\u52A0\u8F7D\u5916\u94FE\u5217\u8868\u5931\u8D25")} description={errorInfo.message} requestId={errorInfo.requestId} onRetry={() => void linksQuery.refetch()}/>) : links.length === 0 ? (<Card>
                    <StateView status="empty" title={tr("\u6682\u65E0\u5916\u94FE")} description={tr("\u6DFB\u52A0\u5E38\u7528\u7AD9\u70B9\u6216\u5730\u56FE\u5DE5\u5177\u94FE\u63A5\uFF0C\u65B9\u4FBF\u5728\u9762\u677F\u4E2D\u5FEB\u901F\u6253\u5F00\u3002")} action={<Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{tr("\u65B0\u589E\u5916\u94FE")}</Button>}/>
                </Card>) : (<Card styles={{ body: { padding: 0 } }}>
                    <DataTable<WebLink> rowKey={(link) => link.id} columns={columns} dataSource={links} pagination={{ pageSize: 10 }} scroll={{ x: 860 }} renderMobileCard={(link) => (<div className={styles.stack}>
                                <div className={styles.cardTitle}>
                                    <Typography.Text strong>{link.title}</Typography.Text>
                                    <span className={styles.muted}>{link.width || '100%'} × {link.height || tr("\u81EA\u52A8")}</span>
                                </div>
                                <a href={link.url} target="_blank" rel="noreferrer" className={styles.mono}>
                                    {link.url}
                                </a>
                                <div className={styles.metaRow}>
                                    <span>{tr("\u66F4\u65B0\u4E8E")}{formatDateTime(link.updatedAt)}</span>
                                </div>
                                <Space wrap size={4}>
                                    <Button size="small" onClick={() => openEdit(link)}>{tr("\u7F16\u8F91")}</Button>
                                    <Button size="small" danger onClick={() => setDeleteTarget(link)}>{tr("\u5220\u9664")}</Button>
                                </Space>
                            </div>)}/>
                </Card>)}

            <Modal open={modalOpen} title={editing ? tr("\u7F16\u8F91\u5916\u94FE") : tr("\u65B0\u589E\u5916\u94FE")} onOk={() => void submit()} onCancel={() => setModalOpen(false)} confirmLoading={saving} okText={tr("\u4FDD\u5B58")} cancelText={tr("\u53D6\u6D88")} destroyOnHidden width={560}>
                <Form form={form} layout="vertical" requiredMark>
                    <Form.Item label={tr("\u6807\u9898")} name="title" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165\u6807\u9898") }]}>
                        <Input placeholder={tr("\u4F8B\u5982 DST \u7EF4\u57FA")} maxLength={128} showCount/>
                    </Form.Item>
                    <Form.Item label={tr("\u94FE\u63A5\u5730\u5740")} name="url" rules={[{ required: true, message: tr("\u8BF7\u8F93\u5165\u94FE\u63A5\u5730\u5740") }]} extra={tr("\u4EC5\u652F\u6301 http/https \u5730\u5740\uFF0C\u957F\u5EA6\u4E0D\u8D85\u8FC7 2048 \u4E2A\u5B57\u7B26\uFF0C\u4E0D\u80FD\u5305\u542B\u7528\u6237\u540D\u6216\u5BC6\u7801\u3002")}>
                        <Input placeholder="https://example.com"/>
                    </Form.Item>
                    <div className={styles.writeGrid}>
                        <Form.Item label={tr("\u5BBD\u5EA6\uFF08\u53EF\u9009\uFF09")} name="width" extra={tr("\u4F8B\u5982 100%\u3001640px\uFF0C\u6700\u957F 64 \u4E2A\u5B57\u7B26")}>
                            <Input placeholder="100%" maxLength={64}/>
                        </Form.Item>
                        <Form.Item label={tr("\u9AD8\u5EA6\uFF08\u53EF\u9009\uFF09")} name="height" extra={tr("\u4F8B\u5982 640 \u6216 480px\uFF0C\u6700\u957F 64 \u4E2A\u5B57\u7B26")}>
                            <Input placeholder="640" maxLength={64}/>
                        </Form.Item>
                    </div>
                </Form>
            </Modal>

            <ConfirmAction open={Boolean(deleteTarget)} risk="medium" title={tr("\u5220\u9664\u5916\u94FE")} description={deleteTarget ? trTpl("\u5373\u5C06\u5220\u9664\u5916\u94FE\u201C{0}\u201D\uFF08{1}\uFF09\u3002", deleteTarget.title, deleteTarget.url) : undefined} impact={tr("\u5220\u9664\u540E\u8BE5\u5916\u94FE\u5C06\u4E0D\u518D\u663E\u793A\uFF0C\u4E14\u65E0\u6CD5\u6062\u590D\u3002")} okText={tr("\u786E\u8BA4\u5220\u9664")} onCancel={() => setDeleteTarget(null)} onConfirm={handleDelete} onSuccess={() => setDeleteTarget(null)}/>
        </div>);
}
