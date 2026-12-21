import { useEffect, useRef, useState } from 'react'
import type { MappingSlot } from '../mapping/useColumnMapping'
import type { FileSlot } from '../import/useFileImport'
import { apply, start, type Command, type Review } from '../review/service'
import { configDefaults, type Config } from './engine'

function current(file: FileSlot, m: MappingSlot) {
  const n = m.normalization,
    r = n.result
  return file.status === 'ready' &&
    file.dataset &&
    m.state.confirmed &&
    !m.state.needsReview &&
    r?.confirmed &&
    r.mapping === m.state.mapping &&
    r.sourceDatasetId === file.dataset.id &&
    r.revision === n.revision
    ? r
    : null
}
type State = {
  bank: ReturnType<typeof current>
  ledger: ReturnType<typeof current>
  config: Config
  session?: Review
  decisionError?: string
  error?: string
  progress?: string
}
export function useMatching(bankFile: FileSlot, ledgerFile: FileSlot, bm: MappingSlot, lm: MappingSlot) {
  const bank = bankFile.role === 'bank-statement' ? current(bankFile, bm) : null,
    ledger = ledgerFile.role === 'accounting-ledger' ? current(ledgerFile, lm) : null
  const [state, set] = useState<State>({ bank, ledger, config: configDefaults })
  const active = useRef<AbortController | null>(null)
  const { config, session } = state
  if (state.bank !== bank || state.ledger !== ledger) set({ bank, ledger, config })
  useEffect(
    () => () => {
      active.current?.abort()
      active.current = null
    },
    [bank, ledger, config],
  )
  function cancel() {
    active.current?.abort()
    active.current = null
    set({ bank, ledger, config })
  }
  async function run() {
    if (session?.snapshot || !bank || !ledger || active.current) return
    const job = new AbortController()
    active.current = job
    let ready = false
    const progress = (progress: string) => {
      ready = progress !== 'Initializing local database'
      if (!job.signal.aborted) set({ bank, ledger, config, progress })
    }
    progress('Initializing local database')
    try {
      const { runMatching } = await import('./database')
      const result = await runMatching(bank, ledger, config, job.signal, progress)
      if (!job.signal.aborted) set({ bank, ledger, config, session: start(result) })
    } catch {
      if (!job.signal.aborted) {
        if (import.meta.env.DEV) console.warn('Matching failed during local processing or consistency checks')
        set({
          bank,
          ledger,
          config,
          error: !ready
            ? 'Could not initialize the local database. Check local assets and retry.'
            : 'Local matching failed. Retry, or reduce file size or date tolerance. Source files are unchanged.',
        })
      }
    } finally {
      if (active.current === job) active.current = null
    }
  }
  function review(command: Command, note = '', confirmed = false) {
    if (
      !session ||
      bank !== session.result.input.bank.data ||
      ledger !== session.result.input.ledger.data ||
      config !== session.result.input.config
    )
      return false
    try {
      const updated = apply(session, command, note, confirmed)
      set((prev) =>
        prev.session === session ? { ...prev, session: updated, decisionError: undefined } : prev,
      )
      return true
    } catch (error) {
      set((prev) =>
        prev.session === session
          ? { ...prev, decisionError: error instanceof Error ? error.message : 'Cannot verify decision.' }
          : prev,
      )
      return false
    }
  }
  function update(patch: Partial<Config>) {
    if (session?.snapshot) return
    set({ bank, ledger, config: { ...config, ...patch, revision: config.revision + 1 } })
  }
  return {
    restore: (session: Review) => {
      cancel()
      const { bank, ledger, config } = session.result.input
      set({ bank: bank.data, ledger: ledger.data, config, session })
    },
    ...state,
    result: session?.result,
    run,
    review,
    update,
    cancel,
  }
}
export type Matching = ReturnType<typeof useMatching>
