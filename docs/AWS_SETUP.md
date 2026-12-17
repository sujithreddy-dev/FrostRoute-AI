# FrostRoute AWS preparation

This repository contains local preparation only. No stack, endpoint or identity provider is provisioned. The default frontend keeps simulation state and animation in the browser.

## Layout

- `shared/` contains the ESM algorithms, risk and journey calculations, shift and disruption transitions, and the static road extracts. See [map attribution](../frontend/MAP_SOURCES.md).
- `backend/src/lambda.js` connects the HTTP API v2 handler in `api.js` to the SDK v3 adapter in `dynamodb.js`. A single Lambda routes the 13 operations to keep the deployment small.
- `simulation.js` hydrates the static graph, validates changes and projects checkpoints. `repository.js` implements record encoding, transaction sizing and a test adapter. `validation.js` handles input and error boundaries.
- `infrastructure/template.yaml` defines the HTTP API, Node.js 22 Lambda, execution role, log group and on-demand DynamoDB table. `samconfig.toml` selects ap-south-1. See [API documentation](API_DOCUMENTATION.md).

## Offline verification

Use Node 22.17 or later in the Node 22 line and npm. Dependency installation requires package registry access. The tests need neither AWS credentials nor Docker. Run from the repository root.

```sh
cd backend
npm ci
npm test
npm run build
cd ../frontend
npm ci
node --test tests/*.test.js
npm run build
cd ../infrastructure
cfn-lint -r ap-south-1 -t template.yaml
```

The backend build bundles the ESM handler, AWS SDK, shared modules and both JSON extracts into `backend/artifact/index.mjs`. Rebuild before packaging after any shared change. The artifact is ignored by Git. Never point CodeUri at the repository root.

## Session storage

The partition key is SIM# followed by the simulation ID and a hash of the validated issuer and subject. Sort keys beginning with S# cover metadata, one item per vehicle, stable pages of 20 packages, warehouses, active incidents (including closures), analytics and the last ten results of each optimization type. R# keys store request receipts. Queries select one owner and simulation, exclude receipts and paginate. A strongly consistent metadata read on each side detects changes during restoration.

The server reconstructs static route geometry by fleet order. Preserve that ordering and the dataset for a release, or expire sessions before incompatible changes. The PUT operation advances the authoritative simulation to a requested checkpoint. The UI still renders intermediate movement locally. There is no scheduled polling.

A transaction writes changed records, a version-guarded metadata item and a unique receipt. Creation requires absent keys. The adapter caps operations at 100 items and uses conservative serialized budgets of 380,000 bytes per item and 3,500,000 bytes per transaction. The API also bounds session demand and allocation sizes. See [DynamoDB constraints](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Constraints.html). One fixed expiration applies to all records. The API rejects expired sessions even while physical TTL cleanup is pending.

## Security and configuration

Use an existing trusted JWT issuer and audience. The HTTP API requires the frostroute.simulate scope except for health. Lambda checks forwarded identity and scope again. Only grant invocation through the configured gateway. Never expose a Lambda function URL or grant clients direct invocation or DynamoDB access. Guest demos require a trusted issuer assigning distinct, short-lived guest subjects. Do not use one shared guest token. This project does not issue tokens. See [JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html).

The execution role permits GetItem, Query and PutItem on this table and log stream creation and writes in its log group. All transaction actions are Put operations. Application logs contain only the gateway request ID and response status. Keep request body and token logging disabled.

- Set deployment parameters Name, TableName, Issuer, Audience and AllowedOrigin. Use one exact HTTPS origin, without a trailing slash. Localhost with an explicit port is supported for development. Map the deployment environment variable ALLOWED_ORIGIN to AllowedOrigin. Changing Lambda variables alone does not change Gateway CORS.
- SAM injects TABLE_NAME, SESSION_TTL_SECONDS and ALLOWED_ORIGIN. Default TTL is 86,400 seconds. The SDK obtains its region and role automatically in Lambda. No credentials belong in environment examples.
- The frontend defaults to VITE_EXECUTION_MODE=local. Future cloud client configuration requires VITE_EXECUTION_MODE=cloud and VITE_API_BASE_URL using the HTTPS stack output. This prepares Axios only. Wiring authenticated requests, token refresh and UI reconciliation is future work. Never use VITE_ variables for secrets.

## Future deployment checklist

Only after separate authorization and cost review, use AWS CLI v2 and SAM CLI with an approved deployment role. Verify the runtime against [Lambda support dates](https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html). Review the target account and region, permissions, provider scope, exact frontend origin, artifact bucket and spending alerts. Configure ALLOWED_ORIGIN, JWT_ISSUER and JWT_AUDIENCE in the deployment environment. From infrastructure after building the backend, the future PowerShell steps are:

```powershell
sam validate --lint --template-file template.yaml --region ap-south-1
sam build --template-file template.yaml
sam deploy --guided --region ap-south-1 --confirm-changeset --parameter-overrides "AllowedOrigin=$env:ALLOWED_ORIGIN" "Issuer=$env:JWT_ISSUER" "Audience=$env:JWT_AUDIENCE"
```

Inspect the change set before approving. Use unique names per stack. Outputs include ApiBaseUrl, ApiId, TableName and Region. Test guest isolation, token expiry, CORS, real conditional transactions, retry behavior and logging in a restricted environment before enabling cloud integration.

## Costs and cleanup

Gateway requests, Lambda compute, transactional writes, strongly consistent reads, storage, artifact uploads, logs and data transfer may consume credits or incur charges. Defaults are 512 MB, 12 seconds, two requests per second with burst five, seven-day log retention and no provisioned concurrency. Rate limits are aggregate best-effort controls. Configure per-user quotas at the issuer and review budget alerts before broader access. No VPC, EC2, NAT, RDS or background workers are required.

After an authorized demo, export any required checkpoints, then use `sam delete --stack-name frostroute-demo --region ap-south-1` for the intended stack only. This can delete all session data. Check CloudFormation events, retained log groups, table and packaging objects. Remove only dedicated artifacts and revoke demo access. Keep shared identity infrastructure and shared buckets intact.
