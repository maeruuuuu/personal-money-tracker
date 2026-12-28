import { useDb } from '../../../db/client'
import { teams } from '../../../db/schema'
import { teamBodySchema } from '../../../utils/schemas'
import { assertTeamNameAvailable } from '../../../utils/theater'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, teamBodySchema.parse)
  const db = useDb()

  await assertTeamNameAvailable(body.name)

  const [team] = await db.insert(teams).values(body).returning()
  return team
})
