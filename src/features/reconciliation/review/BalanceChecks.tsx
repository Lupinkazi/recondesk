import { Button } from '../../../components/ui'
import { useMemo, useState } from 'react'
import { balanceText, compareBalances, movements } from './balances'
import type { NormalizedDataset } from '../normalization/engine'
import type { Review } from './service'

function CurrencyCheck({
  label,
  incoming,
  outgoing,
  count,
}: {
  label: string
  incoming: bigint
  outgoing: bigint
  count: number
}) {
  const [opening, setOpening] = useState('')
  const [closing, setClosing] = useState('')
  const check = compareBalances(opening, closing, incoming - outgoing)
  return (
    <fieldset>
      <legend>{label}</legend>
      <p>
        {count} rows · Inflows {balanceText(incoming)} · Outflows{' '}
        {balanceText(outgoing)}
      </p>
      <div className="rv-line">
        <label>
          Opening balance{' '}
          <input
            autoComplete="off"
            maxLength={80}
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
          />
        </label>
        <label>
          Closing balance{' '}
          <input
            autoComplete="off"
            maxLength={80}
            value={closing}
            onChange={(e) => setClosing(e.target.value)}
          />
        </label>
      </div>
      <p role="status">
        {check
          ? 'Expected closing: ' +
            balanceText(check.expected) +
            ' · Entered minus expected: ' +
            balanceText(check.difference)
          : opening && closing
            ? 'Use plain numbers, up to 60 whole and 18 decimal digits.'
            : 'Enter both balances to check the difference.'}
      </p>
    </fieldset>
  )
}

function SourceChecks({
  label,
  data,
}: {
  label: string
  data: NormalizedDataset
}) {
  const { groups, empty, unresolved } = useMemo(() => movements(data), [data])
  return (
    <>
      <p>
        {label}: {empty} blank rows · {data.excluded} header or metadata rows
        excluded.
      </p>
      {unresolved ? (
        <p role="alert">
          {unresolved} unresolved rows. No balance check available for this
          source.
        </p>
      ) : (
        [...groups].map(([currency, group]) => (
          <CurrencyCheck
            key={currency}
            label={label + ' / ' + currency}
            {...group}
          />
        ))
      )}
    </>
  )
}

export function BalanceChecks({ s }: { s: Review }) {
  const [enabled, show] = useState(false)
  return (
    <div className="balance-checks">
      <Button
        variant="outline"
        aria-expanded={enabled}
        onClick={() => show(!enabled)}
      >
        Check opening and closing balances
      </Button>
      {enabled && (
        <section aria-label="Balance checks">
          <p>
            Use one account and period per source. Enter signed balances with a
            decimal point, without grouping. All normalized transactions count,
            including duplicates and unmatched rows. A zero difference does not
            prove reconciliation.
          </p>
          <p>
            Temporary check only. Closing this panel clears entries. Nothing is
            saved to the revision or report.
          </p>
          <SourceChecks label="Bank" data={s.result.input.bank.data} />
          <SourceChecks label="Ledger" data={s.result.input.ledger.data} />
        </section>
      )}
    </div>
  )
}
