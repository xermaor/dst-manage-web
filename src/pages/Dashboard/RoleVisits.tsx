import { Card } from 'antd';
import EChartComponent from './EChartComponent';
import type { EChartsOption } from 'echarts';
import { useTheme } from '../../hooks/useTheme';

export interface RoleVisitItem {
    label: string;
    value: number;
}

interface RoleVisitsProps {
    chartData: RoleVisitItem[];
    title: string;
    embedded?: boolean;
}

export default function RoleVisits({ chartData, title, embedded = false }: RoleVisitsProps) {
    const { theme } = useTheme();
    const data = chartData.map((item) => ({ name: item.label, value: item.value }));
    const textColor = theme === 'dark' ? 'rgba(241,245,249,0.92)' : 'rgba(15,23,42,0.92)';
    const option: EChartsOption = {
        tooltip: { trigger: 'item' },
        legend: { top: '2%', left: 'left', type: 'scroll' },
        series: [
            {
                name: title,
                type: 'pie',
                radius: ['40%', '68%'],
                avoidLabelOverlap: true,
                itemStyle: { borderRadius: 8, borderWidth: 2 },
                label: { show: true, position: 'center', color: textColor },
                emphasis: {
                    label: { show: true, fontSize: 28, fontWeight: 'bold' },
                },
                data,
            },
        ],
    };

    if (embedded) return <EChartComponent options={option} />;
    return (
        <Card title={title}>
            <EChartComponent options={option} />
        </Card>
    );
}
