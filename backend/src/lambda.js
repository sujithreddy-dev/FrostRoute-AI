import {api} from './api.js'
import {DynamoRepository} from './dynamodb.js'

export const handler=api(process.env.TABLE_NAME?new DynamoRepository(process.env.TABLE_NAME):null,{
  issuer:process.env.COGNITO_ISSUER,
  clientId:process.env.COGNITO_CLIENT_ID,
  ttl:Number(process.env.SESSION_TTL_SECONDS||86400),
  log:entry=>console.info(JSON.stringify(entry))
})
