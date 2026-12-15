
import {useState} from 'react';
import {Card, Col, Progress, Row, Statistic, Tooltip} from 'antd';
import {useTranslation} from "react-i18next";
import {useSystemInfoStream} from "../../../hooks/useSystemInfoStream";
import type {SystemInfo} from "../../../hooks/useSystemInfoStream";
import styles from './index.module.css';

interface DiskDevice {
    device?: string;
    mountpoint?: string;
    total?: number;
    usage?: number;
}

function toNumber(value: unknown, fallback: number = 0) {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
}

function formatData(data: unknown, num: number) {
    return toNumber(data).toFixed(num)
}

function roundTo(value: unknown, digits: number = 1) {
    const factor = 10 ** digits;
    return Math.round(toNumber(value) * factor) / factor;
}

function bytesToGB(bytes: unknown) {
    return toNumber(bytes) / 1024 / 1024 / 1024;
}

function clampPercent(value: unknown) {
    const num = toNumber(value);
    return Math.max(0, Math.min(100, num));
}

const StatisticValue = Statistic;

export default () => {

    const {t} = useTranslation()
    const [systeminfo, setSysteminfo] = useState<SystemInfo | null>(null)
    const [loadError, setLoadError] = useState('')

    const hasSystemInfo = Boolean(systeminfo)
    const cpuUsedPercent = roundTo(clampPercent(systeminfo?.cpu?.cpuUsedPercent), 1);
    const cpuPercentRaw = systeminfo?.cpu?.cpuPercent;
    const cpuPercent = Array.isArray(cpuPercentRaw) ? cpuPercentRaw : []
    const cpuCores = systeminfo?.cpu?.cores ?? '--'
    const memTotalGB = bytesToGB(systeminfo?.mem?.total);
    const memUsedPercent = roundTo(clampPercent(systeminfo?.mem?.usedPercent), 1);
    const memUsedGB = bytesToGB(systeminfo?.mem?.used);
    const memAvailableGB = bytesToGB(systeminfo?.mem?.available);

    const rawDiskDevices = systeminfo?.disk?.devices;
    const diskDevices: DiskDevice[] = Array.isArray(rawDiskDevices) ? rawDiskDevices : []
    const diskUniqueDevices: DiskDevice[] = []
    const diskSeen = new Set<string>()
    for (const item of diskDevices) {
        // gopsutil can report the same btrfs device through multiple bind/subvolume mountpoints.
        // Count the same device+total only once so the panel does not inflate disk capacity.
        const key = `${item?.device || item?.mountpoint || ''}:${item?.total || 0}`
        if (diskSeen.has(key)) continue
        diskSeen.add(key)
        diskUniqueDevices.push(item)
    }
    const diskTotal = diskUniqueDevices.map((item) => toNumber(item.total))
        .reduce((prev, curr) => prev + curr, 0) / 1024

    const diskFree = diskUniqueDevices.map((item) => {
        const total = toNumber(item.total)
        const usage = clampPercent(item.usage)
        return total - (total * usage * 0.01)
    }).reduce((prev, curr) => prev + curr, 0) / 1024

    const diskUsage = roundTo(diskTotal > 0 ? clampPercent((diskTotal - diskFree) / diskTotal * 100) : 0, 1);
    const panelMemUsageMB = toNumber(systeminfo?.panelMemUsage) / 1024;
    const panelDescription = hasSystemInfo
        ? `${systeminfo?.host?.os || '--'} /${systeminfo?.host?.kernelArch || '--'}-${systeminfo?.host?.platform || '--'}`
        : (loadError || t('panel.loading'))

    // 使用 SSE 替代轮询获取系统信息
    useSystemInfoStream({
        onData: (data: SystemInfo) => {
            setSysteminfo(data)
            setLoadError('')
        },
        onError: (err: Event) => {
            console.error('System info stream error:', err)
            const errorMessage = (err as Event & { message?: string })?.message
            setLoadError(errorMessage || t('panel.systemInfo.fetchError'))
        },
        onOpen: () => {
            console.log('System info stream connected')
        }
    })


    return (
        <>
                <Row gutter={[16, 16]}>
                    <Col xs={24} md={12} xl={6}>
                        <Card className={styles.fullHeightCard}>
                            <Statistic title={t('panel.panel')}
                                       value={hasSystemInfo ? `${formatData(panelMemUsageMB, 2)} M` : '--'}
                                       suffix={panelDescription}/>
                        </Card>
                    </Col>
                    <Col xs={24} md={12} xl={6}>
                        <Card className={styles.fullHeightCard}>
                            <Statistic title={t('panel.memoryUsage')}
                                       value={hasSystemInfo ? `${formatData(memUsedGB, 2)} GB` : '--'}
                                       prefix={<Progress type="circle" percent={memUsedPercent}
                                                         strokeColor={memUsedPercent > 70 ? 'red' : '#5BD171'}
                                                         size={56} strokeWidth={8}/>}
                                       suffix={<StatisticValue title={t('panel.totalMem')}
                                                               value={hasSystemInfo ? `${formatData(memAvailableGB, 2)} / ${formatData(memTotalGB, 2)} GB` : '--'}/>}/>
                        </Card>
                    </Col>
                    <Col xs={24} md={12} xl={6}>
                        <Card className={styles.fullHeightCard}>
                            <Statistic title={t('panel.cpuUsage')}
                                       value={hasSystemInfo ? `${formatData(cpuUsedPercent, 1)} %` : '--'}
                                       prefix={<Tooltip placement="rightTop" title={(
                                           <div>
                                               {cpuPercent.map((value: number, index: number) => (
                                                   <div key={index}>
                                                       {t('panel.core', {index})}: {formatData(value, 1)}%
                                                       <Progress percent={roundTo(clampPercent(value), 1)} size="small" strokeColor={'#5BD171'} status="active"/>
                                                   </div>
                                               ))}
                                           </div>
                                       )}>
                                           <Progress type="circle" percent={cpuUsedPercent}
                                                     strokeColor={cpuUsedPercent > 70 ? 'red' : ''}
                                                     size={56} strokeWidth={8}/>
                                       </Tooltip>}
                                       suffix={<StatisticValue title={t('panel.cpuCores')} value={`${cpuCores} `}/>}/>
                        </Card>
                    </Col>
                    <Col xs={24} md={12} xl={6}>
                        <Card className={styles.fullHeightCard}>
                            <Statistic title={t('panel.diskFree')}
                                       value={hasSystemInfo ? `${formatData(diskFree, 2)} GB` : '--'}
                                       prefix={<Progress type="circle" percent={diskUsage}
                                                         strokeColor={diskUsage > 90 ? 'red' : ''}
                                                         size={56} strokeWidth={8}/>}
                                       suffix={<StatisticValue title={t('panel.totalDisk')}
                                                               value={hasSystemInfo ? `${formatData(diskTotal, 2)} GB` : '--'}/>}/>
                        </Card>
                    </Col>
                </Row>
        </>
    )
}