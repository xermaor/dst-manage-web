import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function Page404() {
    const navigate = useNavigate();
    const { t } = useTranslation();
    return (
        <Result
            status="404"
            title="404"
            subTitle={t('page404.desc', { defaultValue: '你访问的页面不存在或已被移动。' })}
            extra={(
                <Button type="primary" onClick={() => navigate('/dashboard')}>
                    {t('page404.back', { defaultValue: '返回首页' })}
                </Button>
            )}
        />
    );
}
