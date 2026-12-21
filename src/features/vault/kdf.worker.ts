import { argon2id } from 'hash-wasm'
self.onmessage = async ({ data }) => {
  try {
    const bytes = await argon2id({ ...data, outputType: 'binary' })
    if (typeof bytes === 'string') throw Error()
    try {
      self.postMessage(
        await crypto.subtle.importKey('raw', bytes.buffer as ArrayBuffer, 'AES-GCM', false, [
          'encrypt',
          'decrypt',
        ]),
      )
    } finally {
      bytes.fill(0)
    }
  } catch {
    self.postMessage(null)
  } finally {
    data.password.fill(0)
  }
}
