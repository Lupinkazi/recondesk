import AppLayout from './AppLayout'
import { currentPage } from './navigation'
import Preview from './Preview'

function App() {
  const query = new URLSearchParams(location.search)
  if (query.get('preview') === 'design-system') return <Preview />
  if (!query.has('welcome')) return <AppLayout page={currentPage()} />

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-4 sm:px-8">
          <img
            src="/recondesk.svg"
            alt=""
            aria-hidden="true"
            className="h-9 w-9"
          />
          <span className="font-semibold tracking-tight text-slate-900">
            ReconDesk
          </span>
        </div>
      </header>

      <main className="welcome-main mx-auto flex max-w-6xl items-center px-6 py-16 sm:px-8">
        <section className="welcome-content" aria-labelledby="welcome-heading">
          <p className="welcome-label">Local-first financial workspace</p>
          <h1 id="welcome-heading">Welcome to ReconDesk</h1>
          <p className="welcome-description">
            Professional financial reconciliation, processed locally.
          </p>
        </section>
      </main>
    </div>
  )
}

export default App


