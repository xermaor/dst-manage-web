import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Input, Space, Tag, Typography } from 'antd';
import { DatabaseOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import ConfirmAction from '../../shared/ui/ConfirmAction';
import { message } from '../../lib/feedback';
import { KV_MAX_VALUE_BYTES, describeSystemError, utf8ByteLength, validateKvKey, validateKvValue, } from '../../entities/system/helpers';
import { clearKv, fetchKv, saveKv, systemKeys, } from '../../entities/system/api';
import styles from './system.module.css';
export default function KvPage() {
    const queryClient = useQueryClient();
    const [keyInput, setKeyInput] = useState('');
    const [activeKey, setActiveKey] = useState<string | null>(null);
    const [keyError, setKeyError] = useState<string | null>(null);
    const [draftValue, setDraftValue] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [clearOpen, setClearOpen] = useState(false);
    const kvQuery = useQuery({
        queryKey: systemKeys.kv(activeKey ?? ''),
        queryFn: () => fetchKv(activeKey as string),
        enabled: Boolean(activeKey),
        staleTime: 0,
        retry: false,
    });
    const data = kvQuery.data;
    const queryError = describeSystemError(kvQuery.error, tr("\u8BFB\u53D6 KV \u5931\u8D25"));
    const valueDraft = draftValue ?? data?.value ?? '';
    const valueError = validateKvValue(valueDraft);
    const byteLength = utf8ByteLength(valueDraft);
    const handleQuery = () => {
        const key = keyInput.trim();
        const error = validateKvKey(key);
        if (error) {
            setKeyError(error);
            return;
        }
        setKeyError(null);
        setActionError(null);
        setDraftValue(null);
        setActiveKey(key);
    };
    const refresh = () => {
        if (!activeKey)
            return;
        setDraftValue(null);
        void queryClient.invalidateQueries({ queryKey: systemKeys.kv(activeKey) });
    };
    const save = async () => {
        if (!activeKey)
            return;
        const valueProblem = validateKvValue(valueDraft);
        if (valueProblem) {
            setActionError(valueProblem);
            return;
        }
        setSaving(true);
        setActionError(null);
        try {
            await saveKv(activeKey, valueDraft);
            message.success(trTpl("\u5DF2\u4FDD\u5B58 Key\uFF1A{0}", activeKey));
            await queryClient.refetchQueries({ queryKey: systemKeys.kv(activeKey) });
            setDraftValue(null);
        }
        catch (error) {
            const text = describeSystemError(error, tr("\u4FDD\u5B58 KV \u5931\u8D25")).message;
            setActionError(text);
            message.error(text);
        }
        finally {
            setSaving(false);
        }
    };
    const confirmClear = async () => {
        if (!activeKey)
            return;
        try {
            await clearKv(activeKey);
            message.success(trTpl("\u5DF2\u6E05\u7A7A Key\uFF1A{0}", activeKey));
            await queryClient.refetchQueries({ queryKey: systemKeys.kv(activeKey) });
            setDraftValue(null);
        }
        catch (error) {
            throw describeSystemError(error, tr("\u6E05\u7A7A KV \u5931\u8D25")).message;
        }
    };
    return (<div className={styles.page}>
            <PageHeader title={tr("KV \u914D\u7F6E")} description={tr("\u67E5\u770B\u3001\u5199\u5165\u548C\u6E05\u7A7A\u9762\u677F\u6269\u5C55\u4F7F\u7528\u7684\u952E\u503C\u914D\u7F6E\uFF0C\u9002\u7528\u4E8E\u5DE5\u5177\u4E0E\u96C6\u6210\u529F\u80FD\u3002")}/>

            <Alert type="warning" showIcon title={tr("\u4F7F\u7528\u8BF4\u660E")} description={tr("KV \u7528\u4E8E\u4FDD\u5B58\u9762\u677F\u6269\u5C55\u914D\u7F6E\u3002Key \u4EC5\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\u3001\u70B9\u548C\u8FDE\u5B57\u7B26\uFF0C\u5FC5\u987B\u4EE5\u5B57\u6BCD\u6216\u6570\u5B57\u5F00\u5934\u4E14\u4E0D\u80FD\u5305\u542B ..\uFF0C\u957F\u5EA6\u4E0D\u8D85\u8FC7 128\uFF1B") + trTpl("Value \u6700\u5927 64 KiB\uFF08{0} \u5B57\u8282\uFF09\u3002\u6E05\u7A7A\u64CD\u4F5C\u901A\u8FC7\u5199\u5165\u7A7A\u5B57\u7B26\u4E32\u5B9E\u73B0\uFF0C\u6570\u636E\u5E93\u8BB0\u5F55\u4ECD\u4F1A\u4FDD\u7559\uFF0C\u8BFB\u53D6\u65F6\u5C06\u8FD4\u56DE\u7A7A\u503C\u3002", KV_MAX_VALUE_BYTES)}/>

            <Card size="small">
                <div className={styles.stack}>
                    <Space wrap size={8} className={styles.fullWidth}>
                        <Input value={keyInput} onChange={(event) => {
            setKeyInput(event.target.value);
            if (keyError)
                setKeyError(null);
        }} onPressEnter={handleQuery} placeholder={tr("\u8F93\u5165 Key\uFF0C\u4F8B\u5982 feature_flag")} prefix={<DatabaseOutlined />} allowClear maxLength={128} style={{ width: 'min(420px, 100%)' }} status={keyError ? 'error' : undefined} aria-label="KV Key"/>
                        <Button type="primary" onClick={handleQuery}>{tr("\u67E5\u8BE2")}</Button>
                        <Button icon={<ReloadOutlined />} disabled={!activeKey} loading={kvQuery.isFetching} onClick={refresh}>{tr("\u91CD\u65B0\u8BFB\u53D6")}</Button>
                    </Space>
                    {keyError ? <div className={styles.fieldError}>{keyError}</div> : null}
                </div>
            </Card>

            {activeKey === null ? (<Card>
                    <StateView status="empty" title={tr("\u8F93\u5165 Key \u5F00\u59CB\u67E5\u8BE2")} description={tr("\u652F\u6301\u67E5\u8BE2\u5DF2\u6709\u914D\u7F6E\u6216\u76F4\u63A5\u5199\u5165\u65B0\u7684\u952E\u503C\uFF1B\u67E5\u8BE2\u4E0D\u5B58\u5728\u7684 Key \u4F1A\u8FD4\u56DE\u7A7A\u503C\u3002")}/>
                </Card>) : kvQuery.isLoading && !data ? (<StateView status="loading" rows={6}/>) : kvQuery.isError && !data ? (<StateView status="error" title={tr("\u8BFB\u53D6 KV \u5931\u8D25")} description={queryError.message} requestId={queryError.requestId} onRetry={() => void kvQuery.refetch()}/>) : data ? (<Card size="small" title={<Space wrap size={8}>
                            <span>Key：</span>
                            <Typography.Text code>{activeKey}</Typography.Text>
                            <Tag color={data.value ? 'processing' : 'default'}>
                                {data.value ? tr("\u5DF2\u6709\u503C") : tr("\u5F53\u524D\u4E3A\u7A7A")}
                            </Tag>
                        </Space>}>
                    <div className={styles.stack}>
                        {kvQuery.isError ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0 KV \u5931\u8D25")} description={queryError.message}/>) : null}
                        {actionError ? (<Alert type="error" showIcon closable title={tr("\u64CD\u4F5C\u5931\u8D25")} description={actionError} onClose={() => setActionError(null)}/>) : null}
                        <Input.TextArea value={valueDraft} onChange={(event) => setDraftValue(event.target.value)} rows={12} placeholder={tr("\u8F93\u5165 Value \u5185\u5BB9\uFF0C\u4FDD\u5B58\u540E\u5C06\u8986\u76D6\u539F\u6709\u503C")} aria-label="KV Value" status={valueError ? 'error' : undefined} className={styles.mono}/>
                        <div className={styles.toolbar}>
                            <Space wrap size={8}>
                                <Typography.Text type={valueError ? 'danger' : 'secondary'}>
                                    {byteLength} / {KV_MAX_VALUE_BYTES}{tr("\u5B57\u8282")}</Typography.Text>
                                {valueError ? <span className={styles.fieldError}>{valueError}</span> : null}
                            </Space>
                            <Space wrap size={8}>
                                <Button type="primary" icon={<SaveOutlined />} loading={saving} disabled={Boolean(valueError) || saving} onClick={() => void save()}>{tr("\u4FDD\u5B58")}</Button>
                                <Button danger disabled={saving || (data.value === '' && valueDraft === '')} onClick={() => setClearOpen(true)}>{tr("\u6E05\u7A7A\u503C")}</Button>
                            </Space>
                        </div>
                    </div>
                </Card>) : null}

            <ConfirmAction open={clearOpen} risk="medium" title={tr("\u6E05\u7A7A KV \u503C")} description={activeKey ? trTpl("\u5373\u5C06\u6E05\u7A7A Key\u201C{0}\u201D\u7684\u503C\u3002", activeKey) : undefined} impact={tr("\u6E05\u7A7A\u901A\u8FC7\u5199\u5165\u7A7A\u5B57\u7B26\u4E32\u5B9E\u73B0\uFF0C\u8BB0\u5F55\u4ECD\u4F1A\u4FDD\u7559\uFF0C\u8BFB\u53D6\u8BE5 Key \u5C06\u8FD4\u56DE\u7A7A\u503C\u3002")} okText={tr("\u786E\u8BA4\u6E05\u7A7A")} onCancel={() => setClearOpen(false)} onConfirm={confirmClear} onSuccess={() => setClearOpen(false)}/>
        </div>);
}
