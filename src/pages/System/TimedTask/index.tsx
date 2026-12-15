import { useEffect, useState } from "react";

import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Space, Table, Tag, type TableColumnsType } from "antd";
import { message } from '../../../lib/feedback';


import {useTranslation} from "react-i18next";
import {addJobTask, deleteJobTask, getJobTasks, getTaskServerTime} from "../../../api/validated/system";
import {getLevels} from "../../../api/validated/game";
import {getErrorText} from "../../../lib/http";
import styles from './index.module.css';


const { TextArea } = Input;

interface JobTask {
    jobId: string;
    uuid?: string;
    levelName: string;
    cron: string;
    prev?: string;
    next?: string;
    valid: boolean;
    comment?: string;
    announcement?: string | null;
    category: string;
    sleep?: number;
    times?: number;
}

interface JobTaskFormValues {
    date?: string;
    cron?: string;
    category: string;
    levelName: string;
    uuid?: string;
    comment?: string;
    announcement?: string;
    sleep?: number;
    times?: number;
}

interface LevelItem {
    uuid: string;
    levelName: string;
    [key: string]: unknown;
}

const taskTimeFormat = new Intl.DateTimeFormat(undefined, {
    timeZone: 'Etc/GMT-8', // IANA name for fixed UTC+8
    dateStyle: 'short',
    timeStyle: 'medium',
    hourCycle: 'h23',
});

function formatTaskTime(value?: string | null) {
    if (!value || value.startsWith('0001-01-01')) return '—';
    return taskTimeFormat.format(new Date(value));
}

interface ClockSample {
    serverMs: number;
    midpoint: number;
    uncertainty: number;
}

function TaskClocks() {
    const {t} = useTranslation();
    const [sample, setSample] = useState<ClockSample | null>(null);
    const [unavailable, setUnavailable] = useState(false);
    const [clockTick, setClockTick] = useState<{browserMs: number; perfNow: number} | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        let pending = false;
        const tickClock = () => {
            setClockTick({browserMs: Date.now(), perfNow: performance.now()});
        };
        async function sync() {
            if (document.hidden || pending) return;
            pending = true;
            const start = performance.now();
            try {
                const serverMs: number = await getTaskServerTime(controller.signal);
                const end = performance.now();
                if (controller.signal.aborted) return;
                const uncertainty = (end - start) / 2;
                setSample({serverMs, midpoint: start + uncertainty, uncertainty});
                setUnavailable(false);
                setClockTick({browserMs: Date.now(), perfNow: end});
            } catch {
                if (!controller.signal.aborted) {
                    setSample(null);
                    setUnavailable(true);
                }
            } finally {
                pending = false;
            }
        }
        void sync();
        const firstTick = window.setTimeout(tickClock, 0);
        const refresh = window.setInterval(sync, 30000);
        const clock = window.setInterval(tickClock, 1000);
        document.addEventListener('visibilitychange', sync);
        return () => {
            controller.abort();
            window.clearTimeout(firstTick);
            window.clearInterval(refresh);
            window.clearInterval(clock);
            document.removeEventListener('visibilitychange', sync);
        };
    }, []);

    const browserMs = clockTick?.browserMs ?? null;
    const serverMs = sample && clockTick ? sample.serverMs + clockTick.perfNow - sample.midpoint : null;
    const delta = sample && browserMs !== null && serverMs !== null ? browserMs - serverMs : 0;
    const warn = sample && browserMs !== null && serverMs !== null && Math.abs(delta) > 5000 + sample.uncertainty;
    return <div className={styles.clocks}>
        <Space wrap>
            <span>{t('taskClock.browser')} (UTC+8) {browserMs !== null ? taskTimeFormat.format(browserMs) : '—'}</span>
            <span>{t('taskClock.server')} (UTC+8) {serverMs !== null ? taskTimeFormat.format(serverMs) : '—'}</span>
        </Space>
        {unavailable && <Alert type="warning" showIcon title={t('taskClock.unavailable')}/>}
        {warn && <Alert type="warning" showIcon title={t(delta > 0 ? 'taskClock.ahead' : 'taskClock.behind', {
            seconds: Math.round(Math.abs(delta) / 1000),
        })} description={t('taskClock.sync')}/>}
    </div>;
}

