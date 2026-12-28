import { useDb } from '../../../db/client'
import { setlists } from '../../../db/schema'
import { setlistBodySchema } from '../../../utils/schemas'
import { assertSetlistNameAvailable } from '../../../utils/theater'

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, setlistBodySchema.parse)
  const db = useDb()

  await assertSetlistNameAvailable(body.name)

  const [setlist] = await db.insert(setlists).values(body).returning()
  return setlist
})
