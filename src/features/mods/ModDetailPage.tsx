import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { workspaceLinks } from '../../shared/workspace/links';
import { useModWorkspace } from './useModWorkspace';
import { Alert, Button, Card, Descriptions, Form, Input, InputNumber, Modal, Space, Switch, Tag, Typography, } from 'antd';
import { CloudDownloadOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import StatusPill from '../../shared/ui/StatusPill';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { ApiError } from '../../shared/api/http';
import { message } from '../../lib/feedback';
import { formatModTime, modStatusMeta } from '../../entities/mod/helpers';
import { fetchModDetail, installWorkshopMod, modKeys, removeMod, saveModInfo, updateMod, } from '../../entities/mod/queries';
import styles from './mods.module.css';
interface MetadataFormValues {
    name: string;
    auth: string;
    version: string;
    description: string;
    img: string;
    fileUrl: string;
    consumerAppid: number;
    creatorAppid: number;
    lastTime: number;
    update: boolean;
}
function errorText(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        const base = error.message || fallback;
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${base} (${error.errorCode})`;
        }
        return base;
    }
    if (error instanceof Error && error.message)
        return error.message;
    return fallback;
}
function errorRequestId(error: unknown): string | undefined {
    return error instanceof ApiError ? error.requestId : undefined;
}
function isNotFound(error: unknown): boolean {
    return error instanceof ApiError && (error.status === 404 || error.errorCode === 'ERR_NOT_FOUND');
}
export default function ModDetailPage() {
    const params = useParams<{
        modId: string;
    }>();
    const navigate = useNavigate();
    const { uuid, currentWorld, listLink } = useModWorkspace();
    const queryClient = useQueryClient();
    const modId = (params.modId ?? '').trim();
    const [busy, setBusy] = useState<'install' | 'update' | 'remove' | null>(null);
    const [removeOpen, setRemoveOpen] = useState(false);
    const [metadataOpen, setMetadataOpen] = useState(false);
    const [savingMeta, setSavingMeta] = useState(false);
    const [metadataError, setMetadataError] = useState<string | null>(null);
    const [metadataForm] = Form.useForm<MetadataFormValues>();
    const detailQuery = useQuery({
        queryKey: modKeys.detail(modId),
        queryFn: ({ signal }) => fetchModDetail(modId, signal),
        enabled: modId.length > 0,
        retry: false,
    });
    const invalidate = () => {
        void queryClient.invalidateQueries({ queryKey: modKeys.all });
    };
    const handleInstall = async () => {
        setBusy('install');
        try {
            const info = await installWorkshopMod(modId);
            message.success(trTpl("\u5DF2\u5B89\u88C5\u6A21\u7EC4 {0}", info.name || modId));
            invalidate();
            void detailQuery.refetch();
        }
        catch (error) {
            message.error(errorText(error, tr("\u5B89\u88C5\u6A21\u7EC4\u5931\u8D25")));
        }
        finally {
            setBusy(null);
        }
    };
    const handleUpdate = async () => {
        setBusy('update');
        try {
            const info = await updateMod(modId);
            message.success(trTpl("\u5DF2\u66F4\u65B0\u6A21\u7EC4 {0}", info.name || modId));
            invalidate();
            await detailQuery.refetch();
        }
        catch (error) {
            message.error(errorText(error, tr("\u66F4\u65B0\u6A21\u7EC4\u5931\u8D25")));
        }
        finally {
            setBusy(null);
        }
    };
    const openMetadata = () => {
        if (!mod)
            return;
        setMetadataError(null);
        metadataForm.setFieldsValue({
            name: mod.name,
            auth: mod.auth,
            version: mod.version,
            description: mod.description,
            img: mod.img,
            fileUrl: mod.fileUrl,
            consumerAppid: mod.consumerAppid,
            creatorAppid: mod.creatorAppid,
            lastTime: mod.lastTime,
            update: mod.update,
        });
        setMetadataOpen(true);
    };
    const handleSaveMetadata = async () => {
        if (!mod)
            return;
        let values: MetadataFormValues;
        try {
            values = await metadataForm.validateFields();
        }
        catch {
            return;
        }
        setSavingMeta(true);
        setMetadataError(null);
        try {
            await saveModInfo({
                modId: mod.modId,
                name: values.name ?? '',
                auth: values.auth ?? '',
                version: values.version ?? '',
                description: values.description ?? '',
                img: values.img ?? '',
                fileUrl: values.fileUrl ?? '',
                consumerAppid: Number(values.consumerAppid ?? 0),
                creatorAppid: Number(values.creatorAppid ?? 0),
                lastTime: Number(values.lastTime ?? 0),
                update: Boolean(values.update),
                modConfig: mod.modConfig ?? {},
            });
            message.success(tr("模组元数据已保存"));
            invalidate();
            await detailQuery.refetch();
            setMetadataOpen(false);
        }
        catch (error) {
            const text = errorText(error, tr("保存模组元数据失败"));
            setMetadataError(text);
            message.error(text);
        }
        finally {
            setSavingMeta(false);
        }
    };
    const handleRemove = async () => {
        try {
            await removeMod(modId);
        }
        catch (error) {
            message.error(errorText(error, tr("\u79FB\u9664\u6A21\u7EC4\u5931\u8D25")));
            throw error;
        }
        message.success(trTpl("\u5DF2\u79FB\u9664\u6A21\u7EC4 {0}", modId));
        invalidate();
        navigate(listLink(), { replace: true });
    };
    const notFound = detailQuery.isError && isNotFound(detailQuery.error);
    const mod = detailQuery.data;
    return (<div className={styles.page}>
            <PageHeader title={mod?.name || trTpl("\u6A21\u7EC4 {0}", modId)} description={trTpl("\u521B\u610F\u5DE5\u574A\u6A21\u7EC4 ID\uFF1A{0}", modId)} breadcrumb={[
            { title: <Link to={listLink('subscribed')}>{tr("模组库")}</Link> },
            { title: modId || tr("\u8BE6\u60C5") },
        ]} actions={(<Space wrap>
                        <Link to={listLink()}>
                            <Button>{tr("\u8FD4\u56DE\u5217\u8868")}</Button>
                        </Link>
                        {uuid && <>
                            <Link to={workspaceLinks.modSelector(uuid)}><Button type="primary">{tr("模组配置：")}{currentWorld?.name || uuid}</Button></Link>
                            <Link to={listLink('diagnostics')}><Button>{tr("配置诊断")}</Button></Link>
                        </>}
                        {mod ? (<>
                                <Button onClick={openMetadata}>{tr("编辑元数据")}</Button>
                                <Button icon={<ReloadOutlined />} loading={busy === 'update'} onClick={() => void handleUpdate()}>{tr("\u66F4\u65B0/\u4E0B\u8F7D")}</Button>
                                <Button danger icon={<DeleteOutlined />} onClick={() => setRemoveOpen(true)}>{tr("\u79FB\u9664\u6A21\u7EC4")}</Button>
                            </>) : (<Button type="primary" icon={<CloudDownloadOutlined />} loading={busy === 'install'} disabled={!modId} onClick={() => void handleInstall()}>{tr("\u5B89\u88C5\u6A21\u7EC4")}</Button>)}
                    </Space>)}/>

            {!modId ? (<StateView status="error" title={tr("\u7F3A\u5C11\u6A21\u7EC4 ID")} description={tr("\u8BF7\u4ECE\u6A21\u7EC4\u5217\u8868\u8FDB\u5165\u8BE6\u60C5\u9875")}/>) : detailQuery.isLoading ? (<StateView status="loading" rows={6}/>) : notFound ? (<Alert type="info" showIcon title={tr("\u672C\u5730\u5C1A\u672A\u5B89\u88C5\u8BE5\u6A21\u7EC4")} description={<Space orientation="vertical" size={8}>
                            <span>{tr("\u672C\u5730\u6570\u636E\u5E93\u4E2D\u6CA1\u6709\u627E\u5230\u521B\u610F\u5DE5\u574A ID \u4E3A")}{modId}{tr("\u7684\u6A21\u7EC4\u8BB0\u5F55\uFF0C\u53EF\u70B9\u51FB\u201C\u5B89\u88C5\u6A21\u7EC4\u201D\u4ECE Steam \u521B\u610F\u5DE5\u574A\u4E0B\u8F7D\u3002")}</span>
                            <Button type="primary" loading={busy === 'install'} onClick={() => void handleInstall()}>{tr("\u5B89\u88C5\u6A21\u7EC4")}</Button>
                        </Space>}/>) : detailQuery.isError ? (<StateView status="error" title={tr("\u83B7\u53D6\u6A21\u7EC4\u8BE6\u60C5\u5931\u8D25")} description={errorText(detailQuery.error, tr("\u83B7\u53D6\u6A21\u7EC4\u8BE6\u60C5\u5931\u8D25"))} requestId={errorRequestId(detailQuery.error)} onRetry={() => void detailQuery.refetch()}/>) : mod ? (<Card>
                    <Space orientation="vertical" size={16} className={styles.drawerBody}>
                        <Space size={8} wrap>
                            <StatusPill status={modStatusMeta(mod).tone}>
                                {modStatusMeta(mod).label}
                            </StatusPill>
                            {mod.version ? <Tag>{tr("\u7248\u672C")}{mod.version}</Tag> : null}
                            {mod.consumerAppid ? <Tag>{tr("\u6E38\u620F")}{mod.consumerAppid}</Tag> : null}
                        </Space>
                        {mod.img ? (<img src={mod.img} alt="" className={styles.drawerImage}/>) : null}
                        <Descriptions column={1} size="small" items={[
                { key: 'modId', label: tr("\u6A21\u7EC4 ID"), children: <span className={styles.mono}>{mod.modId}</span> },
                { key: 'name', label: tr("\u540D\u79F0"), children: mod.name || '—' },
                { key: 'auth', label: tr("\u4F5C\u8005"), children: mod.auth || '—' },
                { key: 'version', label: tr("\u7248\u672C"), children: mod.version || '—' },
                { key: 'lastTime', label: tr("\u66F4\u65B0\u65F6\u95F4"), children: formatModTime(mod.lastTime) },
                { key: 'fileUrl', label: tr("\u6587\u4EF6\u5730\u5740"), children: mod.fileUrl || '—' },
            ]}/>
                        {mod.description ? (<div>
                                <Typography.Title level={5}>{tr("\u7B80\u4ECB")}</Typography.Title>
                                <Typography.Paragraph className={styles.preWrap}>
                                    {mod.description}
                                </Typography.Paragraph>
                            </div>) : null}
                        {Object.keys(mod.modConfig ?? {}).length > 0 ? (<div>
                                <Typography.Title level={5}>{tr("模组配置选项")}</Typography.Title>
                                <pre className={styles.codeBlock}>
                                    {JSON.stringify(mod.modConfig, null, 2)}
                                </pre>
                            </div>) : null}
                    </Space>
                </Card>) : null}

            <Modal open={metadataOpen} title={trTpl("编辑模组元数据：{0}", modId)} okText={tr("保存")} cancelText={tr("取消")} confirmLoading={savingMeta} onOk={() => void handleSaveMetadata()} onCancel={() => {
            if (!savingMeta)
                setMetadataOpen(false);
        }} width={720} destroyOnHidden>
                <Form form={metadataForm} layout="vertical" disabled={savingMeta}>
                    {metadataError ? (<Alert type="error" showIcon title={metadataError} style={{ marginBottom: 12 }} />) : null}
                    <Form.Item name="name" label={tr("名称")}><Input maxLength={200} /></Form.Item>
                    <Form.Item name="auth" label={tr("作者")}><Input maxLength={200} /></Form.Item>
                    <Space size={12} wrap>
                        <Form.Item name="version" label={tr("版本")}><Input maxLength={64} style={{ width: 200 }} /></Form.Item>
                        <Form.Item name="consumerAppid" label={tr("游戏")}><InputNumber min={0} /></Form.Item>
                        <Form.Item name="creatorAppid" label={tr("创建者 AppID")}><InputNumber min={0} /></Form.Item>
                    </Space>
                    <Form.Item name="img" label={tr("图片地址")}><Input maxLength={2048} /></Form.Item>
                    <Form.Item name="fileUrl" label={tr("文件地址")}><Input maxLength={2048} /></Form.Item>
                    <Form.Item name="description" label={tr("简介")}><Input.TextArea rows={4} maxLength={4000} /></Form.Item>
                    <Space size={12} wrap>
                        <Form.Item name="lastTime" label={tr("更新时间戳")}><InputNumber min={0} /></Form.Item>
                        <Form.Item name="update" label={tr("标记为可更新")} valuePropName="checked"><Switch /></Form.Item>
                    </Space>
                </Form>
            </Modal>
            <ConfirmAction open={removeOpen} risk="medium" title={tr("\u79FB\u9664\u6A21\u7EC4")} description={trTpl("\u5C06\u79FB\u9664\u6A21\u7EC4 {0} \u7684\u672C\u5730\u8BB0\u5F55\u4E0E\u6587\u4EF6\u3002", mod?.name || modId)} impact={tr("\u5DF2\u542F\u7528\u8BE5\u6A21\u7EC4\u7684\u4E16\u754C\u53EF\u80FD\u9700\u8981\u5728 modoverrides.lua \u4E2D\u540C\u6B65\u8C03\u6574\u3002")} okText={tr("\u786E\u8BA4\u79FB\u9664")} onCancel={() => setRemoveOpen(false)} onConfirm={handleRemove} onSuccess={() => setRemoveOpen(false)}/>
        </div>);
}
