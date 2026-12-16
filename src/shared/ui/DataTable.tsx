import type { ReactNode } from 'react';
import { Grid, Table, type TablePaginationConfig, type TableProps } from 'antd';
import StateView from './StateView';
import styles from './DataTable.module.css';

export interface DataTableProps<T extends object> extends Omit<TableProps<T>, 'pagination'> {
    pagination?: false | TablePaginationConfig;
    emptyTitle?: ReactNode;
    emptyDescription?: ReactNode;
    emptyAction?: ReactNode;
    renderMobileCard?: (record: T) => ReactNode;
}

export default function DataTable<T extends object>({
    pagination,
    emptyTitle,
    emptyDescription,
    emptyAction,
    renderMobileCard,
    dataSource,
    locale,
    scroll,
    className,
    ...rest
}: DataTableProps<T>) {
    const screens = Grid.useBreakpoint();
    const isMobile = screens.md === false;

    const paginationConfig: false | TablePaginationConfig =
        pagination === false
            ? false
            : {
                pageSize: 20,
                showSizeChanger: true,
                hideOnSinglePage: false,
                ...(pagination ?? {}),
            };

    const emptyNode = (
        <StateView
            status="empty"
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
        />
    );

    if (isMobile && renderMobileCard) {
        const records = dataSource ?? [];
        if (records.length === 0) {
            return (
                <div className={`${styles.mobileCards} ${className ?? ''}`}>
                    <StateView
                        status="empty"
                        title={emptyTitle}
                        description={emptyDescription}
                        action={emptyAction}
                    />
                </div>
            );
        }
        return (
            <div className={`${styles.mobileCards} ${className ?? ''}`}>
                {records.map((record, index) => {
                    const cardKey = 'key' in record &&
                        (typeof record.key === 'string' || typeof record.key === 'number')
                        ? String(record.key)
                        : String(index);
                    return (
                        <div key={cardKey} className={styles.mobileCard}>
                            {renderMobileCard(record)}
                        </div>
                    );
                })}
            </div>
        );
    }

    return (
        <div className={className}>
            <Table<T>
                {...rest}
                dataSource={dataSource}
                pagination={paginationConfig}
                locale={{ emptyText: emptyNode, ...(locale ?? {}) }}
                scroll={{ x: 'max-content', ...(scroll ?? {}) }}
            />
        </div>
    );
}
