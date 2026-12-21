import Licensing from '../licensing/Licensing'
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
import { Button } from '../components/ui'
import DashboardPage from '../features/dashboard/DashboardPage'
import NewReconciliationPage from '../features/reconciliation/NewReconciliationPage'
import { currentPage, pages, type Page } from './navigation'
import '../styles/workspace.css'

const upcoming = [
  [
    'Manage',
    [
      ['files', 'Reconciliations'],
      ['reports', 'Reports'],
    ],
  ],
] as const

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
        <h2>Workspace</h2>
        {(['overview', 'new', 'license'] as const).map((key) => (
          <a
            key={key}
            href={pages[key].href}
            aria-current={page === key ? 'page' : undefined}
            onClick={close}
          >
            <Icon name={key === 'license' ? 'shield' : key} />
            {pages[key].title}
          </a>
        ))}
        {upcoming.map(([group, items]) => (
          <div key={group}>
            <h2>{group}</h2>
            {items.map(([icon, title]) => (
              <span key={icon} aria-disabled="true">
                <Icon name={icon} />
                {title}
                <small>Coming Soon</small>
              </span>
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
    const next = (['overview', 'new', 'license'] as const).find((key) => pages[key].href === link.getAttribute('href'))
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
    <div className="workspace" onClick={navigate}>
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
          {page==='license'?<Licensing/>:<>
          <VaultBar key={v.data ? 'open' : 'locked'} v={v} />
          <ArchiveCenter
            key={v.data ? 'library' : 'restore'}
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
              <DashboardPage />
            )}
          </Preferences.Provider></>}
        </main>
      </div>
    </div>
  )
}
