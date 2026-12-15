
import {Col, Row,} from "antd";
import GameLevels from "../GameLevels/index.tsx";
import GameArchive from "../GameArchive/index.tsx";
import ServerLog from "../ServerLog/index.tsx";
import OnlinePlayers from "../OnlinePlayers/index.tsx";
import OS from "../OS/index.tsx";

export default () => {

    return (
        <>
            <OS />
            <br/>
            <Row gutter={[16,16]}>
                <Col xs={24} sm={24} md={10} lg={10} xl={10}>
                    <GameArchive/>
                    <br/>
                    <GameLevels/>
                </Col>
                <Col xs={24} sm={24} md={14} lg={14} xl={14}>

                    <ServerLog/>
                    <br/>
                    <OnlinePlayers/>
                </Col>

            </Row>
        </>
    )
}