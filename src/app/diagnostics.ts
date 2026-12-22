type Capabilities = {
  secureContext: boolean
  online: boolean
  webAssembly: boolean
  worker: boolean
  webCrypto: boolean
  indexedDB: boolean
  controlled: boolean
}

// Deliberately construct a new record: never serialize browser objects, URLs, logs or error messages.
export function diagnosticReport(features: Capabilities, assets: unknown) {
  const cache = assets === 'present' || assets === 'missing' ? assets : 'unknown'
  return {
    schema: 1,
    secureContext: features.secureContext === true,
    online: features.online === true,
    webAssembly: features.webAssembly === true,
    worker: features.worker === true,
    webCrypto: features.webCrypto === true,
    indexedDB: features.indexedDB === true,
    controlled: features.controlled === true,
    matchingAssets: cache,
  }
}

export async function inspectBrowser() {
  const controller = navigator.serviceWorker?.controller
  const features = {
    secureContext: window.isSecureContext,
    online: navigator.onLine,
    webAssembly: typeof WebAssembly !== 'undefined',
    worker: typeof Worker !== 'undefined',
    webCrypto: !!globalThis.crypto?.subtle,
    indexedDB: 'indexedDB' in window,
    controlled: !!controller,
  }
  if (!controller) return diagnosticReport(features, 'unknown')
  const assets = await new Promise<unknown>(resolve => {
    const channel = new MessageChannel()
    const finish = (value: unknown) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(value)
    }
    const timer = window.setTimeout(() => finish('unknown'), 2000)
    channel.port1.onmessage = event => finish(event.data)
    try {
      controller.postMessage('matching-assets-v1', [channel.port2])
    } catch { finish('unknown') }
  })
  return diagnosticReport(features, assets)
}
