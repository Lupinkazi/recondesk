import ExcelJS from 'exceljs'

export function fixture(multiple = false) {
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Ledger')
  sheet.addRow(['Reference', 'Description', 'Value', 'Reviewed'])
  sheet.addRow(['0001', 'Synthetic sample', 12.5, true])
  sheet.getCell('B4').value = new Date('2025-01-01T00:00:00Z')
  sheet.getCell('C4').value = { formula: 'C2*2', result: 25 }
  sheet.getCell('A5').value = { richText: [{ text: 'Rich' }, { text: ' text' }] }
  sheet.getCell('B5').value = { text: 'Sample link', hyperlink: 'https://example.invalid/private-marker' }
  sheet.getCell('C5').value = { error: '#N/A' }
  sheet.getCell('D5').value = { formula: '0', result: 0 }
  book.addWorksheet('Hidden', { state: 'hidden' }).addRow(['private-marker'])
  book.addWorksheet('Empty')
  if (multiple) book.addWorksheet('Other').addRow(['Second sheet'])
  return book
}
