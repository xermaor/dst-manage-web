import ActivePlayerChart from "./ActivePlayerChart.tsx";
import UserStatistic from "./UserStatistic.tsx";
import RoleVisits from "./RoleVisits.tsx";
import {useEffect, useState} from "react";
import {countActivePlayers, countRoleRate, countTopNActive, lastThNRegenerateApi} from "../../api/statisticsApi.tsx";
import {getBeginWeek, getEndWeek, translateFormat} from "../../utils/dateUitls.ts";
import {useTranslation} from "react-i18next";
import i18n from "i18next";
import {useParams} from "react-router-dom";
import dayjs from "dayjs";
import {dstRolesMap} from "../../utils/dst.ts";
import {Card, Col, ConfigProvider, DatePicker, Row, Segmented, Space, Timeline, type TimelineProps} from "antd";
import type {AxiosResponse} from "axios";
import type {TopNPlayerItem} from "./TopNPlayerChart.tsx";
import type {RoleVisitItem} from "./RoleVisits.tsx";

import TopNPlayerChart from "./TopNPlayerChart.tsx";
import {getAntdLocale} from "../../locales/antdLocale";

const {RangePicker} = DatePicker;

interface ActivePlayersSeries {
    x: number[];
    y1: number[];
    y2: number[];
}

interface ActivePlayersAxiosData {
    data: ActivePlayersSeries;
}

interface RoleRateItem {
    role: string;
    count: number;
}

interface RoleRateResponse {
    data: RoleRateItem[];
}

interface TopNActiveResponse {
    data: TopNPlayerItem[];
}

interface RegenerateItem {
    CreatedAt: string;
}

interface RegenerateResponse {
    data: RegenerateItem[];
}

interface UserChartData {
    title: string;
    xData: string[];
    y1: number[];
    y2: number[];
}

interface TopNChartData {
    title: string;
    chartData: TopNPlayerItem[];
}

interface RoleRateChartData {
    title: string;
    chartData: RoleVisitItem[];
}

type TimelineItems = NonNullable<TimelineProps['items']>;

