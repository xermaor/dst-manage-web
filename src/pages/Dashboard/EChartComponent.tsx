// src/components/EChartComponent.jsx
import { useRef, useEffect } from 'react';

import * as echarts from 'echarts';
import type {EChartsOption} from 'echarts';

interface EChartComponentProps {
    options?: EChartsOption;
    title?: string;
    width?: string | number;
    height?: string | number;
}

const EChartComponent = ({ options, title: _title, width: _width, height: _height }: EChartComponentProps) => {
    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const chartInstance = echarts.init(chartRef.current);
        chartInstance.setOption(options as EChartsOption);

        // Resize chart on window resize
        const handleResize = () => {
            chartInstance.resize();
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            chartInstance.dispose();
        };
    }, [options]);

    return (
        <div ref={chartRef} style={{ width: '100%', height: '400px' }} />
    );
};

export default EChartComponent;
