# Sujith's AWS decision and setup checklist

**For a strictly zero-rupee budget, stop at step 1.** Use the [static demo](VERCEL_DEMO.md) and leave AWS unprovisioned. The remaining steps are for a separately approved future AWS deployment. They describe the console, and have not been executed.

## 1. Verify plan and identity privately

- The named profile frostroute-dev was verified as the IAM user frostroute-developer. Region ap-south-1 is Asia Pacific (Mumbai). A successful login says nothing about deployment access. The attached group policy list could not be confirmed.
- The AWS Free Tier account plan call returned AccessDenied on **freetier:GetAccountPlanState**. This is the [single read action](https://docs.aws.amazon.com/service-authorization/latest/reference/list_freetier.html) for the lookup. AWS lists no resource type for it. An authorized owner can check it privately without giving the developer any billing access. This permission is intentionally absent from the deployment policies. Do not request a general billing grant.
- Non-root account owner with existing access → Billing and Cost Management → Free Tier → read plan and expiry. Check Credits → remaining eligible balance and expiration. Review Bills → current month → charges by service and region. An INR 0.00 balance, INR 0.16 monthly forecast and earlier USD 100 credit display do not establish plan type or a spending ceiling. Never accept an upgrade, join Organizations or rely on disabled payment automation. If uncertain, stop. See [cost controls](AWS_COST_SAFETY.md).

## 2. Inventory the gaps without granting anything

An existing authorized non-root IAM administrator should inspect IAM → Users → frostroute-developer → Groups and Permissions, IAM → User groups → FrostRouteDevelopers → Permissions, and any permissions boundary. The reported SignInLocalDevelopmentAccess enables sign-in. It is insufficient on its own for this deployment. No effective deployment permissions have been verified. The JSON files specify the proposed actions, not evidence of live grants.

| Who | Required capability | Permission file in infrastructure/iam |
|---|---|---|
| Developer group | Read this stack, upload and read its S3 artifacts, propose SAM change sets, pass only FrostRouteCloudFormationDev to CloudFormation | [developer-deployment-policy.json](../infrastructure/iam/developer-deployment-policy.json) |
| CloudFormation role | Read artifacts, manage named function, HTTP API, stage, pool, client, domain, scope, table, TTL and log group, pass only FrostRouteLambdaDev to Lambda | [cloudformation-execution-policy.json](../infrastructure/iam/cloudformation-execution-policy.json) |
| Lambda role | GetItem, Query and PutItem on FrostRouteSimulation plus create streams and write logs in its own group | [lambda-execution-policy.json](../infrastructure/iam/lambda-execution-policy.json) |
| Independent MFA reviewer | Read and approve or discard this stack's change sets, cancel updates, continue rollback or delete only this stack | [stack-reviewer-policy.json](../infrastructure/iam/stack-reviewer-policy.json) |

Only existing authorized administrators may bootstrap IAM, the artifact bucket, invite demo users and remove leftover artifacts. No deployment policy includes these administrative powers. The reviewer must be a different identity from the developer. Check that neither user inherits contrary rights through other groups. No admin policies, root login, permanent keys or Identity Center setup are required.

## 3. Reserve private artifact storage (future administrator only)

1. Select Asia Pacific (Mumbai) in the region selector. S3 → General purpose buckets. Prefer a dedicated approved private bucket already in ap-south-1. Otherwise choose Create bucket only after authorization.
2. Select General purpose. Use a globally unique name such as frostroute-ai-dev-artifacts- followed by a private unique suffix. Set Object Ownership to Bucket owner enforced (ACLs disabled). Leave all four Block Public Access boxes checked. Leave versioning disabled for this short demo unless the owner requires it. Default encryption → SSE-S3. No website hosting, replication, transfer acceleration or paid extras.
3. After approval choose Create bucket. Verify Permissions → Block public access is On and Bucket policy has no public grants. Use only frostroute-ai-dev/ for SAM objects. SAM will create object keys under that prefix. No folder creation is needed. The bucket is separate from the public frontend.
4. In private copies outside Git replace ACCOUNT_ID in the JSON templates with the intended 12-digit account ID and ARTIFACT_BUCKET with the bare bucket name. Keep role names, path /, table, stage and region unchanged. Never paste credentials.

## 4. Prepare the four permission policies

IAM → Policies → Create policy → JSON. Replace the editor contents with one substituted permission document from the table. Choose Next, resolve validation findings, then enter the following names and choose Create policy only after the approval gate. Repeat for all four.

| File | Policy name |
|---|---|
| lambda-execution-policy.json | FrostRouteLambdaPermissionsDev |
| cloudformation-execution-policy.json | FrostRouteCloudFormationPermissionsDev |
| developer-deployment-policy.json | FrostRouteDeveloperProposalDev |
| stack-reviewer-policy.json | FrostRouteStackReviewDev |

## 5. Create roles and separate the humans

1. IAM → Roles → Create role → Custom trust policy. Paste [lambda-trust-policy.json](../infrastructure/iam/lambda-trust-policy.json). Next → Customer managed → check only FrostRouteLambdaPermissionsDev → Next → Role name FrostRouteLambdaDev. Confirm the principal is lambda.amazonaws.com and path is /. Review → Create role.
2. Repeat with [cloudformation-trust-policy.json](../infrastructure/iam/cloudformation-trust-policy.json), FrostRouteCloudFormationPermissionsDev and role name FrostRouteCloudFormationDev. Confirm cloudformation.amazonaws.com is the trusted principal.
3. IAM → User groups → FrostRouteDevelopers → Users. Verify membership. Permissions → Add permissions → Attach policies → FrostRouteDeveloperProposalDev → Attach policies. Preserve the existing sign-in policy. If membership is broader than intended, use a dedicated project proposer group.
4. IAM → User groups → Create group → FrostRouteReviewers. Add only an approved independent reviewer with an existing IAM console MFA session. Select FrostRouteStackReviewDev → Create group. Do not give either execution role to a person. The review policy requires an MFA-authenticated session. IAM → Users → reviewer → Security credentials → Multi-factor authentication shows enrollment. Do not remove the MFA condition if sign-in does not provide it.

## 6. Application infrastructure and controlled execution

The [deployment runbook](AWS_DEPLOYMENT.md) contains local checks and the future proposal-only command. Review the exact account, region, artifact hash, service role and origin first. Creating a proposal uploads objects and creates a change set, so leave that command unexecuted for now. Avoid automatic artifact bucket creation.

| SAM option | Intended value |
|---|---|
| Stack and Name | frostroute-ai-dev |
| TableName | FrostRouteSimulation |
| AllowedOrigin | http://localhost:5173 for private testing, or one reviewed HTTPS origin without a trailing slash for a separate future cloud frontend |
| SessionSeconds / LogDays | 86400 / 7 |
| Memory / TimeoutSeconds | 512 MB / 12 s |
| Rate / Burst | 2 / 5 per route |
| DynamoDB maximum read / write request units per second | 100 / 100 |

The template provisions Cognito Lite with email sign-in, invitation-only users, a public client with no secret, classic hosted UI, authorization code with PKCE and scope frostroute/simulate. SAM wires issuer and client ID into the gateway and Lambda. GET /health alone is public. The 12 other operations require the scoped access token and enforce ownership. The runtime logs request ID and status only. Cloud settings belong to a separate future build. The static build cannot connect to the cloud.

**Reviewer approval:** sign in to the MFA-protected console. CloudFormation → Mumbai → Stacks → frostroute-ai-dev → Change sets → exact proposed change → inspect Changes, Template and execution role. For a restricted reviewer use the direct stack/change-set console link from the authorized owner if listing all stacks is blocked. Verify physical names, no unapproved IAM or replacements, the intended role and exact build. Have the bucket owner freeze changes under the reviewed prefix until execution completes. Discard a questionable proposal with Delete change set. With independent approval only, select Execute change set → leave rollback enabled → confirm. Watch Events to CREATE_COMPLETE or UPDATE_COMPLETE. No one should use the developer profile to execute.

**Reviewer deletion:** export needed reports first. CloudFormation → Mumbai → the same stack → Resources → record IDs → Delete → confirm the exact stack. Use the stack's existing service role. Wait for DELETE_COMPLETE. Do not select force deletion. Keep both roles until complete. For DELETE_FAILED review Events before retrying. Follow [cleanup](AWS_CLEANUP.md) for S3 objects, retained resources, dedicated IAM policies and delayed usage checks. Removing the stack alone leaves external IAM and artifact storage behind.

## 7. Remaining uncertainties

Account restrictions, effective group permissions, bucket policies, domain availability and IAM condition behavior cannot be certified locally. Generated API and pool IDs require constrained wildcard permissions during bootstrap. Check [IAM review boundaries](AWS_PERMISSIONS.md) before approval. A denied call should be diagnosed by action and ARN without expanding global access. Only an authorized live test could validate the complete permission set.