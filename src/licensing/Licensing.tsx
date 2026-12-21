import { useState } from 'react'
import { api, change, checkout, inspect, post, useLicence } from './client'
import { major, plans, policy, type Device, type Licence } from './policy'
import './licensing.css'

const date = (v: string) => new Date(v).toLocaleDateString()
function details(p: Licence) {
  return (
    <>
      <h2>
        {p.productId} {p.edition} · v{p.majorVersion}
      </h2>
      <p>Licence ID: {p.jti}</p>
      <p>
        Purchased {date(p.purchasedAt)} · Updates through {date(p.updatesUntil)}{' '}
        · {p.maxDeviceActivations} installations
      </p>
    </>
  )
}
function device(d: Device) {
  return (
    <div className="device" key={d.id}>
      <strong>
        {d.label} · {d.status}
      </strong>
      <p>{d.id}</p>Activated {date(d.created)} · Last checked{' '}
      {new Date(d.checked).toLocaleString()}
    </div>
  )
}
export default function Licensing() {
  const { current, error } = useLicence()
  const [tab, select] = useState('Activation'),
    [token, input] = useState(''),
    [preview, show] = useState<Licence>(),
    [label, name] = useState('')
  const [email, setEmail] = useState(''),
    [reference, ref] = useState(''),
    [code, setCode] = useState(''),
    [id, request] = useState(''),
    [session, login] = useState(''),
    [devices, list] = useState<Device[]>([])
  const [checkoutUrl, setCheckoutUrl] = useState('')
  const [busy, wait] = useState(false),
    [note, say] = useState('')
  async function run(f: () => Promise<string | undefined>) {
    wait(true)
    say('')
    try {
      say((await f()) || '')
    } catch (e) {
      say(e instanceof Error ? e.message : 'Verification failed')
    } finally {
      wait(false)
    }
  }
  function update(action: string) {
    return run(async () => {
      const state = await change(
        action,
        label,
        action === 'activate' && preview ? token : undefined,
      )
      show(undefined)
      input('')
      name('')
      return 'Verified status: ' + state
    })
  }
  async function manage(path: string, device?: string) {
    const result = await post(path, { session, device })
    if (result.devices) list(result.devices)
    if (device === current?.c.device.id && device) await change('check', '')
    return path === 'reset'
      ? 'Reset requested. Support must verify ownership.'
      : path === 'resend'
        ? 'Email accepted for delivery.'
        : 'Device list refreshed.'
  }
  return (
    <section className="licensing">
      <h1>Licensing & Activation</h1>
      <p>One-time purchase. Keep using your version after updates end.</p>
      <fieldset disabled={busy}>
        <div className="tabs">
          {['Activation', 'Devices', 'Recovery', 'Pricing'].map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                select(t)
                say('')
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <article>
          <strong className="state">
            {current?.state === 'update-period-ended'
              ? 'Active · update period ended'
              : current?.state || error || 'Free · unlicensed'}
          </strong>
          {current && details(current.p)}
          {current && (
            <p>
              Licence verified offline · {current.c.count} active ·{' '}
              {current.p.maxDeviceActivations - current.c.count} available at
              last check
            </p>
          )}
          {!api && (
            <p>
              Local preview. Checkout and online services are not configured.
            </p>
          )}
        </article>
        {tab === 'Activation' && (
          <article>
            <h2>Activate this browser</h2>
            <p>
              Inspection stays local. Activation sends your signed licence,
              device public key and installation details. Never include
              financial information in a label.
            </p>
            <textarea
              aria-label="Licence token"
              placeholder="Paste signed licence token"
              spellCheck={false}
              value={token}
              onChange={(e) => {
                input(e.target.value.trim())
                show(undefined)
              }}
            />
            <label>
              Import .recondesk-license
              <input
                type="file"
                accept=".recondesk-license"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file)
                    void run(async () => {
                      show(undefined)
                      input('')
                      if (
                        file.size > 10000 ||
                        !file.name.endsWith('.recondesk-license')
                      )
                        throw Error('Invalid licence file')
                      const data = JSON.parse(await file.text())
                      if (data.version !== 1 || typeof data.token !== 'string')
                        throw Error('Invalid licence format')
                      show(await inspect(data.token))
                      input(data.token)
                      return 'Signature verified locally.'
                    })
                }}
              />
            </label>
            <button
              disabled={!token}
              onClick={() =>
                run(async () => {
                  show(await inspect(token))
                  return 'Signature verified locally.'
                })
              }
            >
              Inspect licence
            </button>
            {preview && (
              <>
                {details(preview)}
                <input
                  aria-label="Device label"
                  placeholder="Optional label · no financial details"
                  value={label}
                  maxLength={40}
                  onChange={(e) => name(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={!api}
                  onClick={() => update('activate')}
                >
                  Activate device
                </button>
              </>
            )}
          </article>
        )}
        {tab === 'Devices' && (
          <article>
            <h2>This installation</h2>
            {current ? (
              <>
                {device(current.c.device)}
                <input
                  placeholder="New device label"
                  value={label}
                  maxLength={40}
                  onChange={(e) => name(e.target.value)}
                />
                <button
                  disabled={!label.trim()}
                  onClick={() => update('rename')}
                >
                  Rename
                </button>
                <button className="primary" onClick={() => update('check')}>
                  Check licence status
                </button>
                {current.c.device.status === 'active' ? (
                  <button
                    onClick={() =>
                      confirm('Deactivate this browser online?') &&
                      update('deactivate')
                    }
                  >
                    Deactivate device
                  </button>
                ) : (
                  <button onClick={() => update('activate')}>Reactivate</button>
                )}
              </>
            ) : (
              <p>No verified activation in this browser.</p>
            )}
            <p>
              Checks send signed licensing metadata. Offline devices learn about
              refunds or suspensions only on refresh. Clearing browser data does
              not free a slot.
            </p>
            <button onClick={() => select('Recovery')}>
              Manage lost devices or request reset
            </button>
          </article>
        )}
        {tab === 'Recovery' && (
          <article>
            <h2>Recover a licence</h2>
            <p>
              Verify the purchase email to resend your licence or release lost
              devices. This cannot recover a vault passphrase.
            </p>
            {!session ? (
              <>
                <input
                  type="email"
                  aria-label="Purchase email"
                  placeholder="Purchase email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  placeholder="Purchase reference (optional)"
                  value={reference}
                  onChange={(e) => ref(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={!api || !email}
                  onClick={() =>
                    run(async () => {
                      request((await post('recover', { email, reference })).id)
                      return 'If a purchase matches, check your email. Code expires in 10 minutes.'
                    })
                  }
                >
                  Send verification code
                </button>
                {id && (
                  <>
                    <input
                      placeholder="Email code"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <button
                      onClick={() =>
                        run(async () => {
                          const result = await post('verify', { id, code })
                          list((await post('devices', result)).devices)
                          login(result.session)
                          setCode('')
                          return 'Email verified.'
                        })
                      }
                    >
                      Verify code
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                {devices.map((d) => (
                  <div key={d.id}>
                    {device(d)}
                    {d.status === 'active' && (
                      <button
                        onClick={() =>
                          confirm('Release this activation?') &&
                          run(() => manage('remove', d.id))
                        }
                      >
                        Deactivate {d.label}
                      </button>
                    )}
                  </div>
                ))}
                <button onClick={() => run(() => manage('resend'))}>
                  Resend licence
                </button>
                <button onClick={() => run(() => manage('reset'))}>
                  Request support reset
                </button>
                <button
                  onClick={() => {
                    login('')
                    request('')
                    list([])
                    say('')
                  }}
                >
                  Done
                </button>
              </>
            )}
          </article>
        )}
        {tab === 'Pricing' && (
          <>
            <div className="plans">
              {Object.entries(plans).map(([edition, p]) => (
                <article key={edition}>
                  <h2>{edition}</h2>
                  <b>
                    {policy.currency} {p.price}
                  </b>{' '}
                  once
                  <p>
                    {policy.users} user · {p.devices} browsers ·{' '}
                    {Number.isFinite(p.clients)
                      ? p.clients + ' client'
                      : 'Multiple clients'}
                  </p>
                  <p>
                    Reconciliation, reports, encrypted archives, backup and
                    restore
                    {p.features.includes('templates')
                      ? ' and reusable templates'
                      : ''}
                    .
                  </p>
                  {checkout && (
                    <button
                      className="primary"
                      onClick={() =>
                        run(async () => {
                          setCheckoutUrl('')
                          const { url } = await post('checkout', { edition })
                          if (!url.startsWith('https://'))
                            throw Error('Checkout unavailable')
                          setCheckoutUrl(url)
                          return 'Checkout ready. After payment, wait for verification and your signed licence email.'
                        })
                      }
                    >
                      Prepare sandbox checkout
                    </button>
                  )}
                </article>
              ))}
            </div>
            <p>
              Version {major} · {policy.months} months of updates. Future major
              upgrades may cost extra. Support terms are separate.
            </p>
          </>
        )}
        {tab === 'Pricing' && checkoutUrl && (
          <a
            className="text-blue-700 underline"
            href={checkoutUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Continue to Paddle Sandbox in a new tab
          </a>
        )}
        <p role="status">{busy ? 'Working…' : note}</p>
      </fieldset>
    </section>
  )
}
