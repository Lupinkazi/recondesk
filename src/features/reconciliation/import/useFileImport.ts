import { useEffect, useRef, useState } from 'react'
import { ImportError, limits, validate } from './limits'
import type { CsvDelimiter, FileRole, ImportedDataset, ImportStatus, Response, Sheet } from './model'

interface Slot {
  status: ImportStatus
  dataset?: ImportedDataset
  message?: string
  sheets?: Sheet[]
  pendingName?: string
}

export function useFileImport(role: FileRole) {
  const [profile, setProfile] = useState<import('../normalization/importProfiles').Profile>()
  const [delimiter, setDelimiter] = useState<CsvDelimiter>('auto')
  const [slot, setSlot] = useState<Slot>({ status: 'idle' })
  const active = useRef<Worker | null>(null)
  const timeout = useRef<number | undefined>(undefined)

  function stop() {
    clearTimeout(timeout.current)
    active.current?.terminate()
    active.current = null
  }
  useEffect(() => stop, [])

  function fail(message: string) {
    stop()
    setSlot(old => ({ status: 'error', message, dataset: old.dataset }))
  }

  function watch() {
    timeout.current = window.setTimeout(() => fail('Import timed out. Try a smaller file.'), limits.timeout)
  }

  function start(files: FileList) {
    if (active.current || !files.length) return
    if (files.length !== 1) return fail('Choose one file at a time.')
    const file = files[0]
    try {
      validate(file)
      setSlot(old => ({ dataset: old.dataset, status: 'validating', pendingName: file.name }))
      const worker = new Worker(new URL('./parser.worker.ts', import.meta.url), { type: 'module' })
      active.current = worker
      const unavailable = (event: Event) => {
        event.preventDefault()
        if (active.current === worker) fail('Parser unavailable. Retry or choose a smaller file.')
      }
      worker.onerror = unavailable
      worker.onmessageerror = unavailable
      worker.onmessage = ({ data }: MessageEvent<Response>) => {
        if (active.current !== worker) return
        if (data.status === 'error') return fail(data.message)
        if (data.status === 'ready') {
          stop()
          setSlot(data)
        } else {
          if (data.status === 'selecting-worksheet') clearTimeout(timeout.current)
          setSlot(old => ({ ...old, ...data }))
        }
      }
      watch()
      worker.postMessage({ file, role, delimiter })
    } catch (error) {
      fail(error instanceof ImportError ? error.message : 'Could not start import. Retry in a current browser.')
    }
  }

  function select(sheetId: number) {
    if (!active.current || slot.status !== 'selecting-worksheet') return
    setSlot(old => ({ ...old, status: 'parsing' }))
    watch()
    active.current.postMessage({ sheetId })
  }

  function remove() {
    stop()
    setSlot({ status: 'idle' })
  }

  const busy = slot.status === 'validating' || slot.status === 'parsing' || slot.status === 'selecting-worksheet'
  return { profile, setProfile, restore:(dataset:ImportedDataset)=>{stop();setSlot({dataset,status:"ready"})}, ...slot, role, busy, delimiter, setDelimiter, start, select, remove, cancel: () => fail('Import cancelled. Select a file to retry.') }
}

export type FileSlot = ReturnType<typeof useFileImport>

