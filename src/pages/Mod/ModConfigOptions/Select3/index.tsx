/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Form, Select } from 'antd';

function checkDefault(defaultValue1: any, defaultValue2: any) {
    if (defaultValue1 === undefined || defaultValue2 === null) {
        return true
    }
    return defaultValue1 === defaultValue2
}

function Select3({ item,defaultValue }: any) {
    // console.log("label: ", item.label, "name: ", item.name,"defaultValue: ", defaultValue)
    const [isDefault, setIsDefault] = useState(checkDefault(defaultValue, item.default))
    useEffect(() => {

    }, [])
    return <Form.Item
        key={item.label + item.name}
        label={item.label}
        name={item.name}>
        <Select
            className={isDefault ? '' : 'selected'}
            defaultValue={defaultValue === undefined?item.default: defaultValue}
            style={{
                width: 120,
            }}
            onChange={(value: any) => {
                setIsDefault(value === item.default)
            }}
            options={item?.options.map((option: any) => ({
                value: option.data,
                label: option.description,
            }))}
        />
    </Form.Item>
}

export default Select3