import { jwtVerify, importJWK, type JWK } from 'jose'
export const product = 'ReconDesk',
  major = 1,
  issuer = 'recondesk:licensing',
  audience = 'recondesk:desktop'
export const policy = {
  users: 1,
  months: 12,
  currency: 'USD',
  partialRefund: 'retain',
  freeClients: 1,
}
const core = [
  'reconciliation',
  'vault',
  'archive',
  'backup',
  'restore',
  'reports',
]
export const plans = {
  Personal: { price: 39, devices: 2, clients: 1, features: core },
  Professional: {
    price: 99,
    devices: 3,
    clients: Infinity,
    features: [...core, 'templates', 'multipleClients'],
  },
}
export type Edition = keyof typeof plans
export type Licence = {
  jti: string
  edition: Edition
  productId: string
  majorVersion: number
  features: string[]
  maxDeviceActivations: number
  purchasedAt: string
  issuedAt: string
  updatesUntil: string
  purchaseReference: string
  purchaseProvider: string
  tokenSchemaVersion: number
  entitlementVersion: number
  perpetual: boolean
}
export type Device = {
  id: string
  label: string
  created: string
  checked: string
  status: string
}
export type Certificate = {
  statusVersion: 1
  license: string
  thumb: string
  device: Device
  count: number
  state: 'active' | 'revoked' | 'suspended'
  nonce: string
}
export type Keys = Record<string, JWK>
export function updates(date: string) {
  const d = new Date(date),
    day = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() + policy.months, 1)
  d.setUTCDate(
    Math.min(
      day,
      new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  )
  return d.toISOString()
}
async function verify(token: string, typ: string, keys: Keys) {
  if (token.length > 8192 || !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))
    throw Error('Invalid token')
  const { payload } = await jwtVerify(
    token,
    async ({ kid, alg }) => {
      if (
        !kid ||
        !Object.hasOwn(keys, kid) ||
        alg !== 'ES256' ||
        keys[kid].d ||
        keys[kid].crv !== 'P-256'
      )
        throw Error('Untrusted key')
      return importJWK(keys[kid], alg)
    },
    { algorithms: ['ES256'], issuer, audience, typ },
  )
  if (payload.aud !== audience) throw Error('Invalid audience')
  return payload
}
export async function licence(token: string, keys: Keys) {
  const p = (await verify(token, 'license+jwt', keys)) as Licence
  const plan = Object.hasOwn(plans, p.edition) ? plans[p.edition] : null
  if (
    !plan ||
    p.productId !== product ||
    p.majorVersion !== major ||
    p.tokenSchemaVersion !== 1 ||
    p.entitlementVersion !== 1 ||
    p.perpetual !== true ||
    !p.jti ||
    typeof p.jti !== 'string' ||
    !p.purchaseReference ||
    !p.purchaseProvider ||
    !Number.isFinite(Date.parse(p.issuedAt)) ||
    Date.parse(p.purchasedAt) > Date.parse(p.issuedAt) ||
    p.updatesUntil !== updates(p.purchasedAt) ||
    p.maxDeviceActivations !== plan.devices ||
    JSON.stringify(p.features) !== JSON.stringify(plan.features)
  )
    throw Error('Invalid entitlement')
  return p
}
export async function certificate(
  token: string,
  keys: Keys,
  id: string,
  thumb: string,
) {
  const c = (await verify(token, 'device+jwt', keys)) as Certificate
  if (
    c.statusVersion !== 1 ||
    c.license !== id ||
    c.thumb !== thumb ||
    !c.device?.id ||
    !['active', 'inactive'].includes(c.device.status) ||
    !['active', 'revoked', 'suspended'].includes(c.state) ||
    !Number.isInteger(c.count)
  )
    throw Error('Invalid device')
  return c
}
export function status(p: Licence, c: Certificate) {
  if (c.state !== 'active') return c.state
  if (c.device.status !== 'active') return 'inactive'
  return Date.parse(p.updatesUntil) <= Date.now()
    ? 'update-period-ended'
    : 'active'
}
