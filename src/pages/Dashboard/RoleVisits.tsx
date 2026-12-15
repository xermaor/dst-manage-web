import {useTheme} from "../../hooks/useTheme";
import {Card} from "antd";
import EChartComponent from "./EChartComponent.tsx";
import type {EChartsOption} from "echarts";

export interface RoleVisitItem {
    label: string;
    value: number;
}

interface RoleVisitsProps {
    chartData: RoleVisitItem[];
    title: string;
}

export default ({chartData, title}: RoleVisitsProps) => {

    const t = useTheme()

    const data = chartData.map((item) => ({
        name: item.label,
        value: item.value
    }))
    const option: EChartsOption = {
        tooltip: {
            trigger: 'item'
        },
        legend: {
            top: '2%',
            left: 'left'
        },
        series: [
            {
                name: '',
                type: 'pie',
                radius: ['40%', '70%'],
                avoidLabelOverlap: false,
                itemStyle: {
                    borderRadius: 10,
                    // borderColor: t.theme === 'dark' ? '#141414' : '#fff',
                    borderWidth: 2,
                },
                label: {
                    show: true,
                    position: 'center',
                    color: t.theme !== 'dark' ? '#141414' : '#fff'
                },
                emphasis: {
                    label: {
                        show: true,
                        fontSize: 40,
                        fontWeight: 'bold',
                    }
                },
                // labelLine: {
                //     show: false
                // },
                data: data
            }
        ]
    };


    return (<div>
        <Card title={title}>
            <EChartComponent options={option} />
        </Card>
    </div>)
}