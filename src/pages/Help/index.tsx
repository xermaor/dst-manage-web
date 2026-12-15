import { useEffect, useState } from "react";
import {Tabs} from "antd";
import {useTranslation} from "react-i18next";
import CollapseWithMarkdown from "./CollapseWithMarkdown.tsx";
import MarkdownRender from "./MarkdownRender.tsx";

export default ()=>{
    const {t, i18n} = useTranslation()
    const isEs = i18n.resolvedLanguage === 'es'

    const [markdownContent, setMarkdownContent] = useState("")
    useEffect(()=>{
        fetch(isEs ? 'misc/FQA.es.md' : 'misc/FQA.md')
            .then((response: Response) => response.text())
            .then((data: string) => {
                setMarkdownContent(data)
            })
            .catch((error: unknown) => {
                console.error('无法加载config配置文件', error);
            });
    },[isEs])

    const items = [
        {
            key: '0',
            label: t('help.tab.deployTutorial'),
            children: <MarkdownRender url={isEs ? 'misc/dst-get-start.es.md' : 'misc/dst-get-start.md'} />,
        },
        {
            key: '1',
            label: t('help.tab.faq'),
            children: <CollapseWithMarkdown markdownContent={markdownContent} />,
        },
        {
            key: '2',
            label: t('help.tab.multiWorldTutorial'),
            children: <MarkdownRender url={isEs ? 'misc/DontStarveMultiWorldTotorial.es.md' : 'misc/DontStarveMultiWorldTotorial.md'}/>,
        },
        {
            key: '3',
            label: t('help.tab.multiServerTutorial'),
            children: <MarkdownRender url={isEs ? 'misc/DontStarveServerMultipleMachinesSeriesTutorial.es.md' : 'misc/DontStarveServerMultipleMachinesSeriesTutorial.md'}/>,
        },
        {
            key: '4',
            label: t('help.tab.dockerComposeRef'),
            children: <MarkdownRender url={isEs ? 'misc/Docker-compose.es.md' : 'misc/Docker-compose.md'}/>,
        },
    ];

    return<>
        <Tabs defaultActiveKey="0" items={items}/>
    </>
}