import {Image, Listy, Tooltip} from 'antd';
import {useTranslation} from "react-i18next";
import type {DstHomeMod} from "../home/index.tsx";

const data: DstHomeMod[] = [
    [
        "workshop-1595631294",
        "Smart Minisign",
        "1.1.5",
        "1.1.5",
        true
    ]
]

interface HomeModInfoProps {
    mods?: DstHomeMod[];
}

const HomeModInfo = ({mods}: HomeModInfoProps) => {
    const {t} = useTranslation()

    return (
        <>
            <div className={'scrollbar'} style={{
                height: '50vh',
                overflowY: 'auto',
            }}>
                <Listy
                    virtual={false}
                    items={mods || data}
                    rowKey={(item) => item[0]}
                    itemRender={(item) => (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 0',
                            borderBottom: '1px solid var(--app-border)',
                        }}>
                            <div style={{
                                color: `#${item.colour}`,
                                fontSize: 16,
                            }}>{item[1]}</div>
                            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                                <a
                                    target={'_blank'}
                                    href={`https://steamcommunity.com/sharedfiles/filedetails/?id=${item[0].substr(9)}`}
                                    style={{
                                        background: 'url(./assets/dst/icon_button_normal.png)'
                                    }} rel="noreferrer">
                                    <Tooltip title={t('dstServerList.mod.clickToSubscribe')}>
                                        <Image preview={false} width={22}
                                               src={'./assets/dst/update.png'}/>
                                    </Tooltip>
                                </a>
                                {item[4] ? (
                                    <Tooltip title={t('dstServerList.mod.mustInstall')}>
                                        <Image preview={false} width={22}
                                               src={'./assets/dst/apply_skins.png'}/>
                                    </Tooltip>
                                ) : null}
                            </div>
                        </div>
                    )}
                />
            </div>
        </>)
}
export default HomeModInfo;
