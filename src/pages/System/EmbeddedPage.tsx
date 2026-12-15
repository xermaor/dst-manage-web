import styles from './EmbeddedPage.module.css';

interface EmbeddedPageProps {
    url: string;
    width: string | number;
    height: string | number;
    title: string;
}

function EmbeddedPage(props: EmbeddedPageProps) {
    return (
        <iframe
            className={styles.frame}
            src={props.url}
            width={props.width}
            height={props.height}
            title={props.title}
        />
    );
}

export default EmbeddedPage;