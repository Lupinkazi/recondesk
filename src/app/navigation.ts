export const pages = {
  license: { title: 'Licensing & Activation', href: '?page=license' },
  overview: { title: 'Overview', href: './' },
  new: { title: 'New Reconciliation', href: '?page=new' },
}

export type Page = keyof typeof pages

export function currentPage(): Page {
  const page = new URLSearchParams(location.search).get('page')
  return page === 'new' || page === 'license' ? page : 'overview'
}
