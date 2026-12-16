import { tr } from "../shared/i18n/tr.ts";
import { useTranslation } from "react-i18next";
import type { ChangeEvent } from "react";
import styles from "./SwitchLanguage.module.css";
const langs = {
    en: { nativeName: 'English' },
    zh: { nativeName: tr("\u4E2D\u6587") }
};
export default () => {
    const { i18n } = useTranslation();
    return (<div>
            <select onChange={(evt: ChangeEvent<HTMLSelectElement>) => {
            i18n.changeLanguage(evt.target.value);
            console.log(evt.target.value);
        }}>
                {(Object.keys(langs) as Array<keyof typeof langs>).map((lng) => (<option key={lng} value={lng} label={langs[lng].nativeName} className={i18n.resolvedLanguage === lng ? styles.activeOption : undefined}/>))}
            </select>
        </div>);
};
