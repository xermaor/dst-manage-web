import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card, Select, Space, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import StateView from '../../shared/ui/StateView';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import { pickMapWorld } from '../../entities/map/helpers';
import WorldMapTab from './WorldMapTab';
import { useWorldJobInvalidation } from './useWorldJobInvalidation';
import { errorRequestId, errorText } from './errors';
import styles from './worlds.module.css';

function readCurrentWorld(): string | null {
    try {
        return localStorage.getItem('currentWorld');
    } catch {
        return null;
    }
}

export default function WorldMapPage() {
    useWorldJobInvalidation();
    const [searchParams, setSearchParams] = useSearchParams();
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 5000,
        refetchOnWindowFocus: true,
    });
    const worlds = useMemo(() => worldsQuery.data ?? [], [worldsQuery.data]);
    const worldUuids = useMemo(() => worlds.map((world) => world.uuid).filter(Boolean), [worlds]);
    const requestedWorld = searchParams.get('world') ?? searchParams.get('uuid');
    const selectedUuid = pickMapWorld(worldUuids, requestedWorld, readCurrentWorld());

    const handleSelect = (value: string) => {
        const next = new URLSearchParams(searchParams);
        next.set('world', value);
        next.delete('uuid');
        setSearchParams(next, { replace: true });
    };

    const selector = (
        <Space size={8} wrap align="center">
            <Typography.Text strong>{tr("选择世界")}</Typography.Text>
            <Select
                className={styles.mapWorldSelect}
                value={selectedUuid || undefined}
                placeholder={tr("请选择世界")}
                loading={worldsQuery.isLoading}
                disabled={worlds.length === 0}
                options={worlds.map((world) => ({
                    value: world.uuid,
                    label: world.name && world.name !== world.uuid
                        ? `${world.name} (${world.uuid})`
                        : world.uuid,
                }))}
                onChange={handleSelect}
                aria-label={tr("选择世界")}
            />
        </Space>
    );

    const headerActions = (
        <Space wrap>
            <Link to="/worlds">
                <Button>{tr("返回世界列表")}</Button>
            </Link>
            <Button
                icon={<ReloadOutlined />}
                onClick={() => void worldsQuery.refetch()}
                loading={worldsQuery.isFetching && !worldsQuery.isLoading}
            >
                {tr("刷新")}
            </Button>
        </Space>
    );

    let content: ReactNode;
    if (worldsQuery.isLoading && worlds.length === 0) {
        content = <StateView status="loading" rows={6} />;
    } else if (worldsQuery.isError && worlds.length === 0) {
        content = (
            <StateView
                status="error"
                title={tr("加载世界列表失败")}
                description={errorText(worldsQuery.error, tr("加载世界列表失败"))}
                requestId={errorRequestId(worldsQuery.error)}
                onRetry={() => void worldsQuery.refetch()}
            />
        );
    } else if (worlds.length === 0) {
        content = (
            <StateView
                status="empty"
                title={tr("暂无可预览的世界")}
                description={tr("请先在房间中创建世界，再返回此页面生成和预览地图。")}
                action={
                    <Link to="/worlds">
                        <Button type="primary">{tr("前往世界管理")}</Button>
                    </Link>
                }
            />
        );
    } else if (!selectedUuid) {
        content = (
            <StateView
                status="empty"
                title={tr("请选择要预览的世界")}
                description={tr("当前存在多个世界，请在上方选择器中选择一个世界以查看地图。")}
            />
        );
    } else {
        content = <WorldMapTab key={selectedUuid} uuid={selectedUuid} active />;
    }

    return (
        <>
            <PageHeader
                title={tr("世界地图")}
                description={tr("基于世界最新存档生成并预览地图，支持手动重新生成与下载。")}
                breadcrumb={[
                    { title: <Link to="/worlds">{tr("世界管理")}</Link> },
                    { title: tr("世界地图") },
                ]}
                actions={headerActions}
            />

            {worldsQuery.isError && worlds.length > 0 ? (
                <Alert
                    className={styles.notice}
                    type="warning"
                    showIcon
                    title={tr("刷新世界列表失败")}
                    description={errorText(worldsQuery.error, tr("刷新世界列表失败"))}
                />
            ) : null}

            <div className={styles.tabContent}>
                <Card className={styles.sectionCard} size="small">
                    <div className={styles.mapToolbar}>
                        {selector}
                        <Typography.Text type="secondary">
                            {trTpl("当前共 {0} 个世界", worlds.length)}
                        </Typography.Text>
                    </div>
                </Card>
                {content}
            </div>
        </>
    );
}
