# Facts: AWS KMS across accounts + AWS CloudTrail

Source reader output for the course page build. Every quote below was copied from the live AWS page via WebFetch on 2026-11-30. Quotes are verbatim and under 30 words. Facts are plain-words summaries of those quotes only.

---

## Topic A - AWS KMS across accounts

### 1. Cross-account use needs two policies (key policy + IAM policy)

- Cross-account access to a KMS key needs permission in BOTH places: the key policy (key's account) and an IAM policy (caller's account).
  - "Cross-account access requires permission in the key policy of the KMS key and in an IAM policy in the external user's account."
  - https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html
  - read at source 2026-11-30
- Step 1, key policy, lives in the key-owning account and must name the external account (or its users/roles).
  - "The key policy for the KMS key must give the external account (or users and roles in the external account) permission to use the KMS key."
  - same URL; read at source 2026-11-30
- Step 2, IAM policies in the external account must delegate that permission to its users and roles.
  - "IAM policies in the external account must delegate the key policy permissions to its users and roles."
  - same URL; read at source 2026-11-30
- Neither policy alone is enough. The key policy sets who CAN; the IAM policy sets who DOES.
  - "The key policy determines who can have access to the KMS key. The IAM policy determines who does have access to the KMS key."
  - "Neither the key policy nor the IAM policy alone is sufficient"
  - same URL; read at source 2026-11-30
- The IAM policy cannot widen what the key policy allows.
  - "If the IAM policy lists actions that are not specified in the key policy, those permissions are not effective."
  - same URL; read at source 2026-11-30
- Alternative: share a customer managed key through AWS RAM, which creates a second key policy named AWS_RAM.
  - "AWS RAM then creates and manages a second key policy for the KMS key, named AWS_RAM."
  - same URL; read at source 2026-11-30

### 2. Key policies and the default "Enable IAM User Permissions" statement

- Every KMS key must have a key policy; it is the primary access control.
  - "You can also use IAM policies and grants to control access to the KMS key, but every KMS key must have a key policy."
  - https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html
  - read at source 2026-11-30
- IAM policies alone cannot allow access unless the key policy allows it (deny still works).
  - "Unless the key policy explicitly allows it, you cannot use IAM policies to allow access to a KMS key."
  - "Without permission from the key policy, IAM policies that allow permissions have no effect."
  - same URL; read at source 2026-11-30
- No principal, not even root, has access unless explicitly allowed.
  - "No AWS principal, including the account root user or key creator, has any permissions to a KMS key unless they are explicitly allowed"
  - same URL; read at source 2026-11-30
- The default key policy statement has Sid "Enable IAM User Permissions", principal `arn:aws:iam::111122223333:root`, Action `kms:*`, Resource `*`.
  - "\"Sid\": \"Enable IAM User Permissions\""
  - https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-default.html
  - read at source 2026-11-30
- That statement does not itself grant any IAM principal access; it lets the account delegate via IAM policies.
  - "it allows the account to use IAM policies to delegate the permissions specified in the policy statement."
  - same URL; read at source 2026-11-30
- Without it, IAM allow policies on the key do nothing.
  - "Without this permission, IAM policies that allow access to the key are ineffective, although IAM policies that deny access to the key are still effective."
  - same URL; read at source 2026-11-30

### 3. Grants

- A grant lets AWS principals use a KMS key in cryptographic operations, without editing key or IAM policies.
  - "A grant is a policy instrument that allows AWS principals or AWS service principals to use KMS keys in cryptographic operations."
  - https://docs.aws.amazon.com/kms/latest/developerguide/grants.html
  - read at source 2026-11-30
- Grants can be cross-account.
  - "Each grant allows access to exactly one KMS key. You can create a grant for a KMS key in a different AWS account."
  - same URL; read at source 2026-11-30
- The grantee principal is set with GranteePrincipal in CreateGrant and can be in another account.
  - "The grantee principal can be in the same account as the KMS key or a different account."
  - same URL; read at source 2026-11-30
