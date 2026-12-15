import { Card, Col, Row, Statistic } from 'antd';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { getActivePlayers } from '../../api/validated/statistics';
import { useQuery } from '../../lib/query';

export default function UserStatistic() {
    const { t } = useTranslation();
    const todayStart = dayjs().startOf('day');
    const monthStart = dayjs().startOf('month');
    const monthEnd = dayjs().endOf('month');

    const daily = useQuery({
        queryKey: ['dashboard', 'daily', todayStart.valueOf()],
        queryFn: () => getActivePlayers(todayStart.subtract(1, 'day').valueOf(), todayStart.valueOf()),
        staleTime: 60_000,
    });
    const monthly = useQuery({
        queryKey: ['dashboard', 'monthly', monthStart.valueOf()],
        queryFn: () => getActivePlayers(monthStart.valueOf(), monthEnd.valueOf()),
        staleTime: 60_000,
    });

    const todayUsers = daily.data?.y1[1] ?? daily.data?.y1[0] ?? 0;
    const monthUsers = monthly.data?.y1.reduce((sum, value) => sum + value, 0) ?? 0;

    return (
        <Row gutter={[16, 16]}>
            <Col xs={24} sm={12}>
                <Card loading={daily.loading && !daily.data}>
                    <Statistic
                        title={t('dashboard.today.player')}
                        value={todayUsers}
                        precision={0}
                        styles={{ content: { color: 'var(--app-accent)' } }}
                    />
                </Card>
            </Col>
            <Col xs={24} sm={12}>
                <Card loading={monthly.loading && !monthly.data}>
                    <Statistic
                        title={t('dashboard.month.player')}
                        value={monthUsers}
                        precision={0}
                        styles={{ content: { color: 'var(--app-warning)' } }}
                    />
                </Card>
            </Col>
        </Row>
    );
}
