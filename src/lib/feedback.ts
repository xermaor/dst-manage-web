import type { MessageInstance } from 'antd/es/message/interface';

let instance: MessageInstance | null = null;

export function registerMessage(message: MessageInstance) {
    instance = message;
}

function current(): MessageInstance {
    if (!instance) {
        throw new Error('Antd message instance has not been registered');
    }
    return instance;
}

export const message: MessageInstance = {
    info: (content, duration, onClose) => current().info(content, duration, onClose),
    success: (content, duration, onClose) => current().success(content, duration, onClose),
    error: (content, duration, onClose) => current().error(content, duration, onClose),
    warning: (content, duration, onClose) => current().warning(content, duration, onClose),
    loading: (content, duration, onClose) => current().loading(content, duration, onClose),
    open: (args) => current().open(args),
    destroy: (key) => current().destroy(key),
};