export default () => {

    const {t} = useTranslation()
    const currentLocale = getAntdLocale(i18n.resolvedLanguage || 'en');
    const {cluster} = useParams()

    const today = dayjs();
    const startOfWeek = today.startOf('week');
    const endOfWeek = today.endOf('week');
    const defaultRange: [dayjs.Dayjs, dayjs.Dayjs] = [startOfWeek, endOfWeek];
    const [, setSelectedRange] = useState<dayjs.Dayjs[]>([]);

    // 处理日期范围选择变化
    const handleRangeChange = (dates: (dayjs.Dayjs | null)[] | null) => {
        if (dates && dates.length === 2) {
            const [start, end] = dates;
            if (start && end) {
                setSelectedRange([start, end]);
                count(start.valueOf(), end.valueOf())
            }
        } else {
            // 处理用户清空选择的情况
            setSelectedRange([]);
        }
    };

    const [userChartData, setUserChartData] = useState<UserChartData>({
        title: '',
        xData: [],
        y1: [],
        y2: []
    })

    const [topNActive, setTopNActive] = useState<TopNChartData>({
        title: t('top10PlayerRankingsOfThisWeek'),
        chartData: [],
    })

    const [roleRate, setRoleRate] = useState<RoleRateChartData>({
        title: t('roleRatioOfThisTheWeek'),
        chartData: [],
    })

    const [timelineList, setTimelineList] = useState<TimelineItems>([])

    function count(start: number | string, end: number | string) {
        countActivePlayers(cluster, "DAY", start, end)
            .then((response: AxiosResponse<ActivePlayersAxiosData>) => {
                const {data} = response
                setUserChartData({
                    title: t('playerActiveOfThisWeek'),
                    xData: translateFormat(data.data.x),
                    y1: data.data.y1,
                    y2: data.data.y2,
                })
            })
            .catch((ereor: unknown) => {
                console.error(ereor);
            })

        countTopNActive(cluster, 10, start, end)
            .then((response: TopNActiveResponse) => {
                const {data} = response
                setTopNActive({
                    title: t('top10PlayerRankingsOfThisWeek'),
                    chartData: data
                })
            })
            .catch((ereor: unknown) => {
                console.error(ereor);
            })

        countRoleRate(cluster, start, end)
            .then((response: RoleRateResponse) => {
                const {data} = response
                setRoleRate({
                    title: t('roleRatioOfThisTheWeek'),
                    chartData: data.map((item) => {
                        if (item.role === '') {
                            return ({label: "other", value: item.count})
                        }
                        if (!(item.role in dstRolesMap)) {
                            return ({label: item.role, value: item.count})
                        }
                        return ({label: dstRolesMap[item.role], value: item.count})
                    })
                })
            })
            .catch((ereor: unknown) => {
                console.error(ereor);
            })
    }

    useEffect(() => {
        count(getBeginWeek(), getEndWeek())
        lastThNRegenerateApi(cluster, 10)
            .then((response: RegenerateResponse) => {
                const {data} = response
                const regenerates = data.map((regenerate) => {
                    const data = new Date(regenerate.CreatedAt)
                    return {children: data.toLocaleString()}
                })
                setTimelineList(regenerates)
            })
            .catch((ereor: unknown) => {
                console.error(ereor);
            })

    }, [])


    return (
        <div>
            <ConfigProvider locale={currentLocale}>
                <Card>
                    <Space wrap size={16}>
                        <RangePicker
                            defaultValue={defaultRange}
                            format="YYYY-MM-DD"
                            // locale="zh-cn" // 可选，设置为中文或其他语言
                            onChange={handleRangeChange}
                            needConfirm
                        />
                        <Segmented
                            options={[t('time.this.week'), t('time.last.week'), t('time.this.month'), t('time.last.month')]}
                            onChange={(value: string | number) => {
                                if (value === t('time.last.week')) {
                                    count(dayjs().subtract(1, 'week').startOf('week').format('YYYY-MM-DD').valueOf(), dayjs().subtract(1, 'week').endOf('week').format('YYYY-MM-DD').valueOf())
                                } else if (value === t('time.this.month')) {
                                    count(dayjs().startOf('month').format('YYYY-MM-DD').valueOf(), dayjs().endOf('month').format('YYYY-MM-DD').valueOf())
                                } else if (value === t('time.last.month')) {
                                    count(dayjs().subtract(1, 'month').startOf('month').format('YYYY-MM-DD').valueOf(), dayjs().subtract(1, 'month').endOf('month').format('YYYY-MM-DD').valueOf())
                                } else {
                                    // 本周
                                    count(dayjs().startOf('week').format('YYYY-MM-DD').valueOf(), dayjs().endOf('week').format('YYYY-MM-DD').valueOf())
                                }
                            }}
                        />
                    </Space>
                </Card>
                <br/>
                <UserStatistic/>
                <br/>
                <Row gutter={[16, 16]}>
                    <Col xs={24} sm={24} md={12} lg={12} xl={12}>
                        <ActivePlayerChart title={t("playerActiveOfThisWeek")} chartData={userChartData}/>
                    </Col>

                    <Col xs={24} sm={24} md={12} lg={12} xl={12}>
                        <RoleVisits chartData={roleRate.chartData} title={t('roleRatioOfThisTheWeek')}/>
                    </Col>

                    <Col xs={24} sm={24} md={12} lg={12} xl={12}>
                        <TopNPlayerChart title={t("top10PlayerRankingsOfThisWeek")} chartData={topNActive.chartData}/>
                    </Col>

                    <Col xs={24} sm={24} md={12} lg={12} xl={12}>
                        <Card title={t("lastRegenerateLine")}>
                            <Timeline items={timelineList}/>
                        </Card>
                    </Col>
                </Row>
            </ConfigProvider>
        </div>
    );
}