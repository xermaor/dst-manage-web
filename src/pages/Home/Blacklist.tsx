import NameList from "./NameList/index.tsx";
import {getNameList, saveNameList} from "../../api/validated/game";
import {useTranslation} from "react-i18next";
import type {ApiResponse, PlayerListResponse} from "../../type";

const getBlacklistApi = (): Promise<ApiResponse<PlayerListResponse>> =>
    getNameList('blacklist').then((data) => ({ code: 200, msg: 'success', data }));
const saveBlacklistApi = (cluster: string, list: PlayerListResponse): Promise<ApiResponse<void>> => {
    void cluster;
    return saveNameList('blacklist', list).then(() => ({ code: 200, msg: 'success', data: undefined }));
};

const Blacklist: React.FC = () => {

    const {t} = useTranslation();

    return (<>
        <NameList
            title={t('cluster.blacklist')}
            getApi={getBlacklistApi}
            saveApi={saveBlacklistApi}
            tips={t('cluster.blacklist.tips')}
        />
    </>)
}

export default Blacklist;
