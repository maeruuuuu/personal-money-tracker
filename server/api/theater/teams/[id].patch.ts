import { eq } from 'drizzle-orm'
import { useDb } from '../../../db/client'
import { teams } from '../../../db/schema'
import { teamPatchSchema } from '../../../utils/schemas'
import { assertTeamNameAvailable } from '../../../utils/theater'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const body = await readValidatedBody(event, teamPatchSchema.parse)
  const db = useDb()

  if (body.name) await assertTeamNameAvailable(body.name, id)

  const [team] = await db.update(teams).set(body).where(eq(teams.id, id)).returning()
  if (!team) {
    throw createError({ statusCode: 404, statusMessage: 'Team tidak ditemukan' })
  }
  return team
})
