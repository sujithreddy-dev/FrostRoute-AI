import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const files=readdirSync('dist',{recursive:true,withFileTypes:true})
const scripts=[]
for(const file of files.filter(f=>f.isFile())){
  const path=join(file.parentPath,file.name)
  assert.ok(!/(^\.env|\.(map|pem|key|p12|pfx)$)/i.test(file.name),'Unexpected public artifact: '+path)
  const source=readFileSync(path,'utf8')
  for(const pattern of [
    /(?:AKIA|ASIA)[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /(?:aws_secret_access_key|aws_session_token|client_secret)\s*["']?\s*[:=]\s*["'][^"']{6}/i,
    /eyJ[\w-]{15,}\.[\w-]{12,}\.[\w-]{10,}/,
    /execute-api\.[a-z0-9-]+\.amazonaws\.com|amazoncognito\.com|\/oauth2\/authorize/,
    /https?:\/\/(?:localhost|127\.0\.0\.1):\d+\/(?:api|simulations)/,
    /FROST_DEMO_SECRET_CANARY/
  ])assert.ok(!pattern.test(source),'Review public bundle: '+path)
  if(path.endsWith('.js'))scripts.push(path)
}
assert.ok(scripts.some(f=>f.includes('routeWorker-')),'Missing routing worker')
assert.ok(scripts.some(f=>f.includes('pdfReport-')),'Missing PDF chunk')
console.log('Static demo checks passed for',scripts.length,'JavaScript files.')
