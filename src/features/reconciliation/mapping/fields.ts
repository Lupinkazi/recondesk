// First label is the canonical display name. Remaining entries are exact aliases,
// not translations of transaction data. Nepali terms are header-only hints.
export const aliases = {
  transactionDate: ['Transaction Date', 'Date', 'Txn Date', 'Posting Date', 'Transaction Dt', 'मिति'],
  description: ['Description', 'Particulars', 'Narration', 'Details', 'Remarks', 'Transaction Details', 'विवरण'],
  reference: ['Reference', 'Ref', 'Ref No', 'Reference Number', 'Transaction ID', 'Transaction No', 'Voucher No', 'Cheque No'],
  amount: ['Amount', 'Transaction Amount', 'Transaction Value', 'Amt', 'Net Amount', 'रकम'],
  direction: ['Direction', 'Type', 'Transaction Type', 'Dr/Cr', 'Debit/Credit', 'Entry Type'],
  debit: ['Debit', 'Withdrawal', 'Withdrawals', 'Debit Amount', 'Dr', 'Paid Out', 'निकासी'],
  credit: ['Credit', 'Deposit', 'Deposits', 'Credit Amount', 'Cr', 'Paid In', 'जम्मा'],
  currency: ['Currency', 'Currency Code', 'CCY'],
  balance: ['Balance', 'Closing Balance', 'Available Balance', 'Running Balance'],
  valueDate: ['Value Date', 'Val Date'],
}

export type Field = keyof typeof aliases
export const fields = Object.keys(aliases) as Field[]
export const label = (field: Field) => aliases[field][0]

export function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu, ' ').trim()
}

const dictionary = new Map(fields.flatMap(field => aliases[field].map(text => [normalize(text), field] as const)))
export const identify = (text: string) => dictionary.get(normalize(text))
