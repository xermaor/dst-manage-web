/* eslint-disable react/prop-types */
import {useEffect, useState} from 'react';
import {Form, Select} from 'antd';
import type {ModConfigOption, ModConfigOptionItem, ModConfigValue} from '../types';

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

interface Select2Props {
    item: ModConfigOption;
    defaultValue: ModConfigValue;
}

function Select2({item, defaultValue}: Select2Props) {
    // console.log("label: ", item.label, "name: ", item.name, "defaultValue: ", defaultValue, "typeof", typeof defaultValue, item)
    const [isDefault, setIsDefault] = useState(checkDefault(defaultValue, item.default))
    useEffect(() => {
        
    }, [])
    return <>
        {typeof item.default === 'object' && (
            <>
                <Form.Item
                    key={`${item.label ?? ''}${item.name ?? ''}`}
                    label={item.label}
                    name={item.name ?? undefined}>
                    {/*
                    // TODO 是否允许用户自己可以直接修改
                    <TextArea
                        style={{
                            width: 360,
                        }} defaultValue={JSON.stringify(defaultValue)} rows={4} showCount/>
                    */}
                    <span style={{width: 360}}>
                        {JSON.stringify(defaultValue)}
                    </span>
                </Form.Item>
                <span>{item.hover}</span>
            </>
        )}
        {typeof item.default !== 'object' && (
            <Form.Item
                key={`${item.label ?? ''}${item.name ?? ''}`}
                label={item.label}
                name={item.name ?? undefined}>
                <Select<ModConfigValue, SelectOption>
                    className={isDefault ? '' : 'selected'}
                    defaultValue={defaultValue === undefined ? item.default : defaultValue}
                    onChange={(value: ModConfigValue) => {
                        setIsDefault(value === item.default)
                    }}
                    options={Array.isArray(item?.options) ? item.options.map((option: ModConfigOptionItem) => ({
                        value: option.data,
                        label: option.description,
                    })) : undefined}
                />
            </Form.Item>
        )}
    </>
}

export default Select2