import {api} from './api.js'
import {DynamoRepository} from './dynamodb.js'

export const handler=api(new DynamoRepository(process.env.TABLE_NAME),{
  ttl:Number(process.env.SESSION_TTL_SECONDS||86400),
  log:entry=>console.info(JSON.stringify(entry))
})
