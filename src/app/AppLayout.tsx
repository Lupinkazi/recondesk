import Licensing from '../licensing/Licensing'
import HelpPage from './HelpPage'
import { ArchiveCenter } from '../features/vault/ArchiveCenter'
import { defaults } from '../features/vault/storage'
import { VaultBar } from '../features/vault/Vault'
import { Templates } from '../features/vault/Templates'
import { useVault, Preferences } from '../features/vault/useVault'
import { useMatching } from '../features/reconciliation/matching/useMatching'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { useColumnMapping } from '../features/reconciliation/mapping/useColumnMapping'
import { useFileImport } from '../features/reconciliation/import/useFileImport'
import { Icon } from '../components/Icon'
import { Button, Card, CardContent, Select } from '../components/ui'
import DashboardPage from '../features/dashboard/DashboardPage'
import NewReconciliationPage from '../features/reconciliation/NewReconciliationPage'
import { currentPage, groups, pages, type Page } from './navigation'
import '../styles/workspace.css'

interface SidebarProps {
  page: Page
  close?: () => void
}

function AppSidebar({ page, close }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="/recondesk.svg" alt="" width="36" height="36" />
        ReconDesk
        {close && (
          <Button variant="ghost" aria-label="Close navigation" onClick={close}>
            <Icon name="close" />
          </Button>
        )}
      </div>
      <nav aria-label="Main">
        {groups.map(([group, keys]) => (
          <div key={group}>
            <h2>{group}</h2>
            {keys.map(key => (
              <a key={key} href={pages[key].href} aria-current={page === key ? 'page' : undefined} onClick={close}>
                <Icon name={pages[key].icon} />{pages[key].title}
              </a>
            ))}
          </div>
        ))}
      </nav>
      <footer>
        <Icon name="shield" />
        Local-first by design
      </footer>
    </aside>
  )
}

