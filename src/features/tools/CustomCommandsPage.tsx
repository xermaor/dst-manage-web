import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Collapse, Empty, Input, Space, Tag, Typography, } from 'antd';
import { DeleteOutlined, PlusOutlined, ReloadOutlined, SaveOutlined, UndoOutlined, } from '@ant-design/icons';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { isRecord } from '../../shared/lib/guards';
import { describeSystemError } from '../../entities/system/helpers';
import { formatJson } from '../../entities/player/helpers';
import { fetchKv, saveKv, systemKeys } from '../../entities/system/api';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import styles from './tools.module.css';
const KV_KEY = 'custom-commands';
interface CommandItemDraft {
    id: number;
    key: string;
    name: string;
}
interface CommandCategoryDraft {
    id: number;
    key: string;
    items: CommandItemDraft[];
}
interface CommandsDraft {
    tips: string;
    categories: CommandCategoryDraft[];
}
type ParseResult = {
    ok: true;
    draft: CommandsDraft;
} | {
    ok: false;
    message: string;
};
let idSeq = 0;
function makeId(): number {
    idSeq += 1;
    return idSeq;
}
function parseCommandsValue(raw: string): ParseResult {
    if (!raw.trim()) {
        return { ok: true, draft: { tips: '', categories: [] } };
    }
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    }
    catch {
        return { ok: false, message: tr("KV \u503C\u4E0D\u662F\u5408\u6CD5\u7684 JSON\uFF0C\u65E0\u6CD5\u89E3\u6790\u4E3A\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E\u3002") };
    }
    if (!isRecord(parsed)) {
        return { ok: false, message: tr("\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E\u5FC5\u987B\u662F JSON \u5BF9\u8C61\uFF08\u5206\u7C7B \u2192 \u547D\u4EE4\u6620\u5C04\uFF09\u3002") };
    }
    const tips = typeof parsed._tips === 'string' ? parsed._tips : '';
    const categories: CommandCategoryDraft[] = [];
    for (const [categoryKey, categoryValue] of Object.entries(parsed)) {
        if (categoryKey === '_tips')
            continue;
        const itemsSource = isRecord(categoryValue) && isRecord(categoryValue.data)
            ? categoryValue.data
            : categoryValue;
        const items: CommandItemDraft[] = [];
        if (isRecord(itemsSource)) {
            for (const [itemKey, itemName] of Object.entries(itemsSource)) {
                if (typeof itemName === 'string') {
                    items.push({ id: makeId(), key: itemKey, name: itemName });
                }
                else if (typeof itemName === 'number' && Number.isFinite(itemName)) {
                    items.push({ id: makeId(), key: itemKey, name: String(itemName) });
                }
            }
        }
        categories.push({ id: makeId(), key: categoryKey, items });
    }
    return { ok: true, draft: { tips, categories } };
}
function serializeCommands(draft: CommandsDraft): string {
    const output: Record<string, unknown> = {};
    if (draft.tips.trim() !== '') {
        output._tips = draft.tips;
    }
    for (const category of draft.categories) {
        const categoryKey = category.key.trim();
        if (!categoryKey)
            continue;
        const items: Record<string, string> = {};
        for (const item of category.items) {
            const itemKey = item.key.trim();
            if (!itemKey)
                continue;
            items[itemKey] = item.name.trim();
        }
        output[categoryKey] = items;
    }
    return JSON.stringify(output);
}
function validateCommandsDraft(draft: CommandsDraft): string[] {
    const errors: string[] = [];
    const categoryKeys = new Set<string>();
    draft.categories.forEach((category, categoryIndex) => {
        const position = categoryIndex + 1;
        const key = category.key.trim();
        if (!key) {
            errors.push(trTpl("\u7B2C {0} \u4E2A\u5206\u7C7B\u7F3A\u5C11\u5206\u7C7B Key", position));
        }
        else if (key === '_tips') {
            errors.push(trTpl("\u7B2C {0} \u4E2A\u5206\u7C7B\u4F7F\u7528\u4E86\u4FDD\u7559 Key\uFF1A_tips", position));
        }
        else if (categoryKeys.has(key)) {
            errors.push(trTpl("\u5206\u7C7B Key \u91CD\u590D\uFF1A{0}", key));
        }
        else {
            categoryKeys.add(key);
        }
        const itemKeys = new Set<string>();
        category.items.forEach((item, itemIndex) => {
            const itemPosition = itemIndex + 1;
            const itemKey = item.key.trim();
            const itemName = item.name.trim();
            if (!itemKey) {
                errors.push(trTpl("\u5206\u7C7B\u201C{0}\u201D\u7B2C {1} \u6761\u547D\u4EE4\u7F3A\u5C11 Key", key || `#${position}`, itemPosition));
            }
            else if (itemKeys.has(itemKey)) {
                errors.push(trTpl("\u5206\u7C7B\u201C{0}\u201D\u5B58\u5728\u91CD\u590D\u547D\u4EE4 Key\uFF1A{1}", key || `#${position}`, itemKey));
            }
            else {
                itemKeys.add(itemKey);
            }
            if (!itemName) {
                errors.push(trTpl("\u5206\u7C7B\u201C{0}\u201D\u7B2C {1} \u6761\u547D\u4EE4\u7F3A\u5C11\u663E\u793A\u540D\u79F0", key || `#${position}`, itemPosition));
            }
        });
    });
    return errors;
}
export default function CustomCommandsPage() {
    const [baseline, setBaseline] = useState<string | null>(null);
    const [draft, setDraft] = useState<CommandsDraft | null>(null);
    const [parseError, setParseError] = useState<string | null>(null);
    const [saveErrors, setSaveErrors] = useState<string[]>([]);
    const [saveError, setSaveError] = useState<{
        message: string;
        requestId?: string;
    } | null>(null);
    const [saving, setSaving] = useState(false);
    const kvQuery = useQuery({
        queryKey: systemKeys.kv(KV_KEY),
        queryFn: () => fetchKv(KV_KEY),
        staleTime: 0,
        retry: false,
    });
    const applyRawValue = useCallback((raw: string) => {
        const parsed = parseCommandsValue(raw);
        setSaveErrors([]);
        setSaveError(null);
        if (!parsed.ok) {
            setParseError(parsed.message);
            setDraft(null);
            setBaseline(raw);
            return;
        }
        setParseError(null);
        setDraft(parsed.draft);
        setBaseline(serializeCommands(parsed.draft));
    }, []);
    useEffect(() => {
        if (!kvQuery.data || baseline !== null)
            return;
        // Initialize the editable draft from the first loaded KV value.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        applyRawValue(kvQuery.data.value);
    }, [kvQuery.data, baseline, applyRawValue]);
    const serialized = draft ? serializeCommands(draft) : '';
    const dirty = baseline !== null && draft !== null && serialized !== baseline;
    useDialogDraft(dirty, saving);
    const clearDraftErrors = () => {
        if (saveErrors.length > 0)
            setSaveErrors([]);
        if (saveError)
            setSaveError(null);
    };
    const updateTips = (tips: string) => {
        clearDraftErrors();
        setDraft((current) => (current ? { ...current, tips } : current));
    };
    const addCategory = () => {
        clearDraftErrors();
        setDraft((current) => current
            ? {
                ...current,
                categories: [...current.categories, { id: makeId(), key: '', items: [] }],
            }
            : current);
    };
    const removeCategory = (categoryId: number) => {
        clearDraftErrors();
        setDraft((current) => current
            ? {
                ...current,
                categories: current.categories.filter((category) => category.id !== categoryId),
            }
            : current);
    };
    const updateCategoryKey = (categoryId: number, key: string) => {
        clearDraftErrors();
        setDraft((current) => current
            ? {
                ...current,
                categories: current.categories.map((category) => category.id === categoryId ? { ...category, key } : category),
            }
            : current);
    };
    const addItem = (categoryId: number) => {
        clearDraftErrors();
        setDraft((current) => current
            ? {
                ...current,
                categories: current.categories.map((category) => category.id === categoryId
                    ? {
                        ...category,
                        items: [...category.items, { id: makeId(), key: '', name: '' }],
                    }
                    : category),
            }
            : current);
    };
    const removeItem = (categoryId: number, itemId: number) => {
        clearDraftErrors();
        setDraft((current) => current
            ? {
                ...current,
                categories: current.categories.map((category) => category.id === categoryId
                    ? { ...category, items: category.items.filter((item) => item.id !== itemId) }
                    : category),
            }
            : current);
    };
    const updateItem = (categoryId: number, itemId: number, patch: Partial<Pick<CommandItemDraft, 'key' | 'name'>>) => {
        clearDraftErrors();
        setDraft((current) => current
            ? {
                ...current,
                categories: current.categories.map((category) => category.id === categoryId
                    ? {
                        ...category,
                        items: category.items.map((item) => item.id === itemId ? { ...item, ...patch } : item),
                    }
                    : category),
            }
            : current);
    };
    const reload = async () => {
        if (dirty) {
            message.warning(tr("\u5F53\u524D\u6709\u672A\u4FDD\u5B58\u7684\u4FEE\u6539\uFF0C\u8BF7\u5148\u4FDD\u5B58\u6216\u91CD\u7F6E\u540E\u518D\u91CD\u65B0\u52A0\u8F7D"));
            return;
        }
        try {
            const result = await kvQuery.refetch();
            if (result.data) {
                applyRawValue(result.data.value);
                message.success(tr("\u5DF2\u91CD\u65B0\u52A0\u8F7D\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E"));
            }
        }
        catch (error) {
            message.error(describeSystemError(error, tr("\u91CD\u65B0\u52A0\u8F7D\u81EA\u5B9A\u4E49\u547D\u4EE4\u5931\u8D25")).message);
        }
    };
    const resetDraft = () => {
        if (baseline === null)
            return;
        const parsed = parseCommandsValue(baseline);
        if (!parsed.ok) {
            message.warning(tr("\u539F\u59CB\u914D\u7F6E\u65E0\u6CD5\u89E3\u6790\uFF0C\u8BF7\u5148\u91CD\u7F6E\u4E3A\u7A7A\u914D\u7F6E\u6216\u4FEE\u590D KV \u503C"));
            return;
        }
        setDraft(parsed.draft);
        setParseError(null);
        setSaveErrors([]);
        setSaveError(null);
        message.info(tr("\u5DF2\u6062\u590D\u4E3A\u5DF2\u4FDD\u5B58\u7684\u914D\u7F6E"));
    };
    const resetToEmpty = () => {
        setDraft({ tips: '', categories: [] });
        setParseError(null);
        setSaveErrors([]);
        setSaveError(null);
        message.info(tr("\u5DF2\u91CD\u7F6E\u4E3A\u7A7A\u914D\u7F6E\uFF0C\u4FDD\u5B58\u540E\u5C06\u8986\u76D6\u73B0\u6709 KV \u503C"));
    };
    const handleSave = async () => {
        if (!draft || saving)
            return;
        const errors = validateCommandsDraft(draft);
        setSaveErrors(errors);
        if (errors.length > 0) {
            setSaveError(null);
            message.error(errors[0]);
            return;
        }
        const value = serializeCommands(draft);
        setSaving(true);
        setSaveError(null);
        try {
            await saveKv(KV_KEY, value);
            setBaseline(value);
            setSaveErrors([]);
            message.success(tr("\u81EA\u5B9A\u4E49\u547D\u4EE4\u5DF2\u4FDD\u5B58\u5230 KV\uFF08custom-commands\uFF09"));
        }
        catch (error) {
            const info = describeSystemError(error, tr("\u4FDD\u5B58\u81EA\u5B9A\u4E49\u547D\u4EE4\u5931\u8D25"));
            setSaveError({ message: info.message, requestId: info.requestId });
            message.error(info.message);
        }
        finally {
            setSaving(false);
        }
    };
    const loadError = describeSystemError(kvQuery.error, tr("\u8BFB\u53D6\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E\u5931\u8D25"));
    return (<div className={styles.page}>
            <PageHeader title={tr("\u81EA\u5B9A\u4E49\u547D\u4EE4\u7F16\u8F91")} description={tr("\u7EF4\u62A4\u6E38\u620F\u5185\u81EA\u5B9A\u4E49\u547D\u4EE4\u5206\u7C7B\u4E0E\u547D\u4EE4\u5217\u8868\uFF0C\u6570\u636E\u4FDD\u5B58\u5728\u9762\u677F v2 KV \u7684 custom-commands \u952E\u4E2D\uFF0C\u517C\u5BB9\u65E7\u7248 CustomCommands \u6570\u636E\u683C\u5F0F\u3002")} actions={<Space wrap size={8}>
                        <Button icon={<ReloadOutlined />} loading={kvQuery.isFetching} onClick={() => void reload()}>{tr("\u91CD\u65B0\u52A0\u8F7D")}</Button>
                        <Button icon={<UndoOutlined />} disabled={!dirty || saving} onClick={resetDraft}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                        <Button type="primary" icon={<SaveOutlined />} loading={saving} disabled={!draft || saving} onClick={() => void handleSave()}>{tr("\u4FDD\u5B58")}</Button>
                    </Space>}/>

            <Alert type="info" showIcon title={tr("KV \u5B58\u50A8\u8BF4\u660E")} description={tr("\u914D\u7F6E\u4EE5 JSON \u5BF9\u8C61\u4FDD\u5B58\u5728 KV key\u300Ccustom-commands\u300D\u4E2D\uFF1A\u53EF\u9009 _tips \u4E3A\u63D0\u793A\u6587\u672C\uFF0C\u5176\u4F59\u952E\u4E3A\u5206\u7C7B Key\uFF0C\u503C\u4E3A\u201C\u547D\u4EE4 Key \u2192 \u663E\u793A\u540D\u79F0\u201D\u7684\u6620\u5C04\u3002\u4FDD\u5B58\u65F6\u4F1A\u4FDD\u6301\u65E7\u7248\u517C\u5BB9\u683C\u5F0F\uFF0C\u4FBF\u4E8E\u65E7\u9875\u9762\u4E0E\u6E38\u620F\u5185\u547D\u4EE4\u5217\u8868\u7EE7\u7EED\u8BFB\u53D6\u3002")}/>

            {kvQuery.isLoading && baseline === null ? (<StateView status="loading" rows={6}/>) : kvQuery.isError && baseline === null ? (<StateView status="error" title={tr("\u8BFB\u53D6\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E\u5931\u8D25")} description={loadError.message} requestId={loadError.requestId} onRetry={() => void kvQuery.refetch()}/>) : (<>
                    {kvQuery.isError && baseline !== null ? (<Alert type="warning" showIcon title={tr("\u5237\u65B0\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E\u5931\u8D25")} description={loadError.message}/>) : null}

                    {parseError ? (<Card>
                            <StateView status="error" title={tr("\u81EA\u5B9A\u4E49\u547D\u4EE4\u914D\u7F6E\u89E3\u6790\u5931\u8D25")} description={trTpl("{0} \u4F60\u53EF\u4EE5\u4FEE\u6B63 KV \u503C\u540E\u91CD\u65B0\u52A0\u8F7D\uFF0C\u6216\u91CD\u7F6E\u4E3A\u7A7A\u914D\u7F6E\u540E\u91CD\u65B0\u4FDD\u5B58\u4EE5\u8986\u76D6\u73B0\u6709\u5185\u5BB9\u3002", parseError)} action={<Space wrap>
                                        <Button onClick={() => void reload()}>{tr("\u91CD\u65B0\u52A0\u8F7D")}</Button>
                                        <Button type="primary" danger onClick={resetToEmpty}>{tr("\u91CD\u7F6E\u4E3A\u7A7A\u914D\u7F6E")}</Button>
                                    </Space>}/>
                        </Card>) : draft ? (<>
                            {saveError ? (<Alert type="error" showIcon closable title={tr("\u4FDD\u5B58\u81EA\u5B9A\u4E49\u547D\u4EE4\u5931\u8D25")} onClose={() => setSaveError(null)} description={<Space orientation="vertical" size={4}>
                                            <span>{saveError.message}</span>
                                            {saveError.requestId ? (<Typography.Text type="secondary">
                                                    Request ID: <Typography.Text code copyable={{ text: saveError.requestId }}>{saveError.requestId}</Typography.Text>
                                                </Typography.Text>) : null}
                                        </Space>}/>) : null}

                            {saveErrors.length > 0 ? (<Alert type="error" showIcon title={tr("\u8BF7\u4FEE\u6B63\u4EE5\u4E0B\u95EE\u9898\u540E\u518D\u4FDD\u5B58")} description={<Space orientation="vertical" size={2}>
                                            {saveErrors.map((error, index) => (<span key={`${error}-${index}`}>• {error}</span>))}
                                        </Space>}/>) : null}

                            <Card size="small" title={tr("\u63D0\u793A\u6587\u672C\uFF08_tips\uFF09")}>
                                <Input.TextArea value={draft.tips} onChange={(event) => updateTips(event.target.value)} rows={2} placeholder={tr("\u663E\u793A\u5728\u547D\u4EE4\u5217\u8868\u9876\u90E8\u7684\u63D0\u793A\u6587\u672C\uFF08\u53EF\u9009\uFF09")} aria-label={tr("\u63D0\u793A\u6587\u672C")}/>
                            </Card>

                            <Card size="small" title={trTpl("\u547D\u4EE4\u5206\u7C7B\uFF08{0}\uFF09", draft.categories.length)} extra={<Button type="dashed" icon={<PlusOutlined />} onClick={addCategory}>{tr("\u6DFB\u52A0\u5206\u7C7B")}</Button>}>
                                {draft.categories.length === 0 ? (<Empty description={tr("\u6682\u65E0\u547D\u4EE4\u5206\u7C7B\uFF0C\u70B9\u51FB\u201C\u6DFB\u52A0\u5206\u7C7B\u201D\u5F00\u59CB\u914D\u7F6E")}/>) : (<div className={styles.stack}>
                                        {draft.categories.map((category, categoryIndex) => (<Card key={category.id} size="small" className={styles.categoryCard} title={trTpl("\u5206\u7C7B #{0}", categoryIndex + 1)} extra={<Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeCategory(category.id)}>{tr("\u5220\u9664\u5206\u7C7B")}</Button>}>
                                                <div className={styles.stack}>
                                                    <div className={styles.itemRow}>
                                                        <div className={styles.itemField}>
                                                            <Typography.Text type="secondary">{tr("\u5206\u7C7B Key")}</Typography.Text>
                                                            <Input value={category.key} onChange={(event) => updateCategoryKey(category.id, event.target.value)} placeholder={tr("\u4F8B\u5982 survival \u6216 \u5E38\u7528\u547D\u4EE4")} status={category.key.trim() === '' ? 'error' : undefined} aria-label={tr("\u5206\u7C7B Key")}/>
                                                        </div>
                                                    </div>

                                                    {category.items.length === 0 ? (<Typography.Text type="secondary">{tr("\u8BE5\u5206\u7C7B\u6682\u65E0\u547D\u4EE4\u3002")}</Typography.Text>) : (<div className={styles.stack}>
                                                            {category.items.map((item, itemIndex) => (<div key={item.id} className={styles.itemRow}>
                                                                    <div className={styles.itemField}>
                                                                        <Typography.Text type="secondary">{tr("\u547D\u4EE4 Key #")}{itemIndex + 1}
                                                                        </Typography.Text>
                                                                        <Input value={item.key} onChange={(event) => updateItem(category.id, item.id, {
                                    key: event.target.value,
                                })} placeholder={tr("\u4F8B\u5982 c_spawn(\"berries\")")} status={item.key.trim() === '' ? 'error' : undefined} aria-label={tr("\u547D\u4EE4 Key")}/>
                                                                    </div>
                                                                    <div className={styles.itemField}>
                                                                        <Typography.Text type="secondary">{tr("\u663E\u793A\u540D\u79F0")}</Typography.Text>
                                                                        <Input value={item.name} onChange={(event) => updateItem(category.id, item.id, {
                                    name: event.target.value,
                                })} placeholder={tr("\u4F8B\u5982 \u751F\u6210\u6D46\u679C")} status={item.name.trim() === '' ? 'error' : undefined} aria-label={tr("\u547D\u4EE4\u663E\u793A\u540D\u79F0")}/>
                                                                    </div>
                                                                    <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeItem(category.id, item.id)} aria-label={tr("\u5220\u9664\u547D\u4EE4")}/>
                                                                </div>))}
                                                        </div>)}

                                                    <Button type="dashed" icon={<PlusOutlined />} onClick={() => addItem(category.id)} block>{tr("\u6DFB\u52A0\u547D\u4EE4")}</Button>
                                                </div>
                                            </Card>))}
                                    </div>)}
                            </Card>

                            <Card size="small">
                                <div className={styles.toolbar}>
                                    <Space wrap size={8}>
                                        <Tag color={dirty ? 'orange' : 'default'}>
                                            {dirty ? tr("\u6709\u672A\u4FDD\u5B58\u4FEE\u6539") : tr("\u914D\u7F6E\u5DF2\u540C\u6B65")}
                                        </Tag>
                                        <Tag>KV Key：{KV_KEY}</Tag>
                                    </Space>
                                    <Space wrap size={8}>
                                        <Button icon={<UndoOutlined />} disabled={!dirty || saving} onClick={resetDraft}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                                        <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void handleSave()}>{tr("\u4FDD\u5B58")}</Button>
                                    </Space>
                                </div>
                            </Card>

                            <Collapse size="small" items={[
                    {
                        key: 'preview',
                        label: tr("JSON \u9884\u89C8\uFF08\u65E7\u7248\u517C\u5BB9\u683C\u5F0F\uFF09"),
                        children: (<pre className={styles.rawPreview}>
                                                {formatJson(serialized)}
                                            </pre>),
                    },
                ]}/>
                        </>) : null}
                </>)}
        </div>);
}
