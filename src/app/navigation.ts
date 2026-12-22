export const pages = {
  help: { title: 'Help and Documentation', href: '?page=help', icon: 'help' },
  overview: { title: 'Overview', href: './', icon: 'overview' },
  new: { title: 'New Reconciliation', href: '?page=new', icon: 'new' },
  history: { title: 'Reconciliations', href: '?page=history', icon: 'files' },
  queue: { title: 'Review Queue', href: '?page=queue', icon: 'review' },
  clients: { title: 'Clients', href: '?page=clients', icon: 'clients' },
  templates: { title: 'Templates', href: '?page=templates', icon: 'files' },
  reports: { title: 'Reports', href: '?page=reports', icon: 'reports' },
  backup: { title: 'Vault and Backup', href: '?page=backup', icon: 'shield' },
  settings: { title: 'Settings', href: '?page=settings', icon: 'settings' },
  license: { title: 'Licensing & Activation', href: '?page=license', icon: 'shield' },
} as const

export type Page = keyof typeof pages
export const groups = [
  ['Workspace', ['overview', 'new', 'history', 'queue']],
  ['Management', ['clients', 'templates', 'reports']],
  ['System', ['backup', 'settings', 'license', 'help']],
] as const
export function currentPage(): Page {
  const page = new URLSearchParams(location.search).get('page')
  return page && Object.hasOwn(pages, page) ? page as Page : 'overview'
}
