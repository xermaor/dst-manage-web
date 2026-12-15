import NameList from "./NameList/index.tsx";
import {getNameList, saveNameList} from "../../api/validated/game";
import {useTranslation} from "react-i18next";
import type {ApiResponse, PlayerListResponse} from "../../type";

const getWhitelistApi = (): Promise<ApiResponse<PlayerListResponse>> =>
    getNameList('whitelist').then((data) => ({ code: 200, msg: 'success', data }));
const saveWhitelistApi = (cluster: string, list: PlayerListResponse): Promise<ApiResponse<void>> => {
    void cluster;
    return saveNameList('whitelist', list).then(() => ({ code: 200, msg: 'success', data: undefined }));
};

const Whitelist: React.FC = () => {

    const {t} = useTranslation();

    return (<>
        <NameList
            title={t('cluster.whitelist')}
            getApi={getWhitelistApi}
            saveApi={saveWhitelistApi}
            tips={t('cluster.whitelist.tips')}
        />
    </>)
}

export default Whitelist;
