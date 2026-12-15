import './App.css'
import VersionNotice from "./components/VersionNotice";

import Routes from "./routes.tsx";

import {ThemeProvider2} from "./hooks/useTheme";
import {HashRouter} from "react-router-dom";

import './locales/i18n'

function App() {


    return (
        <>
            <HashRouter>
                <ThemeProvider2>
                    <VersionNotice/>
                    <Routes/>
                </ThemeProvider2>
            </HashRouter>
        </>
    )
}

export default App
