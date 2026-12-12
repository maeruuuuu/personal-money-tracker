import { createHash, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'

interface SessionData {
  loggedIn?: boolean
}

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

export function getAuthSession(event: H3Event) {
  const config = useRuntimeConfig()
  const isHttps = getRequestProtocol(event, { xForwardedProto: true }) === 'https'

  return useSession<SessionData>(event, {
    name: 'money-tracker-session',
    password: config.sessionPassword,
    maxAge: SESSION_MAX_AGE_SECONDS,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      // Hanya secure kalau diakses lewat HTTPS, supaya akses lewat http (mis. VPN) tetap bisa login
      secure: isHttps
    }
  })
}

export async function requireAuth(event: H3Event) {
  const session = await getAuthSession(event)
  if (!session.data.loggedIn) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }
}

export function passwordMatches(input: string, expected: string) {
  const a = createHash('sha256').update(input).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

const MAX_FAILED_ATTEMPTS = 5
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

const failedAttempts = new Map<string, { count: number; resetAt: number }>()

export function getClientKey(event: H3Event) {
  return getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
}

export function assertNotRateLimited(key: string) {
  const entry = failedAttempts.get(key)
  if (!entry) return
  if (Date.now() > entry.resetAt) {
    failedAttempts.delete(key)
    return
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    throw createError({ statusCode: 429, statusMessage: 'Terlalu banyak percobaan login. Coba lagi nanti.' })
  }
}

export function recordFailedAttempt(key: string) {
  const now = Date.now()
  const entry = failedAttempts.get(key)
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS })
    return
  }
  entry.count += 1
}

export function clearFailedAttempts(key: string) {
  failedAttempts.delete(key)
}
