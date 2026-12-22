import { parseCsv } from './csv.ts'
import { openWorkbook, readSheet } from './xlsx.ts'
import { ImportError, validate } from './limits.ts'
import type { FileRole, RawData, Request, Response } from './model.ts'

let pending: { file: File; role: FileRole; workbook: Awaited<ReturnType<typeof openWorkbook>> } | undefined

function send(response: Response) {
  self.postMessage(response)
}

async function processRequest(request: Request) {
  send({ status: 'parsing' })
  let data: RawData
  if ('file' in request) {
    const { file, role } = request
    const ext = validate(file)
    const buffer = await file.arrayBuffer().catch(() => {
      throw new ImportError('File read failed. Check access and select the file again.')
    })
    if (ext === 'csv') data = parseCsv(buffer, request.delimiter)
    else {
      const workbook = await openWorkbook(buffer)
      if (workbook.usable.length > 1) {
        pending = { file, role, workbook }
        send({ status: 'selecting-worksheet', sheets: workbook.sheets })
        return
      }
      data = readSheet(workbook, workbook.usable[0].id)
    }
  } else {
    if (!pending) throw new ImportError('Selection expired. Select the workbook again.')
    data = readSheet(pending.workbook, request.sheetId)
  }
  const source = 'file' in request ? request : pending!
  const { file, role } = source
  send({ status: 'ready', dataset: {
    ...data, role, id: crypto.randomUUID(), importedAt: Date.now(),
    name: file.name, size: file.size, extension: validate(file),
    mimeType: file.type, lastModified: file.lastModified,
  } })
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  processRequest(data).catch(error => {
    if (import.meta.env.DEV) console.debug('Local import failed', error instanceof ImportError ? 'validation' : 'parser')
    send({ status: 'error', message: error instanceof ImportError ? error.message : 'Unexpected parser failure. Re-export the file and retry.' })
  })
}

