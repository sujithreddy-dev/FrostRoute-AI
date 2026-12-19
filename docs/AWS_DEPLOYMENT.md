# FrostRoute AI deployment runbook

**Status: local preparation only.** No stack, change set, pool, account upgrade, bucket or hosted endpoint was created. Keep the local demo available. Read [cost safety](AWS_COST_SAFETY.md) and [permission setup](AWS_PERMISSIONS.md) first. Future infrastructure actions below need separate authorization.

Start with the [manual AWS setup guide](AWS_MANUAL_SETUP.md). For the static demo, follow the [Vercel guide](VERCEL_DEMO.md).

## Local verification

Use Windows PowerShell at the repository root with Node 22.17+, npm, AWS CLI v2 and SAM CLI. Keep the existing named session. Do not initiate login automatically or use root. The identity check prints only a boolean. Stop on failure or an unexpected identity.

```powershell
$env:AWS_PROFILE='frostroute-dev'
$env:AWS_DEFAULT_REGION='ap-south-1'
$env:SAM_CLI_TELEMETRY='0'
aws --version --profile frostroute-dev --region ap-south-1
sam --version
aws configure get region --profile frostroute-dev --region ap-south-1
$arn = aws sts get-caller-identity --profile frostroute-dev --region ap-south-1 --query Arn --output text --no-cli-pager
if ($LASTEXITCODE -or $arn -cnotmatch '^arn:aws:iam::[0-9]{12}:user/(.*/)?frostroute-developer$') { throw 'Unverified identity' }
Set-Location frontend
npm.cmd ci
node --test tests/*.test.js
npm.cmd run build
Set-Location ../backend
npm.cmd ci
npm.cmd test
npm.cmd run build
Set-Location ..
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1 --profile frostroute-dev
sam build --template-file infrastructure/template.yaml --region ap-south-1 --profile frostroute-dev
node infrastructure/check.mjs
```

Check exit status after each step. For a corporate or local issuer error use a trusted administrator-approved CA bundle with AWS_CA_BUNDLE and REQUESTS_CA_BUNDLE for that process. Keep verification enabled. The backend build packs the SDK, graph and shared logic into one ESM file. SAM copies the artifact, so its notice about an absent package.json is expected. The offline checker confirms byte equality, bundled modules, health and unauthorized responses. Rebuild both artifacts after code changes.

## Resource inventory

- One Mumbai CloudFormation stack frostroute-ai-dev, SAM transform, one HTTP API with a default stage, 13 routes, API integrations, gateway invocation permissions, JWT authorizer and single-origin CORS.
- One frostroute-ai-dev-api Lambda, Node.js 22, plus /aws/lambda/frostroute-ai-dev-api log group. Check [runtime support](https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html) before deployment.
- FrostRouteSimulation on-demand table with pk/sk, expiry and throughput settings. See [storage design](AWS_SETUP.md).
- Cognito Lite user pool frostroute-ai-dev-users, public client, resource server frostroute with scope simulate, and a Cognito-owned domain using classic hosted UI. No public sign-up, client secret, identity pool, SMS, paid custom domain, hosted frontend, alarms, background jobs or Bedrock.
- External prerequisites managed separately by the administrator: private artifact bucket/prefix, two IAM roles and three restricted permission policies. No stack-created roles. Only the approved origin is allowed. The stack has no broad AWS write endpoint.

## Future proposal only

**Do not run this section during preparation.** The following command uploads artifacts and creates a real change set even with no execution. First verify account plan and region, get explicit permission, complete IAM setup, recheck the developer identity and build locally. Keep the approved bucket name in the local ARTIFACT_BUCKET environment variable. Set the exact reviewed browser origin, including port. Use HTTPS outside localhost. Never use a trailing slash.

```powershell
if (!$env:ARTIFACT_BUCKET) { throw 'Approved private bucket required' }
$account = aws sts get-caller-identity --query Account --output text --profile frostroute-dev --region ap-south-1 --no-cli-pager
if ($LASTEXITCODE -or $account -notmatch '^[0-9]{12}$') { throw 'Verify developer account' }
$role = "arn:aws:iam::${account}:role/FrostRouteCloudFormationDev"
sam deploy --template-file .aws-sam/build/template.yaml --stack-name frostroute-ai-dev --profile frostroute-dev --region ap-south-1 --role-arn $role --s3-bucket $env:ARTIFACT_BUCKET --s3-prefix frostroute-ai-dev --parameter-overrides "AllowedOrigin=http://localhost:5173" --no-execute-changeset
```

