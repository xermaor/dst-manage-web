/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Form, Select } from 'antd';
import type {ModConfigOption, ModConfigOptionItem, ModConfigValue} from '../../types';

interface SelectOption {
    value: ModConfigValue;
    label?: string;
}

function checkDefault(defaultValue1: ModConfigValue, defaultValue2: ModConfigValue) {
    if (defaultValue1 === undefined || defaultValue2 === null) {
        return true
    }
    return defaultValue1 === defaultValue2
}

interface Select3Props {
    item: ModConfigOption;
    defaultValue: ModConfigValue;
}

function Select3({ item,defaultValue }: Select3Props) {
    // console.log("label: ", item.label, "name: ", item.name,"defaultValue: ", defaultValue)
    const [isDefault, setIsDefault] = useState(checkDefault(defaultValue, item.default))
    useEffect(() => {

    }, [])
    return <Form.Item
        key={`${item.label ?? ''}${item.name ?? ''}`}
        label={item.label}
        name={item.name ?? undefined}>
        <Select<ModConfigValue, SelectOption>
            className={isDefault ? '' : 'selected'}
            defaultValue={defaultValue === undefined?item.default: defaultValue}
            style={{
                width: 120,
            }}
            onChange={(value: ModConfigValue) => {
                setIsDefault(value === item.default)
            }}
            options={item?.options?.map((option: ModConfigOptionItem) => ({
                value: option.data,
                label: option.description,
            }))}
        />
    </Form.Item>
}

export default Select3