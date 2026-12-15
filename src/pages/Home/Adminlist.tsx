import NameList from "./NameList/index.tsx";
import {getNameList, saveNameList} from "../../api/validated/game";
import {useTranslation} from "react-i18next";
import type {ApiResponse, PlayerListResponse} from "../../type";

const getAdminlistApi = (): Promise<ApiResponse<PlayerListResponse>> =>
    getNameList('admin').then((data) => ({ code: 200, msg: 'success', data }));
const saveAdminlistApi = (cluster: string, list: PlayerListResponse): Promise<ApiResponse<void>> => {
    void cluster;
    return saveNameList('admin', list).then(() => ({ code: 200, msg: 'success', data: undefined }));
};

const Adminlist: React.FC = () => {

    const {t} = useTranslation();

    return(<>
        <NameList
            title={t('cluster.adminlist')}
            getApi={getAdminlistApi}
            saveApi={saveAdminlistApi}
            tips={t('cluster.adminlist.tips')}
        />
    </>)
}

export default Adminlist;
