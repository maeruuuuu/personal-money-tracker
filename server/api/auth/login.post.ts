import { z } from 'zod'
import {
  assertNotRateLimited,
  clearFailedAttempts,
  getAuthSession,
  getClientKey,
  passwordMatches,
  recordFailedAttempt
} from '../../utils/auth'

const bodySchema = z.object({
  password: z.string().min(1)
})

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, bodySchema.parse)
  const config = useRuntimeConfig()
  const clientKey = getClientKey(event)

  assertNotRateLimited(clientKey)

  if (!passwordMatches(body.password, config.authPassword)) {
    recordFailedAttempt(clientKey)
    throw createError({ statusCode: 401, statusMessage: 'Password salah' })
  }

  clearFailedAttempts(clientKey)

  const session = await getAuthSession(event)
  await session.update({ loggedIn: true })

  return { loggedIn: true }
})