- Grants only allow, never deny.
  - "A grant can allow access to a KMS key, but not deny access."
  - same URL; read at source 2026-11-30
- Eventual consistency: a new grant may take a short time to work everywhere; a grant token lets you use it at once.
  - "there might be a brief delay, before the change is available throughout AWS KMS. To use the permissions in a grant immediately, use a grant token."
  - same URL; read at source 2026-11-30
- CreateGrant is the only operation that returns a grant token.
  - "CreateGrant is the only operation that returns a grant token."
  - same URL; read at source 2026-11-30

### 4. What a cross-account principal can and cannot do

- Cross-account permission works only for: cryptographic operations, CreateGrant, DescribeKey, GetKeyRotationStatus, GetPublicKey, ListGrants, RetireGrant, RevokeGrant.
  - "Cross-account permission is effective only for the following operations:"
  - https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html
  - read at source 2026-11-30
- Other operations granted cross-account have no effect (examples: ListKeys, ScheduleKeyDeletion).
  - "If you give a user in a different account permission for other operations, those permissions have no effect."
  - same URL; read at source 2026-11-30
- The caller must use the key ARN or alias ARN; a bare key ID or alias name is assumed to be in the caller's own account.
  - "If you enter only a key ID or alias name, AWS assumes the KMS key is in your account."
  - same URL; read at source 2026-11-30
- Cross-account keys shared by key policy or grant do NOT appear in the KMS console (only RAM-shared keys do, on "Keys shared with me").
  - "KMS keys in other accounts that you have permission to use through a statement in the default key policy or through a grant don't appear in the AWS KMS console."
  - same URL; read at source 2026-11-30
- Grant operations list (the cryptographic ones) includes Decrypt, Encrypt, GenerateDataKey, GenerateDataKeyWithoutPlaintext, ReEncryptFrom, ReEncryptTo, Sign, Verify, GenerateMac, VerifyMac and others.
  - "Grants can allow only a subset of AWS KMS operations."
  - https://docs.aws.amazon.com/kms/latest/developerguide/grants.html
  - read at source 2026-11-30

### 5. S3 + KMS (SSE-KMS)

- Writing an SSE-KMS object needs kms:GenerateDataKey; reading it needs kms:Decrypt; multipart upload needs both.
  - "you need kms:GenerateDataKey permissions on the key. To download an object encrypted with an AWS KMS key, you need kms:Decrypt permissions for the key."
  - https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingKMSEncryption.html
  - read at source 2026-11-30
- Buckets default to SSE-S3 unless configured for SSE-KMS (bucket default encryption).
  - "Unless you specify otherwise, buckets use SSE-S3 by default to encrypt objects."
  - same URL; read at source 2026-11-30
- The KMS key must be in the same Region as the bucket.
  - "When you use SSE-KMS encryption with an S3 bucket, the AWS KMS keys must be in the same Region as the bucket."
  - same URL; read at source 2026-11-30
- AWS managed key (aws/s3) objects cannot be shared cross-account; use a customer managed key.
  - "Objects encrypted using SSE-KMS with AWS managed keys can't be shared cross-account."
  - same URL; read at source 2026-11-30
  - "If you want to grant cross-account access to your S3 objects, use a customer managed key."
  - same URL; read at source 2026-11-30
- If no key is given at request time or by bucket default, the uploader's own aws/s3 key is used.
  - "the AWS managed key (aws/s3) from the uploading account is used for encryption and required for decryption."
  - same URL; read at source 2026-11-30
- Use the full key ARN, because an alias resolves in the requester's account.
  - "If you use a KMS key alias instead, AWS KMS resolves the key within the requester's account."
  - same URL; read at source 2026-11-30

---

## Topic B - AWS CloudTrail

### 6. Organization trails

