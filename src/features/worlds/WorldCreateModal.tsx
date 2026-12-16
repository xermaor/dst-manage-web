import { tr } from "../../shared/i18n/tr.ts";
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Form, Input, InputNumber, Modal, Select, Switch, Typography } from 'antd';
import { message } from '../../lib/feedback';
import { useWorkspace } from '../../app/providers/useWorkspace';
import { createWorld, fetchTemplates, worldKeys } from '../../entities/world/queries';
import { errorRequestId, errorText } from './errors';
interface CreateWorldFormValues {
    name: string;
    isMaster?: boolean;
    port?: number | null;
    template?: string;
}
export interface WorldCreateModalProps {
    open: boolean;
    onCancel: () => void;
    onCreated: (jobId: number, name: string) => void;
}
export default function WorldCreateModal({ open, onCancel, onCreated }: WorldCreateModalProps) {
    const [form] = Form.useForm<CreateWorldFormValues>();
    const { worlds } = useWorkspace();
    const [defaultMaster] = useState(() => !worlds.some((world) => world.isMaster));
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<unknown>(null);
    const templatesQuery = useQuery({
        queryKey: worldKeys.preinstall,
        queryFn: fetchTemplates,
        enabled: open,
        staleTime: 30000,
    });
    useEffect(() => {
        if (open) {
            form.resetFields();
            form.setFieldsValue({ isMaster: defaultMaster, port: undefined, template: undefined });
        }
    }, [open, form, defaultMaster]);
    const templates = templatesQuery.data ?? [];
    const handleSubmit = async () => {
        if (submitting)
            return;
        let values: CreateWorldFormValues;
        try {
            values = await form.validateFields();
        }
        catch {
            return;
        }
        const name = values.name.trim();
        setSubmitting(true);
        setError(null);
        try {
            const payload: {
                name: string;
                isMaster: boolean;
                port?: number;
                template?: string;
            } = {
                name,
                isMaster: Boolean(values.isMaster),
            };
            if (typeof values.port === 'number' && Number.isFinite(values.port)) {
                payload.port = values.port;
            }
            const template = typeof values.template === 'string' ? values.template.trim() : '';
            if (template)
                payload.template = template;
            const result = await createWorld(payload);
            message.success(tr("\u5DF2\u63D0\u4EA4\u521B\u5EFA\u4EFB\u52A1"));
            onCreated(result.jobId, name);
        }
        catch (caught) {
            setError(caught);
            message.error(errorText(caught, tr("\u521B\u5EFA\u4E16\u754C\u5931\u8D25")));
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<Modal open={open} title={tr("\u521B\u5EFA\u4E16\u754C")} onCancel={() => {
            if (!submitting)
                onCancel();
        }} onOk={() => void handleSubmit()} okText={tr("\u521B\u5EFA")} cancelText={tr("\u53D6\u6D88")} confirmLoading={submitting} cancelButtonProps={{ disabled: submitting }} maskClosable={!submitting} closable={!submitting} destroyOnHidden afterClose={() => {
            form.resetFields();
            setError(null);
        }}>
            <Form<CreateWorldFormValues> form={form} layout="vertical" initialValues={{ isMaster: defaultMaster }} disabled={submitting} requiredMark="optional">
                <Form.Item name="name" label={tr("\u4E16\u754C\u540D\u79F0")} extra={tr("\u540D\u79F0\u7528\u4E8E\u5C55\u793A\u548C\u521B\u5EFA\u4E16\u754C\u76EE\u5F55\uFF0C\u4E0D\u80FD\u5305\u542B / \u6216 \\\\\uFF0C\u957F\u5EA6\u4E0D\u8D85\u8FC7 128 \u4E2A\u5B57\u7B26\u3002")} rules={[
            { required: true, whitespace: true, message: tr("\u8BF7\u8F93\u5165\u4E16\u754C\u540D\u79F0") },
            {
                validator: (_rule, value) => {
                    const text = typeof value === 'string' ? value.trim() : '';
                    if (!text)
                        return Promise.resolve();
                    if (text === '.' || text === '..') {
                        return Promise.reject(new Error(tr("\u4E16\u754C\u540D\u79F0\u4E0D\u80FD\u4E3A . \u6216 ..")));
                    }
                    if (/[\\/]/.test(text)) {
                        return Promise.reject(new Error(tr("\u4E16\u754C\u540D\u79F0\u4E0D\u80FD\u5305\u542B / \u6216 \\")));
                    }
                    if (text.length > 128) {
                        return Promise.reject(new Error(tr("\u4E16\u754C\u540D\u79F0\u4E0D\u80FD\u8D85\u8FC7 128 \u4E2A\u5B57\u7B26")));
                    }
                    return Promise.resolve();
                },
            },
        ]}>
                    <Input placeholder={tr("\u4F8B\u5982 Master \u6216 Caves")} maxLength={128} autoFocus/>
                </Form.Item>

                <Form.Item name="isMaster" label={tr("\u4E3B\u4E16\u754C")} valuePropName="checked" extra={tr("\u4E3B\u4E16\u754C\u901A\u5E38\u4F7F\u7528\u9ED8\u8BA4\u7AEF\u53E3 10999\uFF0C\u4ECE\u4E16\u754C\u4F7F\u7528 10998\u3002")}>
                    <Switch checkedChildren={tr("\u662F")} unCheckedChildren={tr("\u5426")}/>
                </Form.Item>

                <Form.Item name="port" label={tr("\u7AEF\u53E3\uFF08\u53EF\u9009\uFF09")} rules={[
            {
                type: 'number',
                min: 1,
                max: 65535,
                message: tr("\u7AEF\u53E3\u5FC5\u987B\u5728 1-65535 \u4E4B\u95F4"),
            },
        ]} extra={tr("\u7559\u7A7A\u65F6\u7531\u540E\u7AEF\u6839\u636E\u4E3B\u4E16\u754C/\u4ECE\u4E16\u754C\u5206\u914D\u9ED8\u8BA4\u7AEF\u53E3\u3002")}>
                    <InputNumber min={1} max={65535} precision={0} style={{ width: '100%' }} placeholder={tr("\u7559\u7A7A\u4F7F\u7528\u9ED8\u8BA4\u7AEF\u53E3")}/>
                </Form.Item>

                <Form.Item name="template" label={tr("\u9884\u5B89\u88C5\u6A21\u677F\uFF08\u53EF\u9009\uFF09")} extra={tr("\u6A21\u677F\u7684 leveldataoverride.lua\u3001modoverrides.lua \u4E0E server.ini \u4F1A\u5E94\u7528\u5230\u65B0\u4E16\u754C\uFF1B\u6A21\u677F\u4E0D\u5B58\u5728\u6216\u683C\u5F0F\u9519\u8BEF\u65F6\u521B\u5EFA\u4F1A\u88AB\u62D2\u7EDD\u3002")}>
                    <Select allowClear showSearch optionFilterProp="label" placeholder={tr("\u9009\u62E9\u9884\u5B89\u88C5\u6A21\u677F\uFF08\u53EF\u9009\uFF09")} loading={templatesQuery.isLoading} options={templates.map((template) => ({
            value: template.name,
            label: `${template.name}${template.description ? ` · ${template.description.slice(0, 30)}` : ''}`,
        }))} notFoundContent={templatesQuery.isLoading ? tr("\u52A0\u8F7D\u4E2D\u2026") : tr("\u6682\u65E0\u53EF\u7528\u6A21\u677F")}/>
                </Form.Item>

                {templatesQuery.isError ? (<Alert type="warning" showIcon style={{ marginBottom: 16 }} title={tr("\u52A0\u8F7D\u9884\u5B89\u88C5\u6A21\u677F\u5931\u8D25")} description={errorText(templatesQuery.error, tr("\u52A0\u8F7D\u9884\u5B89\u88C5\u6A21\u677F\u5931\u8D25"))}/>) : null}
            </Form>

            {error ? (<Alert type="error" showIcon title={tr("\u521B\u5EFA\u4E16\u754C\u5931\u8D25")} description={<>
                            {errorText(error, tr("\u521B\u5EFA\u4E16\u754C\u5931\u8D25"))}
                            {errorRequestId(error) ? (<Typography.Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
                                    Request ID: {errorRequestId(error)}
                                </Typography.Paragraph>) : null}
                        </>}/>) : null}
        </Modal>);
}
