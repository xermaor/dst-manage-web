import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, Input, Space, Tag, Typography } from 'antd';
import { SaveOutlined, UndoOutlined } from '@ant-design/icons';
import CodeEditor from '../../shared/ui/CodeEditor';
import StateView from '../../shared/ui/StateView';
import { message } from '../../lib/feedback';
import { changedConfigFields, configFieldLabel, diffConfigFields, hasConfigChanges, hasEtagChanged, normalizeEtag, type ConfigDraft, } from '../../entities/world/helpers';
import { fetchWorldConfig, saveWorldConfig, worldKeys } from '../../entities/world/queries';
import type { WorldConfig as WorldConfigDTO } from '../../entities/world/schemas';
import { ApiError } from '../../shared/api/http';
import { errorRequestId, errorText, isValidationError, isVersionConflict, validationField, } from './errors';
import { useDialogDraft } from '../../shared/workspace/dialogDraft';
import styles from './worlds.module.css';
function draftFromConfig(config: WorldConfigDTO): ConfigDraft {
    return {
        serverIni: config.serverIni,
        levelDataOverride: config.levelDataOverride,
        modOverrides: config.modOverrides,
    };
}
interface ConflictState {
    etag: string;
    config: WorldConfigDTO;
}
interface EditorState {
    base: WorldConfigDTO | null;
    draft: ConfigDraft;
    appliedEtag: string;
    conflict: ConflictState | null;
}
const EMPTY_STATE: EditorState = {
    base: null,
    draft: { serverIni: '', levelDataOverride: '', modOverrides: '' },
    appliedEtag: '',
    conflict: null,
};
function EditorBlock({ label, hint, changed, children, }: {
    label: string;
    hint?: string;
    changed: boolean;
    children: ReactNode;
}) {
    return (<div className={styles.editorBlock}>
            <div className={styles.editorLabel}>
                <Typography.Text strong>{label}</Typography.Text>
                {changed ? <Tag color="orange">{tr("\u5DF2\u4FEE\u6539")}</Tag> : null}
                {hint ? <Typography.Text type="secondary">{hint}</Typography.Text> : null}
            </div>
            {children}
        </div>);
}
export default function WorldConfigTab({ uuid, active, }: {
    uuid: string;
    active: boolean;
}) {
    const queryClient = useQueryClient();
    const [state, setState] = useState<EditorState>(EMPTY_STATE);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<unknown>(null);
    const [lastDiff, setLastDiff] = useState<string[]>([]);
    const configQuery = useQuery({
        queryKey: worldKeys.config(uuid),
        queryFn: () => fetchWorldConfig(uuid),
        enabled: active && Boolean(uuid),
        staleTime: 0,
        refetchOnWindowFocus: false,
    });
    useEffect(() => {
        const data = configQuery.data;
        if (!data)
            return;
        // Sync the editor baseline/conflict state with server config snapshots.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState((prev) => {
            if (!prev.base) {
                return {
                    base: data,
                    draft: draftFromConfig(data),
                    appliedEtag: normalizeEtag(data.etag),
                    conflict: null,
                };
            }
            if (!hasEtagChanged(prev.appliedEtag, data.etag)) {
                return prev;
            }
            const dirty = hasConfigChanges(prev.base, prev.draft);
            if (dirty) {
                return {
                    ...prev,
                    conflict: { etag: data.etag, config: data },
                };
            }
            return {
                base: data,
                draft: draftFromConfig(data),
                appliedEtag: normalizeEtag(data.etag),
                conflict: null,
            };
        });
    }, [configQuery.data]);
    const baseDraft = state.base ? draftFromConfig(state.base) : null;
    const dirtyFields = state.base ? changedConfigFields(baseDraft, state.draft) : [];
    const dirty = dirtyFields.length > 0;
    useDialogDraft(dirty, saving);
    const validationFieldName = validationField(saveError);
    const updateDraft = (field: keyof ConfigDraft, value: string) => {
        setState((prev) => ({ ...prev, draft: { ...prev.draft, [field]: value } }));
    };
    const resetDraft = () => {
        if (!state.base)
            return;
        setState((prev) => ({
            ...prev,
            draft: draftFromConfig(prev.base as WorldConfigDTO),
            conflict: null,
        }));
        setSaveError(null);
    };
    const applyServerConfig = (config: WorldConfigDTO) => {
        setState({
            base: config,
            draft: draftFromConfig(config),
            appliedEtag: normalizeEtag(config.etag),
            conflict: null,
        });
        setSaveError(null);
    };
    const reloadFromServer = async () => {
        setSaveError(null);
        const result = await configQuery.refetch();
        const latest = result.data ?? state.conflict?.config;
        if (latest)
            applyServerConfig(latest);
    };
    const handleSave = async () => {
        if (!state.base || saving)
            return;
        const payload = diffConfigFields(baseDraft, state.draft);
        if (Object.keys(payload).length === 0) {
            message.info(tr("\u6CA1\u6709\u9700\u8981\u4FDD\u5B58\u7684\u66F4\u6539"));
            return;
        }
        setSaving(true);
        setSaveError(null);
        setLastDiff([]);
        try {
            const result = await saveWorldConfig(uuid, {
                etag: state.base.etag,
                payload,
            });
            const nextConfig: WorldConfigDTO = result.config;
            applyServerConfig(nextConfig);
            setLastDiff(result.diff.length > 0 ? result.diff : Object.keys(payload));
            queryClient.setQueryData(worldKeys.config(uuid), nextConfig);
            message.success(tr("\u4E16\u754C\u914D\u7F6E\u5DF2\u4FDD\u5B58"));
            void queryClient.invalidateQueries({ queryKey: worldKeys.detail(uuid) });
        }
        catch (error) {
            setSaveError(error);
            if (isVersionConflict(error)) {
                void configQuery.refetch();
            }
            message.error(errorText(error, tr("\u4FDD\u5B58\u4E16\u754C\u914D\u7F6E\u5931\u8D25")));
        }
        finally {
            setSaving(false);
        }
    };
    if (configQuery.isLoading && !state.base) {
        return <StateView status="loading" rows={10}/>;
    }
    if (configQuery.isError && !state.base) {
        return (<StateView status="error" title={tr("\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25")} description={errorText(configQuery.error, tr("\u52A0\u8F7D\u4E16\u754C\u914D\u7F6E\u5931\u8D25"))} requestId={errorRequestId(configQuery.error)} onRetry={() => void configQuery.refetch()}/>);
    }
    if (!state.base) {
        return <StateView status="empty" title={tr("\u6682\u65E0\u914D\u7F6E\u5185\u5BB9")}/>;
    }
    const conflictMessage = errorText(saveError, tr("\u4FDD\u5B58\u4E16\u754C\u914D\u7F6E\u5931\u8D25"));
    const validationCode = saveError instanceof ApiError ? saveError.errorCode : '';
    const errorFieldLabel = validationFieldName
        ? configFieldLabel(validationFieldName)
        : null;
    return (<div className={styles.tabContent}>
            <Card className={styles.sectionCard} size="small">
                <div className={styles.configToolbar}>
                    <div className={styles.configMeta}>
                        <span>{tr("\u914D\u7F6E\u7248\u672C\uFF1A")}</span>
                        <Typography.Text code copyable={{ text: state.base.etag }}>
                            {state.base.etag ? state.base.etag.slice(0, 16) : tr("\u65E0")}
                        </Typography.Text>
                        {dirty ? <Tag color="orange">{tr("\u6709\u672A\u4FDD\u5B58\u7684\u66F4\u6539")}</Tag> : <Tag color="success">{tr("\u5DF2\u540C\u6B65")}</Tag>}
                    </div>
                    <Space wrap>
                        <Button icon={<UndoOutlined />} onClick={resetDraft} disabled={!dirty || saving}>{tr("\u91CD\u7F6E\u4FEE\u6539")}</Button>
                        <Button icon={<SaveOutlined />} type="primary" onClick={() => void handleSave()} loading={saving} disabled={!dirty}>{tr("\u4FDD\u5B58\u914D\u7F6E")}</Button>
                    </Space>
                </div>
            </Card>

            {state.conflict ? (<Alert type="warning" showIcon title={tr("\u670D\u52A1\u5668\u914D\u7F6E\u5DF2\u66F4\u65B0")} description={<Space orientation="vertical" size={8}>
                            <span>{tr("\u4F60\u6B63\u5728\u7F16\u8F91\u8349\u7A3F\u671F\u95F4\uFF0C\u670D\u52A1\u5668\u4E0A\u7684\u914D\u7F6E\u5DF2\u88AB\u4FEE\u6539\uFF08\u65B0\u7248\u672C")}{state.conflict.etag.slice(0, 12) || tr("\u672A\u77E5")}{tr("\uFF09\u3002\u5F53\u524D\u8349\u7A3F\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u91CD\u65B0\u52A0\u8F7D\u670D\u52A1\u5668\u914D\u7F6E\u540E\u518D\u5408\u5E76\u4FEE\u6539\u3002")}</span>
                            <Button size="small" type="primary" onClick={() => void reloadFromServer()}>{tr("\u91CD\u65B0\u52A0\u8F7D\u670D\u52A1\u5668\u914D\u7F6E")}</Button>
                        </Space>}/>) : null}

            {saveError ? (<Alert type="error" showIcon closable onClose={() => setSaveError(null)} title={isVersionConflict(saveError)
                ? tr("\u4FDD\u5B58\u5931\u8D25\uFF1A\u914D\u7F6E\u7248\u672C\u51B2\u7A81 (ERR_VERSION_CONFLICT)") : isValidationError(saveError)
                ? trTpl("\u4FDD\u5B58\u5931\u8D25\uFF1A{0} \u683C\u5F0F\u9519\u8BEF", errorFieldLabel ?? tr("\u914D\u7F6E")) : tr("\u4FDD\u5B58\u5931\u8D25")} description={<Space orientation="vertical" size={4}>
                            <span>
                                {validationCode ? `${conflictMessage}` : conflictMessage}
                            </span>
                            {isVersionConflict(saveError) ? (<span>{tr("\u8349\u7A3F\u5DF2\u4FDD\u7559\u3002\u8BF7\u70B9\u51FB\u5237\u65B0\u83B7\u53D6\u6700\u65B0\u914D\u7F6E\uFF0C\u518D\u91CD\u65B0\u5E94\u7528\u4F60\u7684\u4FEE\u6539\u3002")}</span>) : null}
                            {errorRequestId(saveError) ? (<Typography.Text type="secondary">
                                    Request ID: <Typography.Text code>{errorRequestId(saveError)}</Typography.Text>
                                </Typography.Text>) : null}
                        </Space>} action={isVersionConflict(saveError) ? (<Button size="small" onClick={() => void reloadFromServer()}>{tr("\u5237\u65B0\u914D\u7F6E")}</Button>) : undefined}/>) : null}

            {lastDiff.length > 0 ? (<Alert type="success" showIcon title={tr("\u914D\u7F6E\u5DF2\u4FDD\u5B58")} description={<div className={styles.diffList}>
                            <span>{tr("\u5DF2\u66F4\u65B0\u6587\u4EF6\uFF1A")}</span>
                            {lastDiff.map((field) => (<Tag key={field} color="green">
                                    {configFieldLabel(field)}
                                </Tag>))}
                        </div>}/>) : null}

            <EditorBlock label="server.ini" hint={tr("\u4E16\u754C\u7AEF\u53E3\u4E0E\u5206\u7247\u914D\u7F6E\uFF08INI \u683C\u5F0F\uFF09")} changed={dirtyFields.includes('serverIni')}>
                <Input.TextArea className={styles.monoTextarea} value={state.draft.serverIni} onChange={(event) => updateDraft('serverIni', event.target.value)} autoSize={{ minRows: 10, maxRows: 22 }} spellCheck={false} aria-label={tr("server.ini \u914D\u7F6E")} status={validationFieldName === 'serverIni' ? 'error' : undefined}/>
            </EditorBlock>

            <EditorBlock label="leveldataoverride.lua" hint={tr("\u4E16\u754C\u751F\u6210\u4E0E\u8D44\u6E90\u8986\u76D6\u914D\u7F6E\uFF08Lua \u683C\u5F0F\uFF09")} changed={dirtyFields.includes('levelDataOverride')}>
                <CodeEditor value={state.draft.levelDataOverride} language="lua" height={380} onChange={(value) => updateDraft('levelDataOverride', value)} ariaLabel={tr("leveldataoverride.lua \u914D\u7F6E")}/>
            </EditorBlock>

            <EditorBlock label="modoverrides.lua" hint={tr("\u4E16\u754C\u6A21\u7EC4\u8986\u76D6\u914D\u7F6E\uFF08Lua \u683C\u5F0F\uFF09")} changed={dirtyFields.includes('modOverrides')}>
                <CodeEditor value={state.draft.modOverrides} language="lua" height={320} onChange={(value) => updateDraft('modOverrides', value)} ariaLabel={tr("modoverrides.lua \u914D\u7F6E")}/>
            </EditorBlock>
        </div>);
}
