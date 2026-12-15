import { useTranslation } from 'react-i18next';
import EChartComponent from './EChartComponent.tsx';
import { Card } from 'antd';
import type { EChartsOption } from 'echarts';

export interface ActivePlayerChartData {
    xData: string[];
    y1: number[];
    y2: number[];
}

interface ActivePlayerChartProps {
    chartData: ActivePlayerChartData;
    title: string;
    embedded?: boolean;
}

export default function ActivePlayerChart({ chartData, title, embedded = false }: ActivePlayerChartProps) {
    const { t } = useTranslation();
    const options: EChartsOption = {
        tooltip: { trigger: 'axis' },
        legend: { top: 0, left: 'center', data: [t('activePlayer'), t('joinPlayer')] },
        grid: { left: '3%', right: '4%', top: 44, bottom: '3%', containLabel: true },
        toolbox: { feature: { saveAsImage: {} } },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            data: chartData.xData,
        },
        yAxis: { type: 'value' },
        series: [
            {
                name: t('activePlayer'),
                type: 'line',
                smooth: true,
                data: chartData.y1,
                lineStyle: { width: 3 },
                itemStyle: { color: '#edc82d' },
                areaStyle: { color: 'rgba(237,200,45,0.12)' },
            },
            {
                name: t('joinPlayer'),
                type: 'bar',
                data: chartData.y2,
                barMaxWidth: 24,
                itemStyle: { color: '#2265d0', borderRadius: [5, 5, 0, 0] },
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
