import { memo } from 'react'
import { Card, CardContent, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../../components/ui'
import { columnLabel, display } from './cellDisplay'
import { limits } from './limits'
import type { ImportedDataset } from './model'

export const FilePreview = memo(function FilePreview({ dataset }: { dataset: ImportedDataset }) {
  const rows = dataset.rows.slice(0, limits.preview)
  const columns = Array.from({ length: dataset.columnCount }, (_, i) => columnLabel(i))
  return (
    <Card className="raw-preview">
      <CardContent>
        <h2 className="section-heading">{dataset.role === 'bank-statement' ? 'Bank Statement' : 'Accounting Ledger'} preview</h2>
        <Table scrollLabel={dataset.role === 'bank-statement' ? 'Bank statement preview' : 'Accounting ledger preview'}>
          <caption>Previewing the first {rows.length} {rows.length === 1 ? 'row' : 'rows'} of the imported dataset.</caption>
          <TableHeader><TableRow>
            <TableHead>Row</TableHead>
            {columns.map(label => <TableHead key={label}>Column {label}</TableHead>)}
          </TableRow></TableHeader>
          <TableBody>
            {rows.map(({ sourceRow, cells }) => (
              <TableRow key={sourceRow}>
                <TableHead scope="row">{sourceRow}</TableHead>
                {columns.map((label, index) => {
                  const text = display(cells[index])
                  return <TableCell key={label}>{text.length > 120
                    ? <details><summary>{text.slice(0, 100)}…</summary>{text}</details>
                    : text}</TableCell>
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
})