No managed artifact bucket is requested. An authorized reviewer separately inspects CloudFormation → Mumbai → Stacks → frostroute-ai-dev → Change sets → proposed change → Changes and Template. Verify artifact integrity, exact service role, app origin, tags, policy scope, stack resources and absence of replacements, unrelated services and new IAM grants. Stop on any uncertainty. Only that reviewer may choose Execute after a new approval. Default rollback stays enabled.

## Future verification and sign-in

Only after an authorized deployment, get the public outputs. These HTTP checks can consume requests. Do not paste tokens into commands or logs.

```powershell
$out = aws cloudformation describe-stacks --stack-name frostroute-ai-dev --query 'Stacks[0].Outputs' --output json --region ap-south-1 --profile frostroute-dev --no-cli-pager | ConvertFrom-Json
$base = ($out | Where-Object OutputKey -eq ApiBaseUrl).OutputValue
if ($base -notmatch '^https://[a-z0-9]+\.execute-api\.ap-south-1\.amazonaws\.com$') { throw 'Unexpected API URL' }
(Invoke-WebRequest -UseBasicParsing -Uri "$base/health").StatusCode
try { (Invoke-WebRequest -UseBasicParsing -Method Post -Uri "$base/simulations" -ContentType 'application/json' -Body '{}').StatusCode } catch { [int]$_.Exception.Response.StatusCode }
```

Expect 200 and 401 respectively. Obtain ApiId, Region, TableName, UserPoolId, ClientId, LoginBaseUrl and TokenIssuer from stack Outputs. The administrator verifies Cognito → User pools → frostroute-ai-dev-users → App clients → frostroute-ai-dev-browser → Login pages. Check code-only flow, scopes openid and frostroute/simulate, callback ORIGIN/auth/callback and sign-out ORIGIN/. Verify sign-up disabled, email sign-in, minimum 14 characters with all four character classes, admin-only recovery and no SMS. No manual app client creation is necessary.

If invitations are approved, the authorized pool administrator uses User management → Users → Create user → email only. Use a private, controlled invitation workflow with a one-day temporary password. Avoid SMS and unsolicited invitations. Do not share sign-in information with the project or put user records in source control.

Copy frontend/.env.example to frontend/.env.local only if absent. Fill VITE_APP_MODE=cloud, VITE_AWS_REGION=ap-south-1, VITE_API_BASE_URL from ApiBaseUrl, VITE_COGNITO_USER_POOL_ID from UserPoolId, VITE_COGNITO_CLIENT_ID from ClientId and VITE_COGNITO_DOMAIN from LoginBaseUrl including https://. Never configure secrets in VITE variables. Restart Vite with the approved port. Serve SPA fallback for /auth/callback and /cloud, disable query-string logging on the callback and set Referrer-Policy to no-referrer.

Open /cloud → Sign in with Cognito. The [authorization code and PKCE flow](https://docs.aws.amazon.com/cognito/latest/developerguide/authorization-endpoint.html) uses a temporary state/verifier in session storage and clears the callback URL. Tokens stay in memory. Gateway checks JWT signature, issuer, client audience and scope. Lambda verifies the gateway claims including access token use and ownership. New server simulation creates an independent record. Save checkpoint advances the selected server clock. Restore retrieves its saved data. Keep the simulation ID privately for later restore. There is no frame sync or upload of the local dashboard. Sign in again after expiry or refresh. [Sign out](https://docs.aws.amazon.com/cognito/latest/developerguide/logout-endpoint.html) clears memory, attempts revocation and exits the hosted session. Previously issued access tokens can remain usable until expiry (10 minutes).

Verify a second invited subject cannot restore or modify the first session. Check stale and duplicate saves, untrusted origins, no sensitive log data, expiration, throttling and estimated consumption. Keep local mode if any gate fails. See [rollback and cleanup](AWS_CLEANUP.md).