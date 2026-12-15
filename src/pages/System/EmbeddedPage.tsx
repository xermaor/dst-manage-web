interface EmbeddedPageProps {
    url: string;
    width: string | number;
    height: string | number;
    title: string;
}

function EmbeddedPage(props: EmbeddedPageProps) {
    return (
        <iframe
            style={{
                border: "none",
                display: "block",
                // transform: "scale(0.8)",
            }}
            src={props.url}
            width={props.width}
            height={props.height}
            title={props.title}
        />
    );
}

export default EmbeddedPage;