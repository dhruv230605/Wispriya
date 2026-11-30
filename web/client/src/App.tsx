import { useEffect, useState } from 'react'
import { useWispriya } from './hooks/useWispriya'
import { TabBar, type Tab } from './components/TabBar'
import { Icon } from './components/Icons'
import { ListenScreen } from './screens/ListenScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { HTML_LANG, LangContext, translate, uiLang } from './lib/i18n'

export default function App() {
  const app = useWispriya()
  const [tab, setTab] = useState<Tab>('listen')
  const lang = uiLang(app.settings.language, app.profile)
  const t = (k: Parameters<typeof translate>[1]) => translate(lang, k)
  useEffect(() => { document.documentElement.lang = HTML_LANG[lang] }, [lang])
  const state = app.listening ? (app.connected ? 'live' : 'wait') : ''
  return (
    <LangContext.Provider value={lang}>
      <div className="ambient" aria-hidden="true"><span /><span /><span /></div>
      <div className="shell">
        <header className="topbar">
          <span className="brand"><span className="brand-orb" aria-hidden="true" />Wispriya</span>
          <span className={'status-pill ' + state} aria-hidden="true">
            <span className="status-dot" />{state === 'live' ? t('live') : state === 'wait' ? t('connecting') : t('idle')}
          </span>
        </header>
        {app.error && (
          <div className="toast" role="status" data-testid="error">
            <span className="icon-tile"><Icon name="info" size={18} /></span>
            <span className="flex-1 text-sm font-semibold">{app.error}</span>
            <button className="btn-ghost" aria-label={t('ok')} onClick={() => app.setError(null)}>{t('ok')}</button>
          </div>
        )}
        <main key={tab} className={'screen-' + tab}>
          {tab === 'listen' && <ListenScreen app={app} />}
          {tab === 'history' && <HistoryScreen app={app} onOpen={() => setTab('listen')} />}
          {tab === 'settings' && <SettingsScreen app={app} />}
        </main>
      </div>
      <TabBar tab={tab} onTab={setTab} />
    </LangContext.Provider>
  )
}