export default ({active}: {active?: boolean}) => {

    const {t} = useTranslation()
    const jobTaskEnum: Record<string, string> = {
        "backup": t('setting.timedTask.category.backup'),
        "update": t('setting.timedTask.category.update'),
        "start": t('setting.timedTask.category.start'),
        "stop": t('setting.timedTask.category.stop'),
        "startGame": t('setting.timedTask.category.startGame'),
        "stopGame": t('setting.timedTask.category.stopGame'),

        "restart": t('setting.timedTask.category.restart'),
        "regenerate": t('setting.timedTask.category.regenerate'),
        "script": t('setting.timedTask.category.script'),
        "none": t('setting.timedTask.category.none')
    }


    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [data, setData] = useState<JobTask[]>([]);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const dataSource = data.slice(startIndex, endIndex);

    const [isOpenAddJobTask, setIsOpenAddJobTask] = useState(false)

    function getJobTaskList() {
        getJobTasks()
            .then((jobs) => {
                setData(jobs as JobTask[])
            })
            .catch((error: unknown) => {
                message.error(getErrorText(error));
            })
    }
    useEffect(() => {
        getJobTaskList()
    }, [])

    const ShowAnnouncement = ({announcement}: {announcement?: string | null}) =>{
        if (announcement === null || announcement === undefined) {
            announcement = ""
        }
        const list = announcement.split("\n")

        return(<>
            {list.map((item: string)=>(
                <div>
                    {item}
                </div>
            ))}
        </>)
    }

    const columns: TableColumnsType<JobTask> = [
        {
            title: t('setting.timedTask.column.level'),
            dataIndex: 'levelName',
            key: 'levelName',
        },
        {
            title: t('setting.timedTask.column.jobId'),
            dataIndex: 'jobId',
            key: 'jobId',
        },
        {
            title: t('setting.timedTask.column.cron'),
            dataIndex: 'cron',
            key: 'cron',
        },
        {
            title: `${t('setting.timedTask.column.prev')} (UTC+8)`,
            dataIndex: 'prev',
            key: 'prev',
            render: formatTaskTime,
        },
        {
            title: `${t('setting.timedTask.column.next')} (UTC+8)`,
            dataIndex: 'next',
            key: 'next',
            render: formatTaskTime,
        },
        {
            title: t('setting.timedTask.column.valid'),
            dataIndex: 'valid',
            key: 'valid',
            render: (_text, record) => (
                <>
                    {record.valid && <Tag color="green">{t('setting.timedTask.valid.active')}</Tag>}
                    {!record.valid && <Tag color="purple">{t('setting.timedTask.valid.inactive')}</Tag>}
                </>
            )
        },
        {
            title: t('setting.timedTask.column.comment'),
            dataIndex: 'comment',
            key: 'comment',
        },
        {
            title: t('setting.timedTask.column.announcement'),
            dataIndex: 'announcement',
            key: 'announcement',
            render: (_text, record)=> <ShowAnnouncement announcement={record.announcement} />
        },
        {
            title: t('setting.timedTask.column.category'),
            dataIndex: 'category',
            key: 'category',
            render: (_text, record)=> <Tag>{jobTaskEnum[record.category]}</Tag>
        },
        {
            title: t('panel.action'),
            key: 'action',
            render: (_text, record) => (
                <Space size="middle">

                    <Popconfirm
                        title={t('setting.timedTask.delete.title')}
                        description={t('setting.timedTask.delete.desc')}
                        onConfirm={() => {
                            void deleteJobTask(record.jobId)
                                .then(() => {
                                    message.success(t('setting.timedTask.delete.ok'))
                                    getJobTaskList()
                                })
                                .catch((error: unknown) => {
                                    message.error(getErrorText(error, t('setting.timedTask.delete.error')))
                                })
                        }}
                        onCancel={() => {

                        }}
                        okText={t('panel.y')}
                        cancelText={t('panel.n')}
                    >
                        <Button type="link" danger >{t('backup.delete')}</Button>
                    </Popconfirm>

                </Space>
            ),
        },
    ]

    interface AddJobTaskModalProps {
        isModalOpen: boolean;
        setIsModalOpen: (open: boolean) => void;
    }

    const AddJobTaskModal = ({isModalOpen, setIsModalOpen}: AddJobTaskModalProps) => {

        const [levels, setLevels] = useState<LevelItem[]>([])
        useEffect(() => {
            getLevels()
                .then((levels) => {
                    setLevels(levels as unknown as LevelItem[])
                })
                .catch((error: unknown) => {
                    message.error(getErrorText(error));
                })
        }, [])

        const [form] = Form.useForm<JobTaskFormValues>()
        const handleOk = async () => {
            let data: JobTaskFormValues;
            try {
                data = await form.validateFields();
            } catch {
                return;
            }
            if (activeTab === 'default') {
                const [hour, minute] = (data.date ?? '').split(':').map(Number);
                data.cron = `${minute} ${hour} * * *`;
                delete data.date;
            }
            // eslint-disable-next-line no-restricted-syntax
            for (const level of levels) {
                if (level.uuid === data.levelName) {
                    data.uuid = level.uuid
                    data.levelName = level.levelName
                }
            }
            void addJobTask(data)
                .then(() => {
                    setIsModalOpen(false);
                    getJobTaskList();
                    message.success(t('setting.timedTask.create.ok'));
                })
                .catch((err: unknown) => {
                    message.error(t('setting.timedTask.create.error') + getErrorText(err));
                })
        };
        const [activeTab, setActiveTab] = useState('default');

        const handleTabChange = (value: string | number) => {
            setActiveTab(String(value));
        };
        return (
            <Modal title={t('setting.timedTask.create.title')} open={isModalOpen} onOk={handleOk} onCancel={() => setIsModalOpen(false)}>
                <Alert title={t('setting.timedTask.tips1')} type="warning" showIcon closable />
                <br/>
                <Form
                    form={form}
                    layout="horizontal"
                    labelCol={{
                        span: 6,
                    }}
                    initialValues={{
                        times: 1,
                        sleep: 5
                    }}
                >
                    <Segmented
                        block
                        value={activeTab}
                        onChange={handleTabChange}
                        options={[
                            {label: t('setting.timedTask.mode.default'), value: 'default'},
                            {label: t('setting.timedTask.mode.custom'), value: 'custom'},
                        ]}
                    />
                    <br/>
                    {activeTab === 'default' && <div>
                        <Form.Item
                            label={`${t('setting.timedTask.form.time')} (UTC+8)`}
                            name='date'
                            rules={[{required: true, message: t('setting.timedTask.form.time.required'),},]}
                        >
                            <Input type="time" step={60} />
                        </Form.Item>
                    </div>}
                    {activeTab === 'custom' && <div>
                        <Form.Item
                            label={`${t('setting.timedTask.form.cron')} (UTC+8)`}
                            name='cron'
                            rules={[
                                { required: true, message: t('setting.timedTask.form.cron.required') },
                                {
                                    pattern: /^(\*|[0-5]?\d) (\*|[0-2]?\d) (\*|[1-3]?\d) (\*|[1-12]) (\*|[0-6])$/,
                                    message: t('setting.timedTask.form.cron.pattern'),
                                },
                            ]}
                        >
                            <Input placeholder={t('setting.timedTask.form.cron.placeholder')} />
                        </Form.Item>
                    </div>}
                    <Form.Item
                        label={t('setting.timedTask.column.category')}
                        name='category'
                        rules={[{required: true, message: t('setting.timedTask.form.category.required'),},]}
                    >
                        <Select
                            options={[
                                {value: 'startGame', label: t('setting.timedTask.category.startGame')},
                                {value: 'stopGame', label: t('setting.timedTask.category.stopGame')},
                                {value: 'backup', label: t('setting.timedTask.category.backup')},
                                {value: 'update', label: t('setting.timedTask.category.update')},
                                {value: 'start', label: t('setting.timedTask.category.start')},
                                {value: 'stop', label: t('setting.timedTask.category.stop')},
                                {value: 'regenerate', label: t('setting.timedTask.category.regenerate')},
                                {value: 'none', label: t('setting.timedTask.category.none')},
                            ]}
                        />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.timedTask.column.level')}
                        name='levelName'
                        rules={[{required: true, message: t('setting.timedTask.form.level.required'),},]}
                    >
                        <Select
                            options={levels.map((item) => ({
                                value: item.uuid,
                                label: item.levelName,
                            }))}
                        />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.timedTask.column.comment')}
                        name='comment'
                    >
                        <Input placeholder={t('setting.timedTask.column.comment')}
                        />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.timedTask.column.announcement')}
                        name='announcement'
                    >
                        <TextArea rows={6} placeholder={t('setting.announcement.placeholder')} />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.delay.label')}
                        name='sleep'
                    >
                        <InputNumber
                            suffix={t('setting.delay.unit')}
                            className={styles.numberInput}
                            placeholder={t('setting.delay.placeholder')} />
                    </Form.Item>
                    <Form.Item
                        label={t('setting.announcementCount.label')}
                        name='times'
                    >
                        <InputNumber
                            suffix={t('setting.announcementCount.unit')}
                            className={styles.numberInput}
                            placeholder={t('setting.announcementCount.label')} />
                    </Form.Item>
                </Form>
            </Modal>
        )
    }

    return (<>
                {active && <TaskClocks/>}
                <div>
                    <Space size={16} wrap>
                        <Button type="primary" onClick={() => {setIsOpenAddJobTask(true)}}>
                            {t('setting.timedTask.button.create')}
                        </Button>
                        <a
                            target={'_blank'}
                            href={`https://cron.qqe2.com`} rel="noreferrer" >
                            {t('setting.timedTask.onlineCron')}
                        </a>
                    </Space>
                </div>
                <br/>
                <Table
                    scroll={{
                        x: 600,
                    }}
                    columns={columns}
                    dataSource={dataSource}
                    pagination={{
                        current: currentPage,
                        pageSize,
                        total: data.length,
                        onChange: setCurrentPage,
                        showSizeChanger: true,
                        onShowSizeChange: (_current, size) => setPageSize(size),
                    }}
                />
            <AddJobTaskModal isModalOpen={isOpenAddJobTask} setIsModalOpen={setIsOpenAddJobTask}/>
    </>)
}