import {DynamoDBClient} from '@aws-sdk/client-dynamodb'
import {DynamoDBDocumentClient,GetCommand,QueryCommand,TransactWriteCommand} from '@aws-sdk/lib-dynamodb'
import {decode,writes} from './repository.js'
import {Fault,check} from './validation.js'

export class DynamoRepository {
  constructor(table,client=DynamoDBDocumentClient.from(new DynamoDBClient({maxAttempts:3}))){
    this.table=table
    this.client=client
  }
  async get(pk,sk){
    const result=await this.client.send(new GetCommand({TableName:this.table,Key:{pk,sk},ConsistentRead:true}))
    return result.Item
  }
  async receipt(pk,key){
    const item=await this.get(pk,'R#'+key)
    return item&&JSON.parse(item.payload)
  }
  async load(pk){
    // Fence paginated reads with a version check to detect concurrent commits.
    const meta=await this.get(pk,'S#META')
    if(!meta)return null
    const rows=[]
    let cursor
    do{
      const page=await this.client.send(new QueryCommand({TableName:this.table,ConsistentRead:true,
        KeyConditionExpression:'pk = :pk AND begins_with(sk, :prefix)',
        ExpressionAttributeValues:{':pk':pk,':prefix':'S#'},ExclusiveStartKey:cursor}))
      rows.push(...page.Items)
      cursor=page.LastEvaluatedKey
    }while(cursor)
    const latest=await this.get(pk,'S#META')
    check(latest?.version===meta.version,'Concurrent update, retry',409)
    return decode(rows)
  }
  async commit(pk,previous,state,receipt){
    const TransactItems=writes(pk,previous,state,receipt).map(Item=>{
      const Put={TableName:this.table,Item}
      if(Item.sk.startsWith('R#')||!previous)Put.ConditionExpression='attribute_not_exists(pk)'
      else if(Item.sk==='S#META'){
        Put.ConditionExpression='#v = :expected AND expiresAt > :now'
        Put.ExpressionAttributeNames={'#v':'version'}
        Put.ExpressionAttributeValues={':expected':previous.version,':now':Math.floor(Date.now()/1000)}
      }
      return {Put}
    })
    try{await this.client.send(new TransactWriteCommand({TransactItems}))}
    catch(error){
      if(error.name==='TransactionCanceledException'&&error.CancellationReasons?.some(r=>r.Code==='ConditionalCheckFailed'))
        throw new Fault(409,'Concurrent update or duplicate request')
      throw error
    }
  }
}
