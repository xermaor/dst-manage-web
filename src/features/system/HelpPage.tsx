import { tr } from "../../shared/i18n/tr.ts";
import { Alert, Button, Card, Space, Typography } from 'antd';
import { Link } from 'react-router-dom';
import PageHeader from '../../shared/ui/PageHeader';
import styles from './system.module.css';
interface QuickLink {
    to: string;
    label: string;
    description: string;
}
interface DocLink {
    href: string;
    label: string;
    description: string;
}
const QUICK_LINKS: QuickLink[] = [
    { to: '/system/diagnostics', label: tr("\u7CFB\u7EDF\u8BCA\u65AD"), description: tr("\u67E5\u770B\u7248\u672C\u3001\u8FD0\u884C\u65F6\u3001\u6570\u636E\u5E93\u8FDE\u63A5\u6C60\u4E0E\u4EFB\u52A1\u7EDF\u8BA1") },
    { to: '/system/jobs', label: tr("\u4EFB\u52A1\u5386\u53F2"), description: tr("\u67E5\u770B\u540E\u53F0\u4EFB\u52A1\u8FDB\u5EA6\u5E76\u53D6\u6D88\u53EF\u53D6\u6D88\u7684\u4EFB\u52A1") },
    { to: '/system/automation', label: tr("\u81EA\u52A8\u5316\u89C4\u5219"), description: tr("\u914D\u7F6E\u81EA\u52A8\u66F4\u65B0\u3001\u6389\u7EBF\u91CD\u542F\u3001\u6A21\u7EC4\u66F4\u65B0\u4E0E\u5B9A\u65F6\u4EFB\u52A1") },
    { to: '/system/container', label: tr("\u5BB9\u5668\u8FD0\u884C\u65F6"), description: tr("\u7BA1\u7406 Docker \u5BB9\u5668\u542F\u505C\u5E76\u67E5\u770B\u5BB9\u5668\u65E5\u5FD7") },
    { to: '/system/fl-patch', label: tr("FL \u6027\u80FD\u8865\u4E01"), description: tr("\u5B89\u88C5\u4E0E\u914D\u7F6E Faster_DST \u6027\u80FD\u8865\u4E01") },
    { to: '/system/fleet', label: tr("Fleet \u8282\u70B9"), description: tr("\u7BA1\u7406\u8FDC\u7A0B Agent \u8282\u70B9\u3001\u8FDC\u7A0B\u64CD\u4F5C\u4E0E\u5907\u4EFD") },
    { to: '/system/kv', label: tr("KV \u914D\u7F6E"), description: tr("\u67E5\u770B\u4E0E\u7EF4\u62A4\u9762\u677F\u6269\u5C55\u4F7F\u7528\u7684\u952E\u503C\u914D\u7F6E") },
    { to: '/system/links', label: tr("\u5916\u94FE\u7BA1\u7406"), description: tr("\u7EF4\u62A4\u5D4C\u5165\u9875\u9762\u4E0E\u5BFC\u822A\u5916\u94FE") },
    { to: '/system/profile', label: tr("\u8D26\u6237\u8D44\u6599"), description: tr("\u4FEE\u6539\u767B\u5F55\u7528\u6237\u540D\u3001\u663E\u793A\u540D\u79F0\u4E0E\u5BC6\u7801") },
    { to: '/system/about', label: tr("\u5173\u4E8E\u9762\u677F"), description: tr("\u67E5\u770B\u9762\u677F\u7248\u672C\u4E0E\u9879\u76EE\u94FE\u63A5") },
    { to: '/tools/preinstall', label: tr("\u4E16\u754C\u6A21\u677F"), description: tr("\u67E5\u770B\u53EF\u7528\u7684\u9884\u5B89\u88C5\u4E16\u754C\u6A21\u677F\u4E0E\u4F7F\u7528\u8BF4\u660E") },
    { to: '/worlds', label: tr("\u4E16\u754C\u7BA1\u7406"), description: tr("\u7BA1\u7406\u4E16\u754C\u914D\u7F6E\u3001\u542F\u505C\u4E0E\u5907\u4EFD") },
];
const DOC_LINKS: DocLink[] = [
    { href: '/misc/dst-get-start.md', label: tr("\u90E8\u7F72\u6559\u7A0B"), description: tr("\u4ECE\u96F6\u90E8\u7F72 DST \u4E13\u7528\u670D\u52A1\u5668\u4E0E\u9762\u677F") },
    { href: '/misc/FQA.md', label: tr("\u5E38\u89C1\u95EE\u9898 (FAQ)"), description: tr("\u5E38\u89C1\u6545\u969C\u4E0E\u4F7F\u7528\u95EE\u9898\u89E3\u7B54") },
    { href: '/misc/DontStarveMultiWorldTotorial.md', label: tr("\u591A\u4E16\u754C\u6559\u7A0B"), description: tr("\u4E3B\u4E16\u754C\u4E0E\u6D1E\u7A74\u7B49\u591A\u5206\u7247\u914D\u7F6E\u8BF4\u660E") },
    { href: '/misc/DontStarveServerMultipleMachinesSeriesTutorial.md', label: tr("\u591A\u673A\u90E8\u7F72\u6559\u7A0B"), description: tr("\u8DE8\u673A\u5668\u8FD0\u884C\u591A\u4E2A\u670D\u52A1\u5668\u4E0E Fleet \u8282\u70B9") },
    { href: '/misc/Docker-compose.md', label: tr("Docker Compose \u53C2\u8003"), description: tr("\u4F7F\u7528 Docker Compose \u8FD0\u884C\u9762\u677F\u4E0E\u6E38\u620F\u670D\u52A1\u5668") },
];
const EXTERNAL_LINKS: DocLink[] = [
    { href: 'https://github.com/hujinbo23/dst-admin-go', label: tr("GitHub \u4ED3\u5E93"), description: tr("\u9762\u677F\u6E90\u4EE3\u7801\u3001\u66F4\u65B0\u65E5\u5FD7\u4E0E\u95EE\u9898\u53CD\u9988") },
    { href: '/api/v2/openapi.json', label: tr("OpenAPI \u89C4\u8303"), description: tr("v2 \u63A5\u53E3\u6587\u6863\uFF08\u9700\u767B\u5F55\u540E\u8BBF\u95EE\uFF09") },
];
export default function HelpPage() {
    return (<div className={styles.page}>
            <PageHeader title={tr("\u5E2E\u52A9\u4E0E\u6587\u6863")} description={tr("\u5FEB\u901F\u5165\u53E3\u3001\u5185\u7F6E\u6587\u6863\u4E0E\u5E38\u7528\u5DE5\u5177\u5BFC\u822A\u3002")}/>

            <Alert type="info" showIcon title={tr("\u4F7F\u7528\u63D0\u793A")} description={tr("\u6267\u884C\u505C\u6B62\u3001\u91CD\u542F\u3001\u6062\u590D\u5907\u4EFD\u6216\u5E94\u7528\u4E16\u754C\u6A21\u677F\u7B49\u9AD8\u98CE\u9669\u64CD\u4F5C\u524D\uFF0C\u8BF7\u5148\u786E\u8BA4\u4E16\u754C\u5DF2\u505C\u6B62\u5E76\u5B8C\u6210\u5907\u4EFD\u3002\u9047\u5230\u5F02\u5E38\u65F6\u53EF\u5728\u201C\u7CFB\u7EDF\u8BCA\u65AD\u201D\u548C\u201C\u4EFB\u52A1\u5386\u53F2\u201D\u4E2D\u67E5\u770B\u8BE6\u7EC6\u4FE1\u606F\u3002")}/>

            <Card title={tr("\u5E38\u7528\u529F\u80FD\u5165\u53E3")} size="small">
                <div className={styles.cardsGrid}>
                    {QUICK_LINKS.map((item) => (<Card key={item.to} size="small" className={styles.statCard}>
                            <div className={styles.cardTitle}>
                                <Typography.Text strong>{item.label}</Typography.Text>
                                <Link to={item.to}>
                                    <Button size="small" type="link">{tr("\u6253\u5F00")}</Button>
                                </Link>
                            </div>
                            <Typography.Paragraph type="secondary" className={styles.muted} style={{ marginBottom: 0, marginTop: 6 }}>
                                {item.description}
                            </Typography.Paragraph>
                        </Card>))}
                </div>
            </Card>

            <Card title={tr("\u5185\u7F6E\u6587\u6863")} size="small">
                <Space orientation="vertical" size={10} className={styles.fullWidth}>
                    {DOC_LINKS.map((doc) => (<div key={doc.href} className={styles.listItem}>
                            <div className={styles.listMeta}>
                                <Typography.Text strong>{doc.label}</Typography.Text>
                                <Typography.Text type="secondary">{doc.description}</Typography.Text>
                            </div>
                            <Button href={doc.href} target="_blank" rel="noreferrer" size="small">{tr("\u67E5\u770B\u6587\u6863")}</Button>
                        </div>))}
                </Space>
            </Card>

            <Card title={tr("\u5916\u90E8\u8D44\u6E90")} size="small">
                <Space orientation="vertical" size={10} className={styles.fullWidth}>
                    {EXTERNAL_LINKS.map((item) => (<div key={item.href} className={styles.listItem}>
                            <div className={styles.listMeta}>
                                <Typography.Text strong>{item.label}</Typography.Text>
                                <Typography.Text type="secondary">{item.description}</Typography.Text>
                            </div>
                            <Button href={item.href} target="_blank" rel="noreferrer" size="small">{tr("\u8BBF\u95EE")}</Button>
                        </div>))}
                </Space>
            </Card>
        </div>);
}
