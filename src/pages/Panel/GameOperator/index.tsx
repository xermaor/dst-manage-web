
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
            <Row gutter={[16, 16]}>
                <Col xs={24} xl={10}>
                    <GameArchive />
                </Col>
                <Col xs={24} xl={14}>
                    <ServerLog />
                </Col>
                <Col xs={24}>
                    <GameLevels />
                </Col>
                <Col xs={24}>
                    <OnlinePlayers />
                </Col>
            </Row>
        </>
    )
}