import { Divider, Form, Tooltip } from "antd";
import type {RefObject} from "react";
import _ from "lodash";
import {useTranslation} from "react-i18next";

import Select2 from "../../component/Select2.tsx";
import styles from "./index.module.css";
import type {ModConfigOption, ModConfigValue, ModConfigValues, ModInfo} from "../../types";

interface OptionSelectProps {
    mod: ModInfo;
    defaultConfigOptions: ModConfigValues;
    defaultConfigOptionsRef: RefObject<Map<string, ModConfigValues>>;
    modConfigOptionsRef: RefObject<Record<string, ModConfigValues>>;
}

const OptionSelect = ({mod, defaultConfigOptions, defaultConfigOptionsRef, modConfigOptionsRef}: OptionSelectProps) => {

    const {t} = useTranslation()

    const handleFormChange = (changedValues: Record<string, ModConfigValue>) => {
        const root = modConfigOptionsRef.current
        // eslint-disable-next-line no-restricted-syntax
        for (const fieldName in changedValues) {
            // eslint-disable-next-line no-prototype-builtins
            if (changedValues.hasOwnProperty(fieldName)) {
                const fieldValue = changedValues[fieldName];
                _.set(root, `${mod.modid}.${fieldName}`, fieldValue);
                const newDefaultValue = _.cloneDeep(defaultConfigOptionsRef.current)
                const currentDefault = newDefaultValue.get(mod.modid)
                if (currentDefault === undefined || currentDefault === null) {
                    const obj = {
                        fieldName: fieldValue
                    }
                    newDefaultValue.set(mod.modid, obj)
                } else {
                    currentDefault[`${fieldName}`] = fieldValue
                }
                defaultConfigOptionsRef.current = newDefaultValue
            }
        }
        modConfigOptionsRef.current = root
    };

    const configurationOptions = mod?.mod_config?.configuration_options?.filter(
        (item: ModConfigOption) => item.options !== undefined,
    ) ?? [];

    const renderOption = (item: ModConfigOption, index: number) => {
        const key = `${item.name ?? item.label ?? 'option'}-${index}`;
        if (item?.options?.length === 1 && item?.options[0]?.data === item?.default && !item?.options[0]?.description) {
            // In DST a single-option item with the default value is a divider row.
            return (
                <div key={key} className={styles.optionRow}>
                    <Divider>
                        <span className={styles.dividerTitle}>{item.label || item.name}</span>
                    </Divider>
                </div>
            );
        }
        if (item.name === 'Title' || item.name === '' || item.name === null || item.name === undefined) {
            if (item.label === '') return null;
            return (
                <div key={key} className={styles.optionRow}>
                    <Divider>
                        <span className={styles.dividerTitle}>{item.label} {t('mod.config.title')}</span>
                    </Divider>
                </div>
            );
        }

        let defaultValue: ModConfigValue;
        if (defaultConfigOptions !== undefined && defaultConfigOptions !== null) {
            defaultValue = defaultConfigOptions[`${item.name}`]
        } else {
            defaultValue = undefined
        }
        return (
            <Tooltip key={key} title={item?.hover}>
                <div className={styles.optionRow}>
                    <Select2 item={item} defaultValue={defaultValue}/>
                </div>
            </Tooltip>
        );
    };

    const useScroll = configurationOptions.length > 30;

    return (
        <Form
            onValuesChange={handleFormChange}
            name="basic"
            labelCol={{
                span: 8,
            }}
            wrapperCol={{
                span: 14,
            }}
        >
            <div className={useScroll ? styles.scrollList : undefined}>
                {configurationOptions.map((item, index) => renderOption(item, index))}
            </div>
        </Form>
    );
};

export default OptionSelect
