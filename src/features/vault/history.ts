import type { Revision } from './storage.ts'

export const emptyFilters = { query: '', client: '', status: '', from: '', to: '' }

export function histories(list: Revision[], filters = emptyFilters, queue = false) {
  const groups = new Map<string, Revision[]>()
  for (const revision of list) {
    const group = groups.get(revision.id) ?? []
    group.push(revision)
    groups.set(revision.id, group)
  }
  const latest = (rows: Revision[]) => rows[rows.length - 1]
  return [...groups.values()].filter(rows => {
    const a = latest(rows)
    if (queue && !a.outstanding) return false
    if (filters.client && filters.client !== a.client) return false
    if (filters.status && filters.status !== a.status) return false
    if (!a.name.toLowerCase().includes(filters.query.trim().toLowerCase())) return false
    const date = new Date(a.saved).toISOString().slice(0, 10)
    return (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to)
  }).sort((a,b) => latest(b).saved - latest(a).saved)
}