- An organization trail logs all events for all accounts in an AWS Organizations organization.
  - "you can create a trail that logs all events for all AWS accounts in that organization."
  - https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html
  - read at source 2026-11-30
- Only the management account or a delegated administrator account can create it.
  - "You must sign in with the management account or a delegated administrator account associated with an organization to create an organization trail."
  - same URL; read at source 2026-11-30
- It covers the management account and every member account.
  - "Organization trails log events for the management account and all member accounts in the organization."
  - same URL; read at source 2026-11-30
- Member accounts can see the trail but cannot change or delete it.
  - "users in member accounts do not have sufficient permissions to delete organization trails, turn logging on or off, change what types of events are logged"
  - same URL; read at source 2026-11-30
- Logs land in one S3 bucket, in a folder per organization ID with subfolders per account ID; by default only the management account can read that bucket.
  - "by default, only the management account has access to the Amazon S3 bucket for the trail, and the logs contained within it."
  - same URL; read at source 2026-11-30
- Event history in each account only shows that account's own last 90 days of management events.
  - "Event history shows the last 90 days of management events for the management account."
  - same URL; read at source 2026-11-30
- Log files from multiple accounts can be delivered to a bucket owned by a different account (for example a central logging account), with a cross-account bucket policy.
  - "You can have CloudTrail deliver log files from multiple AWS accounts into a single Amazon S3 bucket."
  - https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-receive-logs-from-multiple-accounts.html
  - read at source 2026-11-30

### 7. Cross-account events: who sees what (AssumeRole)

- A cross-account AssumeRole is logged in BOTH the calling account and the account that owns the role.
  - "That operation is logged in the calling account and the account where the AWS STS operation is performed."
  - https://docs.aws.amazon.com/IAM/latest/UserGuide/cloudtrail-integration.html
  - read at source 2026-11-30
