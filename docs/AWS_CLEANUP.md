# Rollback and cleanup after a separately approved deployment

Nothing from this preparation requires cloud cleanup. Do not run destructive actions now. A deployment reviewer or authorized administrator performs the future steps. The developer policy intentionally omits execution and deletion. Never broaden that role solely to run cleanup.

1. Return VITE_APP_MODE to local and restart Vite. Sign out of test accounts. Disable new test traffic. Export needed reports before deletion. The stack owns the table and user directory, and deletion loses those records.
2. For a proposal that has not run, open CloudFormation → Mumbai → Stacks → frostroute-ai-dev → Change sets → select the exact unexecuted proposal → Delete. Remove a REVIEW_IN_PROGRESS shell only if dedicated to this demo. Artifacts can remain even after a failed proposal.
3. For an update in progress, the reviewer can choose Stack actions → Cancel update where offered. Inspect Events. Allow automatic rollback to finish. For UPDATE_ROLLBACK_FAILED choose Stack actions → Continue update rollback after addressing the failed dependency. Avoid skipping resources. For a completed problematic update, rebuild the last approved source and use the same new review process. For a failed first creation in ROLLBACK_COMPLETE, inspect resources and delete the failed stack before retrying.
4. Record physical IDs before removal, including the API, pool, domain, client, log group and bucket prefix. The following are future PowerShell checks. The last two commands are for a separately authorized deletion only, if the named profile is explicitly authorized at that time. Otherwise the authorized reviewer uses the Console. Do not change accounts or grant yourself extra rights.

```powershell
aws cloudformation list-stack-resources --stack-name frostroute-ai-dev --profile frostroute-dev --region ap-south-1 --no-cli-pager
aws cloudformation describe-stack-events --stack-name frostroute-ai-dev --query 'StackEvents[].{Resource:LogicalResourceId,Status:ResourceStatus}' --profile frostroute-dev --region ap-south-1 --no-cli-pager
aws cloudformation delete-stack --stack-name frostroute-ai-dev --profile frostroute-dev --region ap-south-1
aws cloudformation wait stack-delete-complete --stack-name frostroute-ai-dev --profile frostroute-dev --region ap-south-1
```

5. Console equivalent: CloudFormation → Mumbai → Stacks → frostroute-ai-dev → Resources → verify names → Delete → confirm only this stack. Keep both execution roles until deletion completes. If DELETE_FAILED, read Events, resolve the permission or dependency and retry. Do not force-delete without recording retained IDs.
6. Check deleted-stack Events for DELETE_SKIPPED and DELETE_FAILED. Search by the recorded physical IDs in API Gateway → APIs, Lambda → Functions, CloudWatch → Log groups, DynamoDB → Tables and Cognito → User pools. Confirm the exact API and stage, function, /aws/lambda/frostroute-ai-dev-api group, FrostRouteSimulation table and dedicated pool are gone. For an approved orphan, first verify ownership and remove API integrations and stage with the API, then function and log group, then the disposable table. In Cognito remove the dedicated domain, app client, resource server and finally pool if retained. Never delete a shared resource.
7. S3 → approved bucket → Objects → frostroute-ai-dev/ → Show versions. Verify the exact keys and stack ownership. The bucket administrator removes only the reviewed objects, old versions and delete markers. Check incomplete multipart uploads and abort only this project's uploads. Delete an empty bucket only if it was created exclusively for this project. A future authorized bucket administrator can use the following scoped commands. The delete-object example removes only the individually verified version. For unversioned objects omit --version-id. The developer proposal policy does not grant these operations.

```powershell
aws s3api list-object-versions --bucket $env:ARTIFACT_BUCKET --prefix frostroute-ai-dev/ --profile frostroute-dev --region ap-south-1
aws s3api list-multipart-uploads --bucket $env:ARTIFACT_BUCKET --prefix frostroute-ai-dev/ --profile frostroute-dev --region ap-south-1
if ($key -like 'frostroute-ai-dev/*' -and $versionId) {
  aws s3api delete-object --bucket $env:ARTIFACT_BUCKET --key $key --version-id $versionId --profile frostroute-dev --region ap-south-1
}
```

8. IAM administrator → User groups → FrostRouteDevelopers → Permissions → detach only FrostRouteDeveloperProposalDev. Under Roles remove dedicated FrostRouteCloudFormationDev and FrostRouteLambdaDev after confirming no remaining dependencies. Under Policies check Entities attached, then delete the three project customer-managed policies only when unused. Preserve the existing developer user, sign-in policy, group and unrelated resources.
9. Recheck service usage, credits and delayed charges with the account owner. Do not change billing settings. Report any orphan or unknown charge to the owner rather than assuming stack deletion cleared all usage.