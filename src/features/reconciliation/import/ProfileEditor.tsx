import { useState } from 'react'
import { csvDelimiters } from './model'
import type { FileSlot } from './useFileImport'
import { dates, profiles, currencies } from '../normalization/values'
import { international, parseProfile, presets, rules, type Profile } from '../normalization/importProfiles'

export function ProfileEditor({ slot }: { slot: FileSlot }) {
  const [open, setOpen] = useState(false)
  const [error, report] = useState('')
  const p = slot.profile ?? international
  function apply(next: Profile) {
    report('')
    slot.setProfile(next)
    slot.setDelimiter(next.delimiter)
  }
  function choice(key: keyof Profile, options: readonly string[]) {
    return <select value={p[key]} onChange={e => apply({...p,[key]:e.target.value})}>
      {options.map(value => <option key={value} value={value}>{value || 'Choose during review'}</option>)}
    </select>
  }
  return <details onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Reusable import profile</summary>
    {open && <fieldset disabled={slot.busy}>
      <p>Choose a starting point or edit a copy. Export to keep it after reload. No transaction rows included.</p>
      <label>Starting point<select value="" onChange={e => apply(presets[Number(e.target.value)])}>
        <option disabled value="">Choose profile</option>
        {presets.map((item,i) => <option key={item.name} value={i}>{item.name}</option>)}
      </select></label>
      <label>Profile name<input maxLength={64} value={p.name} onChange={e => apply({...p,name:e.target.value})}/></label>
      <label>Gregorian date{choice('format',dates)}</label>
      <label>Numbers{choice('profile',Object.keys(profiles))}</label>
      <p>Decimal: {profiles[p.profile][0]} · Group: {profiles[p.profile][1] || 'none'}</p>
      <label>Currency{choice('currency',['',...currencies])}</label>
      <label>Amount mapping and sign{choice('convention',rules)}</label>
      <label>CSV separator{choice('delimiter',Object.keys(csvDelimiters))}</label>
      <p>{p.encoding}. Separator applies to the next CSV only. Confirm column positions separately or use a vault template.</p>
      <button type="button" onClick={() => { slot.setProfile(undefined); slot.setDelimiter('auto') }}>Clear profile</button>
      <button type="button"  onClick={() => apply({...p,name:p.name.slice(0,59)+' copy'})}>Duplicate profile</button>
      {p.name.trim() && <a download="recondesk-profile.json" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(p))}>Export profile</a>}
      <label>Import profile<input type="file" accept=".json" onChange={async e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        try {
          if (file.size > 4096) throw Error()
          apply(parseProfile(await file.text()))
        } catch { report('Invalid or unsupported profile. Choose a version 1 JSON file up to 4 KiB.') }
      }}/></label>
      {error && <p role="alert">{error}</p>}
    </fieldset>}
  </details>
}
