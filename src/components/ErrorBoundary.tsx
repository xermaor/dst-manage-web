import { tr } from "../shared/i18n/tr.ts";
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Result, Typography } from 'antd';
interface Props {
    children: ReactNode;
}
interface State {
    hasError: boolean;
    message: string;
}
export default class ErrorBoundary extends Component<Props, State> {
    state: State = { hasError: false, message: '' };
    static getDerivedStateFromError(error: unknown): State {
        return {
            hasError: true,
            message: error instanceof Error ? error.message : String(error),
        };
    }
    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('Unhandled render error:', error, info.componentStack);
    }
    render() {
        if (!this.state.hasError)
            return this.props.children;
        return (<Result status="error" title={tr("\u9875\u9762\u6E32\u67D3\u51FA\u73B0\u5F02\u5E38")} subTitle={<Typography.Text type="secondary">
                        {this.state.message || tr("\u8BF7\u5237\u65B0\u9875\u9762\u6216\u8FD4\u56DE\u9996\u9875\u91CD\u8BD5\u3002")}
                    </Typography.Text>} extra={[
                <Button key="reload" type="primary" onClick={() => window.location.reload()}>{tr("\u5237\u65B0\u9875\u9762")}</Button>,
                <Button key="home" onClick={() => {
                        window.location.hash = '#/dashboard';
                    }}>{tr("\u8FD4\u56DE\u9996\u9875")}</Button>,
            ]}/>);
    }
}
