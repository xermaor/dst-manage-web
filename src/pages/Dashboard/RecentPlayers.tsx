import {ConfigProvider, DatePicker, Skeleton} from "antd";
import { useEffect, useState } from "react";
import {useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";

import dayjs from 'dayjs';

import EChartComponent from "./EChartComponent";
import {countRoleRate} from "../../api/statisticsApi";
import {getBeginWeek, getEndWeek} from "../../utils/dateUitls";
import {dstRolesMap} from "../../utils/dst";
import {getAntdLocale} from "../../locales/antdLocale";

const {RangePicker} = DatePicker;

export default () => {
    const {t, i18n} = useTranslation()
    const locale = getAntdLocale(i18n.resolvedLanguage || 'en')
    const {cluster} = useParams()
    const [loading, setLoading] = useState(true)
    const [chartOptions, setChartOptions] = useState<any>()

    const today = dayjs();
    const startOfWeek = today.startOf('week');
    const endOfWeek = today.endOf('week');
    const defaultRange: [dayjs.Dayjs, dayjs.Dayjs] = [startOfWeek, endOfWeek];

    const [_selectedRange, setSelectedRange] = useState<any[]>([]);

    // 处理日期范围选择变化
    const handleRangeChange = (dates: any) => {
        if (dates && dates.length === 2) {
            const [start, end] = dates;
            setSelectedRange([start, end]);
            countActivePlayersApi(start.valueOf(), end.valueOf(), false)
        } else {
            // 处理用户清空选择的情况
            setSelectedRange([]);
        }
    };

    function countActivePlayersApi(start: any, end: any, isLoading: any) {
        if (isLoading) {
            setLoading(true)
        }
        countRoleRate(cluster, start, end)
            .then((response: any) => {
                const {data} = response
                setChartOptions({
                    title: {
                        text: t('dashboard.roleRatio'),
                        left: 'center'
                    },
                    tooltip: {
                        trigger: 'item'
                    },
                    toolbox: {
                        feature: {
                            saveAsImage: {}
                        }
                    },
                    legend: {
                        orient: 'vertical',
                        left: 'left'
                    },
                    series: [
                        {
                            name: t('dashboard.roleRatio'),
                            type: 'pie',
                            radius: '50%',
                            data: data?.map((item: any) => {
                                if (item.role === '') {
                                    return ({name: "other", value: item.count})
                                }
                                if (!(item.role in dstRolesMap)) {
                                    return ({name: item.role, value: item.count})
                                }
                                return ({name: dstRolesMap[item.role], value: item.count})
                            }),
                            emphasis: {
                                itemStyle: {
                                    shadowBlur: 10,
                                    shadowOffsetX: 0,
                                    shadowColor: 'rgba(0, 0, 0, 0.5)'
                                }
                            }
                        }
                    ],
                    // color: ['#ff9a9e', '#fad0c4', '#a18cd1', '#a1c4fd'] // 设置饼图的颜色
                })
            })
            .catch((error: any) => {
                console.error(error);
            }).finally(() => {
            if (isLoading) {
                setLoading(false)
            }
        })
    }

    useEffect(() => {
        countActivePlayersApi(getBeginWeek(), getEndWeek(), true)
    }, [])

    return (<>
        <ConfigProvider locale={locale}>
            <Skeleton loading={loading}>
                <div style={{
                    paddingBottom: 8
                }}>
                    <RangePicker
                        defaultValue={defaultRange}
                        format="YYYY-MM-DD"
                        onChange={handleRangeChange}
                        needConfirm
                    />
                </div>
                <EChartComponent options={chartOptions} title={t('dashboard.roleRatio')}/>
            </Skeleton>
        </ConfigProvider>
    </>)
}