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
        if (!this.state.hasError) return this.props.children;

        return (
            <Result
                status="error"
                title="页面渲染出现异常"
                subTitle={
                    <Typography.Text type="secondary">
                        {this.state.message || '请刷新页面或返回首页重试。'}
                    </Typography.Text>
                }
                extra={[
                    <Button
                        key="reload"
                        type="primary"
                        onClick={() => window.location.reload()}
                    >
                        刷新页面
                    </Button>,
                    <Button
                        key="home"
                        onClick={() => {
                            window.location.hash = '#/dashboard';
                        }}
                    >
                        返回首页
                    </Button>,
                ]}
            />
        );
    }
}
