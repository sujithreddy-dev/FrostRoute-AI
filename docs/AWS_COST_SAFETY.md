# Zero-budget decision guide

**Keep VITE_APP_MODE=local for the zero-budget demonstration.** No AWS resource is necessary. An authenticated developer identity does not establish plan eligibility. The read-only plan lookup was denied during preparation. No billing permission increase is needed for the project.

## Verify before any future provisioning

1. Use an authorized existing non-root account session. Open Billing and Cost Management → Free Tier and check the plan label, remaining time and usage. Check Credits for remaining eligible credits and expiration. If inaccessible, ask the account owner to verify these fields privately. Stop if the plan, expiry, service eligibility or pricing is uncertain.
2. Check the [Free account plan rules](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) and [Free Tier offers](https://aws.amazon.com/free/) again. Eligibility depends on the account and offer. The newer Free plan ends at six months or credit exhaustion, whichever comes first. Plan expiry can cause loss of service or data. Export required reports locally first.
3. Never accept an upgrade prompt. Joining Organizations or setting up Control Tower can trigger automatic upgrade. Avoid Organizations, Identity Center setup, premium support, Marketplace, paid-only features and subscriptions. Disabled AutoPay is not a cost control.
4. Regional endpoints are documented for [API Gateway](https://docs.aws.amazon.com/general/latest/gr/apigateway.html), [Lambda](https://docs.aws.amazon.com/general/latest/gr/lambda-service.html), [DynamoDB](https://docs.aws.amazon.com/general/latest/gr/ddb.html), [Cognito](https://docs.aws.amazon.com/general/latest/gr/cognito.html), [S3](https://docs.aws.amazon.com/general/latest/gr/s3.html), [CloudWatch Logs](https://docs.aws.amazon.com/general/latest/gr/cwl_region.html) and [CloudFormation](https://docs.aws.amazon.com/general/latest/gr/cfn.html) in Mumbai. Regional availability does not guarantee this Free Plan permits each operation.

## Exposure

| Service | Potential usage or charge | Safeguard |
|---|---|---|
| HTTP API | Public health traffic, authentication attempts, calls and data transfer | 2 requests/s, burst 5 per route by default. Only health is public |
| Lambda | Invocations, 512 MB execution time, cold starts | 12 s timeout, no background polling or provisioned concurrency |
| DynamoDB | On-demand reads, strongly consistent queries, transactional writes, retries, receipts and storage | 100 read and 100 write request units/s maximum throughput settings, 24 h expiry by default. Physical TTL deletion is asynchronous |
| Cognito | Monthly active users, applicable token activity, invitations or recovery messaging | [Lite pricing](https://aws.amazon.com/cognito/pricing/), classic hosted UI, invitation-only, no SMS, no custom domain or advanced protection subscriptions |
| S3 | Artifact storage, requests, old versions, transfers | Dedicated prefix, SSE-S3 and explicit cleanup |
| CloudWatch Logs | Ingestion, storage and queries | Minimal logs, seven-day retention. Avoid unnecessary log queries |
| CloudFormation and IAM | Resources created by stacks and related service activity | No automatic execution. No extensions, macros beyond SAM or scheduled infrastructure |

Best-effort throttles, throughput settings, TTL, budgets and alerts cannot guarantee a spending cap. Alerts and usage dashboards can lag. Credits may exclude services or expire. Check costs after any future smoke test and again after [cleanup](AWS_CLEANUP.md). If zero exposure is mandatory, keep using the local application.