export default function AppLayout({ page: initialPage }: { page: Page }) {
  const [page, setPage] = useState(initialPage)
  const [theme, setTheme] = useState('system')
  const [density, setDensity] = useState('comfortable')
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const sync = () => setSystemDark(media.matches)
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine)
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])
  const [openedRevision, resetWorkspace] = useState(0)
  const bank = useFileImport('bank-statement')
  const ledger = useFileImport('accounting-ledger')

  const bankMapping = useColumnMapping(bank.dataset?.id)
  const ledgerMapping = useColumnMapping(ledger.dataset?.id)
  const matching = useMatching(bank, ledger, bankMapping, ledgerMapping)

  const v = useVault(!!(bank.dataset || ledger.dataset || bank.busy || ledger.busy), (destination) => {
    if (page !== destination) {
      history.pushState(null, '', pages[destination].href)
      setPage(destination)
    }
  })

  useEffect(() => {
    if (!v.active) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [v.active])

  // Keep the two in-memory slots alive across workspace history entries.
  useEffect(() => {
    const sync = () => setPage(currentPage())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.button ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    const link = event.target instanceof Element && event.target.closest('a')
    if (!link || link.target || link.hasAttribute('download')) return
    const next = (Object.keys(pages) as Page[]).find((key) => pages[key].href === link.getAttribute('href'))
    if (!next) return
    event.preventDefault()
    if (next !== page) {
      history.pushState(null, '', pages[next].href)
      setPage(next)
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus()
    }
  }

  const drawer = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const desktop = matchMedia('(min-width: 961px)')
    const close = () => drawer.current?.close()
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])

  return (
    <div className="workspace" onClick={navigate} data-density={density}
      data-theme={theme === 'system' ? (systemDark ? 'dark' : 'light') : theme}>
      <title>{pages[page].title + ' — ReconDesk'}</title>
      <AppSidebar page={page} />
      <dialog className="drawer" ref={drawer} aria-label="Navigation">
        <AppSidebar page={page} close={() => drawer.current?.close()} />
      </dialog>
      <div className="desk">
        <header className="topbar">
          <Button
            variant="ghost"
            aria-label="Open navigation"
            aria-haspopup="dialog"
            onClick={(event) => {
              // WebKit does not focus tapped buttons. Give the dialog a return target.
              event.currentTarget.focus()
              drawer.current?.showModal()
            }}
          >
            <Icon name="menu" />
          </Button>
          <span className="card-heading">{pages[page].title}</span>
          <span className="local-status">Local-first</span>
        </header>
        <main tabIndex={-1}>
          {!online && <p role="alert">Offline. Matching requires cached database files. Reconnect if a tool cannot load.</p>}
          {page==='license'?<Licensing/>:page==='help'?<HelpPage/>:<>
          {page !== 'overview' && page !== 'new' && <h1 className="page-title">{pages[page].title}</h1>}
          {page === 'settings' && <Card><CardContent>
            <h2 className="section-heading">Appearance</h2>
            <p>Applies until reload. No vault or browser storage needed.</p>
            <div className="appearance-options">
              <Select label="Color scheme" value={theme} onChange={event => setTheme(event.target.value)}
                options={[{value:'system', label:'Use device setting'}, {value:'light', label:'Light'}, {value:'dark', label:'Dark'}]} />
              <Select label="Table density" value={density} onChange={event => setDensity(event.target.value)}
                options={[{value:'comfortable', label:'Comfortable'}, {value:'compact', label:'Compact'}]} />
            </div>
          </CardContent></Card>}
          <VaultBar key={v.data ? page : 'locked'} v={v} initial={page==='clients' ? 'Clients' : page==='templates' ? 'Templates' : page==='settings' ? 'Vault Settings' : ''} />
          {!v.data && page !== 'new' && page !== 'overview' && <p>Create or unlock a vault to view saved work. No saved data is shown while locked.</p>}
          {page==='reports' && v.data && <p>Expand Revision history to inspect saved report metadata without replacing your work. Open a revision to generate a new report. Downloads are not tracked.</p>}
          {page==='queue' && v.data && <p>Latest saved revisions with outstanding items. Counts include duplicate groups, not just transactions.</p>}
          <ArchiveCenter
            key={v.data ? 'archive-' + page : 'restore'} page={page}
            v={v}
            capture={
              matching.session && bank.dataset && ledger.dataset
                ? {
                    s: matching.session,
                    sources: { bank: bank.dataset, ledger: ledger.dataset },
                    mappings: { bank: bankMapping.state, ledger: ledgerMapping.state },
                  }
                : undefined
            }
            load={({ s, sources, mappings }) => {
              bank.restore(sources.bank)
              ledger.restore(sources.ledger)
              bankMapping.setState(mappings.bank)
              ledgerMapping.setState(mappings.ledger)
              bankMapping.normalization.restore(s.result.input.bank.data)
              ledgerMapping.normalization.restore(s.result.input.ledger.data)
              matching.restore(s)
              resetWorkspace((n) => n + 1)
              if (page !== 'new') {
                history.pushState(null, '', pages.new.href)
                setPage('new')
              }
            }}
          />
          {page === 'new' && v.data && v.client && !matching.session && (
            <>
              {bank.dataset && <Templates file={bank.dataset} slot={bankMapping} v={v} />}
              {ledger.dataset && <Templates file={ledger.dataset} slot={ledgerMapping} v={v} />}
            </>
          )}
          <Preferences.Provider value={v.data ?? defaults}>
            {page === 'new' ? (
              <NewReconciliationPage
                key={openedRevision}
                matching={matching}
                bank={bank}
                ledger={ledger}
                bankMapping={bankMapping}
                ledgerMapping={ledgerMapping}
              />
            ) : (
              page === 'overview' ? <DashboardPage v={v} session={matching.session} /> : null
            )}
          </Preferences.Provider></>}
        </main>
      </div>
    </div>
  )
}