- Later API calls made with the role's credentials happen in the assumed role's account.
  - "Then the principal then uses the role to perform other API calls in the assumed role's account."
  - same URL; read at source 2026-11-30 (sic, "Then the principal then" is AWS's wording)
- What each account sees (table on same page, row "IAM user / AssumeRole"): caller's account sees the IAM user identity; role's account sees account number and principal ID; subsequent calls show role identity only.
  - "Account number and principal ID (if a user), or AWS service principal"
  - same URL; read at source 2026-11-30
- In AWS's worked example, the caller's record has userIdentity type "IAMUser" with the user ARN; the role account's record has userIdentity type "AWSAccount" with only principalId and accountId. Both records carry the same sharedEventID.
  - "\"sharedEventID\": \"bEXAMPLE-efea-4a70-b951-19a88EXAMPLE\","
  - same URL; read at source 2026-11-30
- Denied cross-account role assumptions are NOT logged in the target account.
  - "CloudTrail does not log denied AWS STS requests in the target account for cross-account role assumptions"
  - same URL; read at source 2026-11-30

### 8. Management events vs data events (S3)

- Trails log management events by default, and do not log data events by default.
  - "By default, trails and event data stores log management events and don't include data or Insights events."
  - https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-management-events-with-cloudtrail.html
  - read at source 2026-11-30
  - "By default, trails and event data stores do not log data events."
  - https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html
  - read at source 2026-11-30
- S3 GetObject and PutObject are data events.
  - "Amazon S3 object-level API activity (for example, GetObject, DeleteObject, and PutObject API operations) on objects in S3 buckets."
  - same data events URL; read at source 2026-11-30
- Event history supports only management events (so S3 object reads/writes never show there).
  - "The CloudTrail Event history feature supports only management events."
  - management events URL; read at source 2026-11-30
- Cross-account S3 data event: both the API caller and the bucket/object owner can receive it, if each has a trail that logs data events for that object.
  - "Generally, both API callers and resource owners can receive events."
  - data events URL; read at source 2026-11-30
- The object owner's trail logs other accounts' calls on its objects.
  - "Because you own the object, your trail also logs events when other accounts call the object."
  - data events URL; read at source 2026-11-30
- A trail watching someone else's object logs only calls made from its own account.
  - "Your trail doesn't log events that occur in other accounts."
  - data events URL; read at source 2026-11-30
- When both log it, CloudTrail charges for two copies.
  - "CloudTrail charges for two copies of the data event."
  - data events URL; read at source 2026-11-30
- If a cross-account S3 caller gets AccessDenied only for its own account, the caller's record has the bucket owner account ID removed; the owner still gets the full event.
  - "The owner of the resource on which the API call was made still receives the full event."
  - https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-receive-logs-from-multiple-accounts.html
  - read at source 2026-11-30

### 9. KMS calls in CloudTrail

- CloudTrail logs all KMS operations, including cryptographic ones like GenerateDataKey and Decrypt.
  - "CloudTrail logs all AWS KMS operations, including read-only operations"
  - https://docs.aws.amazon.com/kms/latest/developerguide/logging-using-cloudtrail.html
  - read at source 2026-11-30
- Cross-account KMS operations are logged in BOTH the caller's account and the key owner's account; access-denied cross-account requests only in the caller's.
  - "Cross-account operations on KMS keys are logged in both the caller account and the KMS key owner account."
  - "cross-account AWS KMS requests that are rejected because access is denied are logged only in the caller's account."
  - same URL; read at source 2026-11-30
  - Also on key-policy-modifying-external-accounts.html: "Operations that use KMS keys in other accounts are logged in both the caller's account and the KMS key owner account."
- KMS events are management events; Encrypt, Decrypt, GenerateDataKey are logged as Read events and are over 99% of KMS volume. Trails can exclude all KMS events.
  - "AWS KMS actions such as Encrypt, Decrypt, and GenerateDataKey typically generate a large volume (more than 99%) of events."
  - https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-management-events-with-cloudtrail.html
  - read at source 2026-11-30
  - "Because AWS KMS events are treated as management events"
  - same URL; read at source 2026-11-30
- KMS event source string is kms.amazonaws.com.
  - "Event source (EventSource) | kms.amazonaws.com"
  - https://docs.aws.amazon.com/kms/latest/developerguide/logging-using-cloudtrail.html
  - read at source 2026-11-30

### 10. Exact eventName strings

- `AssumeRole` (eventSource `sts.amazonaws.com`): seen as "\"eventName\": \"AssumeRole\"" in the cross-account example. https://docs.aws.amazon.com/IAM/latest/UserGuide/cloudtrail-integration.html - read at source 2026-11-30
- `GetObject`, `PutObject` (S3 data events): named as API operations on the data events page. https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html - read at source 2026-11-30
- `Decrypt`, `GenerateDataKey` (KMS, eventSource `kms.amazonaws.com`): named as logged operations with their own log-entry pages (ct-decrypt, ct-generatedatakey). https://docs.aws.amazon.com/kms/latest/developerguide/logging-using-cloudtrail.html - read at source 2026-11-30
- Note: I did not open the individual ct-decrypt / ct-generatedatakey JSON example pages, nor an S3 GetObject JSON record; the strings are confirmed as operation names, not from a printed `"eventName":` line (except AssumeRole).

---

## Not found / could not verify

- The exact sentence "Every KMS key must have exactly one key policy" was NOT found on the current key-policies.html. Current wording is "every KMS key must have a key policy". Also, a key shared via AWS RAM gets a second key policy named AWS_RAM, so "exactly one" is no longer accurate. Do not quote it.
- No page read states that a member account's own trail cannot be deleted by the member; only the organization trail is protected.
- Did not find a statement that the organization trail bucket "must" or "should" be in a separate log archive account; the docs only show it can be in another account (multi-account delivery page). "Log archive account" is not AWS wording from these pages.
- Did not verify a printed `"eventName": "GetObject"` / `"PutObject"` / `"Decrypt"` / `"GenerateDataKey"` JSON line (see note in 10).
