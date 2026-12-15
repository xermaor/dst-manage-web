import { Card } from 'antd';
import EChartComponent from './EChartComponent.tsx';
import type { EChartsOption } from 'echarts';

export interface TopNPlayerItem {
    name: string;
    count: number;
}

interface TopNPlayerChartProps {
    chartData: TopNPlayerItem[];
    title: string;
    embedded?: boolean;
}

export default function TopNPlayerChart({ chartData, title, embedded = false }: TopNPlayerChartProps) {
    const ydata = chartData.map((item) => item.name).reverse();
    const xdata = chartData.map((item) => item.count).reverse();
    const options: EChartsOption = {
        tooltip: { trigger: 'axis' },
        grid: { left: 12, right: 36, bottom: 12, top: 12, containLabel: true },
        xAxis: { type: 'value', show: false },
        yAxis: {
            type: 'category',
            data: ydata,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: {
                width: 120,
                overflow: 'truncate',
            },
        },
        series: [
            {
                type: 'bar',
                showBackground: true,
                label: { show: true, position: 'right', color: '#edc82d' },
                barWidth: 16,
                itemStyle: { color: '#5B8FF9', borderRadius: [5, 5, 5, 5] },
                data: xdata,
            },
        ],
    };

    if (embedded) return <EChartComponent options={options} />;
    return (
        <Card title={title}>
            <EChartComponent options={options} title={title} />
        </Card>
    );
}
