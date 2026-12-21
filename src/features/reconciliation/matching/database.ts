import { AsyncDuckDB, VoidLogger } from '@duckdb/duckdb-wasm'
import workerUrl from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url'
import wasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url'
import { Table, Utf8, makeBuilder } from 'apache-arrow'
function strings(values: string[]) {
  // All staging values are strings. Empty null sentinels avoid Arrow's dynamic Function under CSP.
  const builder = makeBuilder({ type: new Utf8(), nullValues: [] })
  for (const value of values) builder.append(value)
  return builder.finish().toVector()
}
import type { NormalizedDataset } from '../normalization/engine'
import { check, classify, key, prepare, results, verify, type Config, type Side } from './engine'
import type { AsyncDuckDBConnection } from '@duckdb/duckdb-wasm'

const columns = [
  'transaction_id',
  'source_dataset_id',
  'source_row_number',
  'transaction_date',
  'amount_key',
  'direction',
  'currency_code',
  'reference_key',
  'description_key',
  'row_status',
  'calendar_system',
  'idx',
]
async function stage(
  c: AsyncDuckDBConnection,
  name: 'bank_transactions' | 'ledger_transactions',
  side: Side,
  signal: AbortSignal,
) {
  await c.query('CREATE TEMP TABLE ' + name + ' (' + columns.map((k) => k + ' VARCHAR').join(',') + ')')
  for (let start = 0; start < side.rows.length; start += 4096) {
    signal.throwIfAborted()
    const batch = side.rows
      .slice(start, start + 4096)
      .map(({ row: r, date, amount, ref }, i) => [
        r.id,
        r.sourceDatasetId,
        String(r.sourceRowNumber),
        date,
        amount,
        r.direction,
        r.currencyCode ?? '',
        ref,
        key(r.description),
        r.rowStatus,
        r.transactionDate?.calendar ?? '',
        String(start + i),
      ])
    const vectors = Object.fromEntries(columns.map((k, j) => [k, strings(batch.map((row) => row[j]))]))
    await c.insertArrowTable(new Table(vectors), { name, create: false })
  }
  const stats = await c.query('SELECT count(*)::INTEGER AS n, typeof(first(amount_key)) AS kind FROM ' + name)
  check(stats.get(0)?.n === side.rows.length && stats.get(0)?.kind === 'VARCHAR')
}
const sql = `SELECT b.idx::INTEGER AS bi, l.idx::INTEGER AS li
 FROM bank_transactions b JOIN ledger_transactions l USING(amount_key,currency_code,direction)
 WHERE amount_key <> '' AND abs(try_cast(b.transaction_date AS DATE)-try_cast(l.transaction_date AS DATE)) <= ?
 AND (b.transaction_date=l.transaction_date OR b.reference_key='' OR l.reference_key='' OR b.reference_key=l.reference_key)
 LIMIT 300001`
export async function runMatching(
  bankData: NormalizedDataset,
  ledgerData: NormalizedDataset,
  config: Config,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  check(
    bankData.confirmed &&
      ledgerData.confirmed &&
      bankData.sourceDatasetId !== ledgerData.sourceDatasetId &&
      Number.isInteger(config.days) &&
      config.days >= 0 &&
      config.days <= 7,
  )
  signal.throwIfAborted()
  for (const url of [workerUrl, wasm]) check(new URL(url, location.href).origin === location.origin)
  const worker = new Worker(workerUrl)
  const db = new AsyncDuckDB(new VoidLogger(), worker)
  let rejectJob: (e: Error) => void
  const failure = new Promise<never>((_, reject) => {
    rejectJob = reject
  })
  const stop = () => {
    worker.terminate()
    rejectJob(Error('Local database stopped'))
  }
  worker.addEventListener('error', stop)
  signal.addEventListener('abort', stop)
  let timeout = setTimeout(stop, 15000)
  async function work() {
    progress('Initializing local database')
    await db.instantiate(wasm)
    clearTimeout(timeout)
    timeout = setTimeout(stop, 120000)
    const c = await db.connect()
    try {
      await c.query(
        'SET autoinstall_known_extensions=false; SET autoload_known_extensions=false; SET enable_external_access=false',
      )
      progress('Preparing datasets')
      const bank = await prepare(bankData, signal)
      await stage(c, 'bank_transactions', bank, signal)
      const ledger = await prepare(ledgerData, signal)
      await stage(c, 'ledger_transactions', ledger, signal)
      const input = { bank, ledger, config }
      progress('Generating candidates')
      const stmt = await c.prepare(sql)
      const table = await stmt.query(config.days).finally(() => stmt.close())
      check(table.numRows <= 300000)
      progress('Verifying exact matches')
      const edges = []
      const b = table.getChild('bi')!,
        l = table.getChild('li')!
      for (let i = 0; i < table.numRows; i++) {
        if (i % 4096 === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0))
          signal.throwIfAborted()
        }
        edges.push(verify(input, b.get(i), l.get(i)))
      }
      progress('Identifying ambiguous candidates')
      edges.sort((a, z) => a.b - z.b || a.l - z.l)
      const pairs = classify(input, edges)
      progress('Completing results')
      await new Promise((resolve) => setTimeout(resolve, 0))
      signal.throwIfAborted()
      return results(input, pairs)
    } finally {
      if (!signal.aborted) await c.close()
    }
  }
  try {
    return await Promise.race([work(), failure])
  } finally {
    clearTimeout(timeout)
    signal.removeEventListener('abort', stop)
    worker.removeEventListener('error', stop)
    worker.terminate()
    await db.terminate()
  }
}
