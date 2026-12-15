import { Button, Space } from "antd";
import { message } from '../../lib/feedback';
import {sendLevelCommand} from "../../api/validated/game";
import {useState} from "react";
import {useTranslation} from "react-i18next";

interface ItemListProps {
    levelName: string,
    items: Record<string, string>
    kuId?: string,
    amount?: number
}

export default function ItemList(itemListProps: ItemListProps) {
    const {t} = useTranslation();
    const [loadingItems, setLoadingItems] = useState<Set<string>>(new Set());

    function give(levelName: string, prefab: string, amount: number, kuId: string) {
        setLoadingItems(prev => new Set(prev).add(prefab));

        const command = `ThePlayer = UserToPlayer("${kuId}")   c_give("${prefab}", ${amount}) ThePlayer = nil`
        void sendLevelCommand(levelName, command)
            .then(() => {
                message.success(t('tooManyItems.sendItemSuccess', {item: itemListProps.items[prefab], amount}));
            })
            .catch(() => {
                message.error(t('tooManyItems.sendFailed'));
            })
            .finally(() => {
                setLoadingItems(prev => {
                    const newSet = new Set(prev);
                    newSet.delete(prefab);
                    return newSet;
                });
            });
    }

    const isDisabled = !itemListProps.kuId || !itemListProps.levelName;

    return (
        <Space wrap size={16}>
            {Object.keys(itemListProps.items).map(itemKey => {
                const isLoading = loadingItems.has(itemKey);
                return (
                    <Button
                        key={itemKey}
                        onClick={() => {
                            give(itemListProps.levelName, itemKey, itemListProps.amount || 1, itemListProps.kuId || "")
                        }}
                        loading={isLoading}
                        disabled={isDisabled}
                    >
                        {itemListProps.items[itemKey] !== '未翻译' ? itemListProps.items[itemKey] : itemKey}
                    </Button>
                );
            })}
        </Space>
    );
}