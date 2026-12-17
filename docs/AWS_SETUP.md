# FrostRoute AWS preparation

This repository contains local preparation only. No stack, endpoint or identity provider is provisioned. The default frontend keeps simulation state and animation in the browser.

## Layout

- `shared/` contains the ESM algorithms, risk and journey calculations, shift and disruption transitions, and the static road extracts. See [map attribution](../frontend/MAP_SOURCES.md).
- `backend/src/lambda.js` connects the HTTP API v2 handler in `api.js` to the SDK v3 adapter in `dynamodb.js`. A single Lambda routes the 13 operations to keep the deployment small.
- `simulation.js` hydrates the static graph, validates changes and projects checkpoints. `repository.js` implements record encoding, transaction sizing and a test adapter. `validation.js` handles input and error boundaries.
- `infrastructure/template.yaml` defines the HTTP API, Node.js 22 Lambda, Cognito resources, external role reference, log group and on-demand DynamoDB table. `samconfig.toml` selects ap-south-1. See [API documentation](API_DOCUMENTATION.md).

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
cd ..
sam validate --lint --template-file infrastructure/template.yaml --region ap-south-1 --profile frostroute-dev
sam build --template-file infrastructure/template.yaml --region ap-south-1 --profile frostroute-dev
node infrastructure/check.mjs
```

The backend build bundles the ESM handler, AWS SDK, shared modules and both JSON extracts into `backend/artifact/index.mjs`. Rebuild before packaging after any shared change. The artifact is ignored by Git. Never point CodeUri at the repository root.

## Session storage

The partition key is SIM# followed by the simulation ID and a hash of the validated issuer and subject. Sort keys beginning with S# cover metadata, one item per vehicle, stable pages of 20 packages, warehouses, active incidents (including closures), analytics and the last ten results of each optimization type. R# keys store request receipts. Queries select one owner and simulation, exclude receipts and paginate. A strongly consistent metadata read on each side detects changes during restoration.

The server reconstructs static route geometry by fleet order. Preserve that ordering and the dataset for a release, or expire sessions before incompatible changes. The PUT operation advances the authoritative simulation to a requested checkpoint. The UI still renders intermediate movement locally. There is no scheduled polling.

A transaction writes changed records, a version-guarded metadata item and a unique receipt. Creation requires absent keys. The adapter caps operations at 100 items and uses conservative serialized budgets of 380,000 bytes per item and 3,500,000 bytes per transaction. The API also bounds session demand and allocation sizes. See [DynamoDB constraints](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Constraints.html). One fixed expiration applies to all records. The API rejects expired sessions even while physical TTL cleanup is pending.

## Security and configuration

The SAM template prepares a Cognito Lite pool, public code-flow client and JWT authorizer. The API uses the frostroute/simulate scope. Cloud sessions are optional and independent of the local Zustand demo. Keep VITE_APP_MODE=local until separately approved. No AWS credentials belong in React.

- [Deployment and public configuration](AWS_DEPLOYMENT.md)
- [Role separation and IAM console steps](AWS_PERMISSIONS.md)
- [Plan and cost review](AWS_COST_SAFETY.md)
- [Rollback and cleanup](AWS_CLEANUP.md)

For local SAM verification use the named profile and region in the deployment guide. The developer can propose a change set only after permission setup. Execution requires an independent review.