// Offline checks only. Run after npm build in backend and sam build from the root.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const policies=readdirSync(fileURLToPath(new URL('iam/',import.meta.url)))
const sensitive=/(?:AKIA|ASIA)[A-Z0-9]{16}|BEGIN [A-Z ]*PRIVATE KEY|(?:aws_secret_access_key|aws_session_token|client_secret)\s*[:=]\s*\S+/i
for(const name of [...policies.map(n=>'iam/'+n),'template.yaml','samconfig.toml']){
  const source=read(name)
  assert.ok(!sensitive.test(source),'Review '+name)
  if(!name.endsWith('.json'))continue
  const policy=JSON.parse(source.replaceAll('ACCOUNT_ID','000000000000').replaceAll('ARTIFACT_BUCKET','test-artifacts'))
  assert.equal(policy.Version,'2012-10-17')
  assert.ok(JSON.stringify(policy).length<=6144)
  assert.ok(policy.Statement.length)
  for(const stmt of policy.Statement){
    assert.equal(stmt.Effect,'Allow')
    if(stmt.Principal){
      assert.equal(stmt.Action,'sts:AssumeRole')
      assert.equal(stmt.Principal.Service,name.includes('lambda')?'lambda.amazonaws.com':'cloudformation.amazonaws.com')
      continue
    }
    const conditions=stmt.Condition.StringEquals
    assert.equal(conditions['aws:RequestedRegion'],'ap-south-1')
    for(const action of stmt.Action){
      assert.match(action,/^[a-z0-9-]+:[A-Za-z0-9]+$/)
      const control=['cloudformation:ExecuteChangeSet','cloudformation:DeleteStack','cloudformation:DeleteChangeSet']
      if(control.includes(action))assert.equal(name,'iam/stack-reviewer-policy.json')
      if(name==='iam/stack-reviewer-policy.json'){
        assert.equal(stmt.Resource,'arn:aws:cloudformation:ap-south-1:000000000000:stack/frostroute-ai-dev/*')
        assert.equal(stmt.Condition.Bool['aws:MultiFactorAuthPresent'],'true')
        assert.match(action,/^cloudformation:(Describe|GetTemplate|List|ExecuteChangeSet|DeleteChangeSet|DeleteStack|CancelUpdateStack|ContinueUpdateRollback)/)
      }
      if(action.startsWith('iam:')){
        assert.equal(action,'iam:PassRole')
        const developer=name.includes('developer')
        assert.equal(conditions['iam:PassedToService'],developer?'cloudformation.amazonaws.com':'lambda.amazonaws.com')
        assert.equal(stmt.Resource,'arn:aws:iam::000000000000:role/FrostRoute'+(developer?'CloudFormation':'Lambda')+'Dev')
      }
      if(stmt.Resource==='*')assert.ok(['logs:DescribeLogGroups','cognito-idp:CreateUserPool','cognito-idp:DescribeUserPoolDomain'].includes(action))
    }
  }
}
const bundle=read('../.aws-sam/build/Handler/index.mjs')
assert.equal(bundle,read('../backend/artifact/index.mjs'))
for(const dependency of ['@aws-sdk/client-dynamodb','@aws-sdk/lib-dynamodb','roadNetwork.json','roads.json','allocationEngine.js','routeOptimization.js']){
  assert.ok(bundle.includes(dependency),dependency)
}
const {handler}=await import('../.aws-sam/build/Handler/index.mjs')
assert.equal((await handler({routeKey:'GET /health'})).statusCode,200)
assert.equal((await handler({routeKey:'POST /simulations'})).statusCode,401)
console.log('Offline policy, secret-pattern and SAM artifact checks passed.')