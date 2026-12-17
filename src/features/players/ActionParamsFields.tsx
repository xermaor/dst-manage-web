import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { Button, Input, InputNumber, Select, Space, Switch, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { isRecord } from '../../shared/lib/guards';
import { MAX_GIVE_ITEMS } from '../../entities/player/helpers';
import type { ParamMeta } from '../../entities/player/schemas';
import { GIVE_ITEM_TYPES } from '../../entities/workbench/helpers';
import PrefabPicker from '../../shared/ui/PrefabPicker';
import styles from './PlayersPage.module.css';
interface GiveItemDraft {
    prefab: string;
    amount: number;
}
function toDrafts(value: unknown): GiveItemDraft[] {
    if (!Array.isArray(value))
        return [];
    const drafts: GiveItemDraft[] = [];
    for (const entry of value) {
        if (!isRecord(entry))
            continue;
        drafts.push({
            prefab: typeof entry.prefab === 'string' ? entry.prefab : '',
            amount: typeof entry.amount === 'number' && Number.isFinite(entry.amount)
                ? entry.amount
                : typeof entry.amount === 'string' && entry.amount.trim() !== '' && Number.isFinite(Number(entry.amount))
                    ? Number(entry.amount)
                    : 1,
        });
    }
    return drafts;
}
function GiveItemsEditor({ value, invalid, onChange, }: {
    value: unknown;
    invalid?: boolean;
    onChange: (value: GiveItemDraft[]) => void;
}) {
    const items = toDrafts(value);
    const updateItem = (index: number, patch: Partial<GiveItemDraft>) => {
        onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
    };
    const removeItem = (index: number) => {
        onChange(items.filter((_, itemIndex) => itemIndex !== index));
    };
    const addItem = () => {
        if (items.length >= MAX_GIVE_ITEMS)
            return;
        onChange([...items, { prefab: '', amount: 1 }]);
    };
    return (<Space orientation="vertical" size={8} className={styles.fullWidth}>
            {items.length === 0 ? (<Typography.Text type="secondary">{tr("\u5C1A\u672A\u6DFB\u52A0\u7269\u54C1\uFF0C\u8BF7\u81F3\u5C11\u6DFB\u52A0\u4E00\u9879\u3002")}</Typography.Text>) : null}
            {items.map((item, index) => (<div key={index} className={styles.giveItemRow}>
                    <PrefabPicker value={item.prefab} status={invalid && !item.prefab.trim() ? 'error' : undefined} placeholder={trTpl("\u7B2C {0} \u9879\u7269\u54C1\uFF0C\u5982 \u6811\u679D / twigs", index + 1)} ariaLabel={trTpl("\u7B2C {0} \u9879\u7269\u54C1 prefab", index + 1)} types={GIVE_ITEM_TYPES} onChange={(next) => updateItem(index, { prefab: next })}/>
                    <InputNumber min={1} max={100} precision={0} value={item.amount} aria-label={trTpl("\u7B2C {0} \u9879\u7269\u54C1\u6570\u91CF", index + 1)} onChange={(next) => {
                const numeric = typeof next === 'number' ? next : Number(next);
                updateItem(index, { amount: Number.isFinite(numeric) ? numeric : 1 });
            }}/>
                    <Button danger icon={<DeleteOutlined />} aria-label={trTpl("\u5220\u9664\u7B2C {0} \u9879", index + 1)} onClick={() => removeItem(index)}/>
                </div>))}
            <Space wrap>
                <Button icon={<PlusOutlined />} disabled={items.length >= MAX_GIVE_ITEMS} onClick={addItem}>{tr("\u6DFB\u52A0\u7269\u54C1\uFF08")}{items.length}/{MAX_GIVE_ITEMS}）
                </Button>
                {items.length > 0 ? (<Typography.Text type="secondary">{tr("\u6570\u91CF\u9700\u4E3A 1\u2013100 \u7684\u6574\u6570")}</Typography.Text>) : null}
            </Space>
        </Space>);
}
function numberValue(raw: unknown): number | null {
    if (typeof raw === 'number' && Number.isFinite(raw))
        return raw;
    if (typeof raw === 'string' && raw.trim() !== '') {
        const parsed = Number(raw);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}
export interface ActionParamsFieldsProps {
    actionId?: string;
    params: readonly ParamMeta[];
    values: Record<string, unknown>;
    errors: Record<string, string>;
    onChange: (name: string, value: unknown) => void;
}
export default function ActionParamsFields({ actionId, params, values, errors, onChange, }: ActionParamsFieldsProps) {
    if (params.length === 0) {
        return <Typography.Text type="secondary">{tr("\u8BE5\u52A8\u4F5C\u65E0\u9700\u989D\u5916\u53C2\u6570\u3002")}</Typography.Text>;
    }
    return (<div className={styles.paramList}>
            {params.map((param) => {
            const raw = values[param.name];
            const error = errors[param.name];
            const label = param.description || param.name;
            return (<div key={param.name} className={styles.paramField}>
                        <label className={styles.paramLabel} htmlFor={`player-param-${param.name}`}>
                            {label}
                            {param.required ? <span className={styles.requiredMark}> *</span> : null}
                            <Typography.Text type="secondary" className={styles.paramName}>
                                {param.name} · {param.type}
                            </Typography.Text>
                        </label>

                        {param.type === 'number' ? (<InputNumber id={`player-param-${param.name}`} className={styles.fullWidth} min={typeof param.min === 'number' ? param.min : undefined} max={typeof param.max === 'number' ? param.max : undefined} precision={param.name === 'amount' || param.name === 'count' ? 0 : undefined} value={numberValue(raw)} placeholder={param.description || trTpl("\u8BF7\u8F93\u5165 {0}", param.name)} status={error ? 'error' : undefined} onChange={(next) => {
                        const value = typeof next === 'number'
                            ? next
                            : next === null || next === undefined
                                ? undefined
                                : Number(next);
                        onChange(param.name, value !== undefined && Number.isFinite(value) ? value : undefined);
                    }}/>) : null}

                        {param.type === 'bool' ? (<Space size={8}>
                                <Switch id={`player-param-${param.name}`} checked={raw === true} onChange={(checked) => onChange(param.name, checked)}/>
                                <Typography.Text type="secondary">
                                    {raw === true ? tr("\u5F00\u542F") : tr("\u5173\u95ED")}
                                </Typography.Text>
                            </Space>) : null}

                        {param.type === 'string' && param.enum && param.enum.length > 0 ? (<Select id={`player-param-${param.name}`} className={styles.fullWidth} showSearch optionFilterProp="label" allowClear={!param.required} value={typeof raw === 'string' && raw !== '' ? raw : undefined} placeholder={param.description || tr("\u8BF7\u9009\u62E9")} status={error ? 'error' : undefined} options={param.enum.map((option) => ({ label: option, value: option }))} onChange={(value) => onChange(param.name, value ?? '')}/>) : null}

                        {param.type === 'string' && !(param.enum && param.enum.length > 0) && param.name === 'prefab' ? (<PrefabPicker id={`player-param-${param.name}`} value={typeof raw === 'string' ? raw : ''} status={error ? 'error' : undefined} placeholder={param.description || tr('搜索名称或输入 prefab')} ariaLabel={label} types={actionId === 'give_item' ? GIVE_ITEM_TYPES : undefined} onChange={(next) => onChange(param.name, next)}/>) : null}

                        {param.type === 'string' && !(param.enum && param.enum.length > 0) && param.name !== 'prefab' ? (<Input id={`player-param-${param.name}`} value={typeof raw === 'string' ? raw : ''} placeholder={param.description || trTpl("\u8BF7\u8F93\u5165 {0}", param.name)} status={error ? 'error' : undefined} onChange={(event) => onChange(param.name, event.target.value)}/>) : null}

                        {param.type === 'array' ? (<GiveItemsEditor value={raw} invalid={Boolean(error)} onChange={(items) => onChange(param.name, items)}/>) : null}

                        {param.pattern ? (<Typography.Text type="secondary" className={styles.paramHint}>{tr("\u683C\u5F0F\u8981\u6C42\uFF1A")}<code>{param.pattern}</code>
                            </Typography.Text>) : null}
                        {param.type === 'number' && (param.min !== null || param.max !== null) ? (<Typography.Text type="secondary" className={styles.paramHint}>{tr("\u53D6\u503C\u8303\u56F4\uFF1A")}{typeof param.min === 'number' ? param.min : '-∞'} ~{' '}
                                {typeof param.max === 'number' ? param.max : '+∞'}
                            </Typography.Text>) : null}
                        {error ? (<Typography.Text type="danger" className={styles.paramError}>
                                {error}
                            </Typography.Text>) : null}
                    </div>);
        })}
        </div>);
}
