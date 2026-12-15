import { useMemo, useState } from 'react';
import { Card, Col, DatePicker, Empty, Row, Segmented, Skeleton, Space, Timeline, Typography, Alert } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import PageShell from '../../components/ui/PageShell';
import { ErrorState } from '../../components/ui/StateView';
import ActivePlayerChart from './ActivePlayerChart';
import UserStatistic from './UserStatistic';
import RoleVisits from './RoleVisits';
import TopNPlayerChart from './TopNPlayerChart';
import { getActivePlayers, getRegenerateTimeline, getRoleRate, getTopActivePlayers } from '../../api/validated/statistics';
import { useQuery } from '../../lib/query';
import { getErrorText } from '../../lib/http';
import { translateFormat } from '../../utils/dateUitls';
import { dstRolesMap } from '../../utils/dst';
import styles from './index.module.css';

const { RangePicker } = DatePicker;

type RangeMode = 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth';

function rangeForMode(mode: RangeMode): [Dayjs, Dayjs] {
    const now = dayjs();
    if (mode === 'lastWeek') {
        const start = now.subtract(1, 'week').startOf('week');
        return [start, start.endOf('week')];
    }
    if (mode === 'thisMonth') {
        return [now.startOf('month'), now.endOf('month')];
    }
    if (mode === 'lastMonth') {
        return [now.subtract(1, 'month').startOf('month'), now.subtract(1, 'month').endOf('month')];
    }
    return [now.startOf('week'), now.endOf('week')];
}

function filterZeroCounters<T extends { count: number }>(items: T[]): T[] {
    return items.filter((item) => item.count > 0);
}

export default function Dashboard() {
    const { t } = useTranslation();
    const [range, setRange] = useState<[Dayjs, Dayjs]>(() => rangeForMode('thisWeek'));
    const [mode, setMode] = useState<RangeMode>('thisWeek');

    const stats = useQuery({
        queryKey: ['dashboard', range[0].valueOf(), range[1].valueOf()],
        queryFn: async () => {
            const [active, top, roles] = await Promise.all([
                getActivePlayers(range[0].valueOf(), range[1].valueOf()),
                getTopActivePlayers(10, range[0].valueOf(), range[1].valueOf()),
                getRoleRate(range[0].valueOf(), range[1].valueOf()),
            ]);
            return { active, top, roles };
        },
    });

    const timeline = useQuery({
        queryKey: ['dashboard', 'regenerate', 10],
        queryFn: () => getRegenerateTimeline(10),
    });

    const activeData = useMemo(() => ({
        xData: translateFormat(stats.data?.active.x ?? []),
        y1: stats.data?.active.y1 ?? [],
        y2: stats.data?.active.y2 ?? [],
    }), [stats.data]);

    const roleData = useMemo(() => filterZeroCounters(stats.data?.roles ?? []).map((item) => {
        const label = !item.role
            ? t('dashboard.other')
            : dstRolesMap[item.role] || item.role;
        return { label, value: item.count };
    }), [stats.data, t]);

    const timelineItems = useMemo(() => (timeline.data ?? []).map((item) => {
        const date = new Date(item.CreatedAt);
        return {
            children: Number.isNaN(date.getTime()) ? item.CreatedAt : date.toLocaleString(),
        };
    }), [timeline.data]);

    const rangeOptions = [
        { label: t('time.this.week'), value: 'thisWeek' },
        { label: t('time.last.week'), value: 'lastWeek' },
        { label: t('time.this.month'), value: 'thisMonth' },
        { label: t('time.last.month'), value: 'lastMonth' },
    ];

    return (
        <PageShell maxWidth="fluid">
            <Card className={styles.toolbarCard}>
                <Space wrap size={16}>
                    <RangePicker
                        value={range}
                        allowClear={false}
                        format="YYYY-MM-DD"
                        onChange={(dates) => {
                            if (dates?.[0] && dates?.[1]) {
                                setRange([dates[0], dates[1]]);
                                setMode('thisWeek');
                            }
                        }}
                    />
                    <Segmented
                        value={mode}
                        options={rangeOptions}
                        onChange={(value) => {
                            const nextMode = value as RangeMode;
                            setMode(nextMode);
                            setRange(rangeForMode(nextMode));
                        }}
                    />
                    {stats.loading ? <Typography.Text type="secondary">{t('panel.loading')}</Typography.Text> : null}
                </Space>
            </Card>

            <UserStatistic />

            {stats.error ? (
                <div className={styles.errorState}>
                    <ErrorState
                        title="统计数据加载失败"
                        description={getErrorText(stats.error)}
                        onRetry={() => void stats.refetch()}
                    />
                </div>
            ) : null}

            <Row gutter={[16, 16]} className={styles.statsRow}>
                <Col xs={24} xl={12}>
                    <Card title={t('playerActiveOfThisWeek')}>
                        {stats.loading && !stats.data ? (
                            <Skeleton active paragraph={{ rows: 5 }} />
                        ) : (
                            <ActivePlayerChart
                                title={t('playerActiveOfThisWeek')}
                                chartData={activeData}
                                embedded
                            />
                        )}
                    </Card>
                </Col>
                <Col xs={24} xl={12}>
                    <Card title={t('roleRatioOfThisTheWeek')}>
                        {stats.loading && !stats.data ? (
                            <Skeleton active paragraph={{ rows: 5 }} />
                        ) : roleData.length ? (
                            <RoleVisits
                                title={t('roleRatioOfThisTheWeek')}
                                chartData={roleData}
                                embedded
                            />
                        ) : (
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('dashboard.noData')} />
                        )}
                    </Card>
                </Col>
                <Col xs={24} xl={12}>
                    <Card title={t('top10PlayerRankingsOfThisWeek')}>
                        {stats.loading && !stats.data ? (
                            <Skeleton active paragraph={{ rows: 5 }} />
                        ) : (stats.data?.top.length ?? 0) > 0 ? (
                            <TopNPlayerChart
                                title={t('top10PlayerRankingsOfThisWeek')}
                                chartData={stats.data?.top ?? []}
                                embedded
                            />
                        ) : (
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('dashboard.noData')} />
                        )}
                    </Card>
                </Col>
                <Col xs={24} xl={12}>
                    <Card title={t('lastRegenerateLine')}>
                        {timeline.error ? (
                            <Alert
                                type="error"
                                showIcon
                                title={getErrorText(timeline.error)}
                                action={<Typography.Link onClick={() => void timeline.refetch()}>重试</Typography.Link>}
                            />
                        ) : timelineItems.length ? (
                            <Timeline items={timelineItems} />
                        ) : (
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('dashboard.noData')} />
                        )}
                    </Card>
                </Col>
            </Row>
        </PageShell>
    );
}
