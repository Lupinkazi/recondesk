import {useAccess} from '../../licensing/client'
import { useEffect, useState } from 'react'
import { identify, normalize } from '../reconciliation/mapping/fields'
import { headerIssue, sourceColumns } from '../reconciliation/mapping/detection'
import { assignments, validate } from '../reconciliation/mapping/mapping'
import type { MappingSlot } from '../reconciliation/mapping/useColumnMapping'
import type { ImportedDataset } from '../reconciliation/import/model'
import type { HeaderConfiguration } from '../reconciliation/mapping/model'
import type { Template } from './storage'
import type { Vault } from './useVault'

async function structure(file: ImportedDataset, header: HeaderConfiguration) {
  if (headerIssue(file, header)) return
  const names = sourceColumns(file, header).map((c) => normalize(c.name))
  const bytes = new TextEncoder().encode(JSON.stringify([file.role, file.extension, header, names]))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return {
    fingerprint: Array.from(new Uint8Array(digest)).join('.'),
    labels: names.map((n) => (identify(n) ? n : '')),
  }
}
type Props = { file: ImportedDataset; slot: MappingSlot; v: Vault }
function Proposal({ file, slot, t }: { file: ImportedDataset; slot: MappingSlot; t: Template }) {
  const [match, set] = useState(false)
  const [review, show] = useState(false)
  useEffect(() => {
    let live = true
    structure(file, t.mapping.header!).then((s) => {
      if (live) set(s?.fingerprint === t.fingerprint)
    })
    return () => {
      live = false
    }
  }, [file, t])
  const mapping = { ...t.mapping, datasetId: file.id }
  const settings = t.settings
  const valid =
    match &&
    validate(file, mapping).valid &&
    (!settings ||
      (slot.state.confirmed &&
        JSON.stringify(slot.state.mapping.header) === JSON.stringify(mapping.header) &&
        slot.state.mapping.amount.kind === mapping.amount.kind &&
        Object.entries(assignments(mapping)).every(
          ([field, id]) =>
            assignments(slot.state.mapping)[field as keyof ReturnType<typeof assignments>] === id,
        ) &&
        Object.keys(assignments(mapping)).length === Object.keys(assignments(slot.state.mapping)).length))
  return (
    <div className="item">
      <strong>{t.name}</strong> · {settings ? 'Normalization' : 'Mapping'} ·{' '}
      {valid
        ? 'Matching format, positions and headers'
        : 'Incompatible structure or unconfirmed/different fields'}
      {valid && <button onClick={() => show(!review)}>Review template</button>}
      {valid && review && (
        <>
          <p>
            {mapping.header?.kind} row {mapping.header?.sourceRow} · {mapping.amount.kind} ·{' '}
            {Object.entries(assignments(mapping))
              .filter(([, id]) => id)
              .map(([field, id]) => field + ': column ' + (Number(id!.slice(7)) + 1))
              .join(' · ')}
          </p>
          {settings && (
            <p>
              {Object.entries(settings)
                .map(([k, x]) => k + ': ' + String(x || '—'))
                .join(' · ')}
            </p>
          )}
          <p>Check financial meaning. Applying resets downstream results. Confirm again after review.</p>
          <button
            className="primary"
            onClick={() => {
              if (settings) {
                if (
                  !confirm(
                    'Confirm direction interpretation: ' +
                      settings.convention +
                      '? Review labels and currency, then run Normalize again.',
                  )
                )
                  return
                slot.normalization.update({ ...settings, accepted: false })
              } else
                slot.setState({
                  mapping,
                  manual: Object.values(assignments(mapping)).filter(Boolean),
                  confirmed: false,
                  needsReview: true,
                })
              show(false)
            }}
          >
            Apply Template
          </button>
        </>
      )}
    </div>
  )
}
export function Templates({ file, slot, v }: Props) {
  const access=useAccess()
  const { state, normalization } = slot
  const { header, core, amount } = state.mapping
  const items = v.data!.templates.filter((t) => t.client === v.client && t.role === file.role)
  async function save(normal: boolean) {
    if (!access.templates || !state.confirmed || !header || (normal && !normalization.result?.confirmed)) return
    const name = prompt('Template name (do not include financial data)')?.trim()
    if (!name) return
    const shape = await structure(file, header)
    if (!shape) return
    const now = Date.now()
    const t: Template = {
      ...shape,
      id: crypto.randomUUID(),
      version: 1,
      client: v.client,
      name,
      created: now,
      updated: now,
      role: file.role,
      format: file.extension,
      mapping: { version: 1, header, core, amount },
      settings: normal ? normalization.settings : undefined,
    }
    v.save({ templates: [...v.data!.templates, t] })
  }
  return (
    <fieldset className="vault" disabled={v.busy}>
      <div className="rail">
        <strong>
          {file.role} · {file.extension} templates
        </strong>
        {state.confirmed && <button disabled={!access.templates} title={!access.templates?"Requires template entitlement":undefined} onClick={() => save(false)}>Save mapping as template</button>}
        {normalization.result?.confirmed && (
          <button disabled={!access.templates} title={!access.templates?"Requires template entitlement":undefined} onClick={() => save(true)}>Save normalization as template</button>
        )}
      </div>
      {items.map((t) => (
        <Proposal key={file.id + t.id} t={t} file={file} slot={slot} />
      ))}
    </fieldset>
  )
}
