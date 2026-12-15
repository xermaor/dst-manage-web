import {Card, Col, Row, Statistic} from 'antd';
import {useTranslation} from "react-i18next";




// eslint-disable-next-line react/prop-types
const BackupStatistic = ({size, data}: any) => {
    const {t} = useTranslation()
    return (
        <>
            <Row gutter={[16, 16]}>
                <Col xs={24} sm={12}>
                    <Card>
                        <Statistic title={t('backup.backup.number')} value={size}/>
                    </Card>
                </Col>
                <Col xs={24} sm={12}>
                    <Card>
                        <Statistic
                            title={t('backup.backup.size')}
                            value={data > 1 ? `${data} GB` : `${data * 1024} MB`}
                        />
                    </Card>
                </Col>
            </Row>
        </>
    )
}

export default BackupStatistic