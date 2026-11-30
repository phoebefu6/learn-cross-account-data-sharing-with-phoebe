# Verified facts - cross-account access (IAM + S3)
Source reader output for the learn-cross-account-data-sharing course build.
Every quote below was read on the live AWS page on 2026-11-30 (WebFetch). Quotes are verbatim and under 30 words.
Terms: AWS calls the account holding the principal the "trusted" account, and the account holding the resource the "trusting" account.

## 1. Cross-account policy evaluation logic
URL: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html
- Cross-account access needs two policies: a resource-based policy on the shared resource and an identity-based policy on the caller.
  "To allow cross-account access, you attach a resource-based policy to the resource that you want to share. You must also attach an identity-based policy to the identity..."
  URL above - read at source 2026-11-30
- Naming of the two sides.
  "the account where the principal exists is called the *trusted* account. The account where the resource exists is the *trusting* account."
  URL above - read at source 2026-11-30
- AWS runs two evaluations, one per account, and both must say Allow.
  "AWS evaluates the request in the trusting account and the trusted account. ... The request is allowed only if both evaluations return a decision of `Allow`."
  URL above - read at source 2026-11-30
- Trusted side checks the identity-based policy plus anything that limits it; trusting side checks the resource-based policy plus anything that limits it.
  "The requesting principal exists in the trusted account (`AccountA`). When AWS evaluates this account, it checks the identity-based policy and any policies that can limit an identity-based policy."
  URL above - read at source 2026-11-30
- Explicit deny in either account ends it (worked example: the Demo role's own DenyS3Logs statement blocks the write even though the request is cross-account).
  "Because the request is explicitly denied within one of the accounts, the final decision is to deny the request."
  URL above - read at source 2026-11-30
- SCPs, RCPs and RAM policy fragments can also change the outcome.
  "Other services can affect the policy evaluation logic. For example, AWS Organizations supports service control policies and resource control policies..."
  URL above - read at source 2026-11-30

## 2. Policy evaluation logic (single account, order of evaluation)
URLs: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html and https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html
- Default is implicit deny (root user is the stated exception).
  "By default, all requests are implicitly denied with the exception of the AWS account root user, which has full access."
  https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html - read at source 2026-11-30
- Explicit deny beats explicit allow.
  "An explicit deny overrides an explicit allow."
  same URL - read at source 2026-11-30
- Step 1 is deny evaluation across every policy type; one matching Deny is final.
  "If the enforcement code finds even one explicit deny that applies, the enforcement code returns a final decision of **Deny**."
  same URL - read at source 2026-11-30
- The page lists the steps in this order: Deny evaluation, AWS Organizations RCPs, AWS Organizations SCPs, Resource-based policies, Identity-based policies, IAM permissions boundaries, Session policies. (Order read from the section headings on the page; no single sentence states it.)
  same URL - read at source 2026-11-30
- RCPs apply to resources, SCPs apply to principals.
  "RCPs apply to resources of the account where the RCPs are attached." / "SCPs apply to principals of the account where the SCPs are attached."
  same URL - read at source 2026-11-30
- Same-account exception: within one account, an Allow in either identity-based or resource-based policy is usually enough (union). This is what changes when you go cross-account, where both are required.
  "If an action is allowed by an identity-based policy, a resource-based policy, or both, then AWS allows the action."
  https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html - read at source 2026-11-30
- Same-account, the union rule has exceptions: role trust policies and KMS key policies must explicitly allow the principal.
  "IAM role trust policies and KMS key policies are exceptions to this logic, because they must explicitly allow access for principals."
  denyallow URL - read at source 2026-11-30
- Permissions boundaries intersect with identity policies.
  "When AWS evaluates the identity-based policies and permissions boundary for a user, the resulting permissions are the intersection of the two categories."
  evaluation-logic URL - read at source 2026-11-30

## 3. Cross account resource access in IAM (role vs resource-based policy)
URL: https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html
- Two ways to share: a resource policy on the resource, or a role as a proxy.
  "you can attach a resource policy directly to the resource that you want to share, or use a role as a proxy."
  URL above - read at source 2026-11-30
- Use a role when the resource type has no resource-based policy.
  "Use a role as a proxy when you want to access resources in another account that do not support resource-based policies."
  URL above - read at source 2026-11-30
- Assuming a role swaps your permissions; you give up the originals.
  "When a principal switches to a role to temporarily use the permissions of the role, they give up their original permissions and take on the permissions assigned to the role..."
  URL above - read at source 2026-11-30
- With a resource-based policy, the caller keeps its home permissions (useful for copying data between accounts).
  "the principal still works in the trusted account and does not have to give up their permissions to receive the role permissions."
  URL above - read at source 2026-11-30
- Both an identity Allow and a resource Allow are needed cross-account.
  "In cross account access, a principal needs an `Allow` in the identity policy **and** the resource-based policy."
  URL above - read at source 2026-11-30
- The trusted account cannot delegate more than it was granted.
  "it cannot delegate more access than the account itself has been granted."
  URL above - read at source 2026-11-30
- Cross-account delegation works only inside one partition (aws vs aws-cn).
  "IAM roles and resource-based policies delegate access across accounts only within a single partition."
  URL above - read at source 2026-11-30
- S3 bucket policy covers the bucket and its objects.
  "The policy is attached to the bucket, but the policy controls access to both the bucket and the objects in it."
  URL above - read at source 2026-11-30

## 4. Confused deputy and ExternalId
URLs: https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html and https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html
- Definition of the confused deputy problem.
  "an entity that doesn't have permission to perform an action can coerce a more-privileged entity to perform the action."
  confused-deputy URL - read at source 2026-11-30
- The external ID is optional and its main job is to stop the confused deputy.
  "the *external ID*, an optional identifier that you can use in an IAM role trust policy to designate who can assume the role."
  confused-deputy URL - read at source 2026-11-30
- Role ARNs are not secret, which is why the attack works.
  "Presumably the other customer learned or guessed the **AWS1:ExampleRole**, which isn't a secret."
  confused-deputy URL - read at source 2026-11-30
- Who chooses it: the third party (the deputy), not the customer.
  "The `ExternalId` value must be unique among Example Corp's customers and controlled by Example Corp, not its customers."
  confused-deputy URL - read at source 2026-11-30
- The trust policy checks it with the sts:ExternalId condition key (example uses StringEquals "sts:ExternalId": "12345").
  "You must then add a `Condition` element to the role's trust policy that requires the `sts:ExternalId` value to be 12345"
  confused-deputy URL - read at source 2026-11-30
- It is not a secret.
  "AWS does not treat the external ID as a secret."
  third-party URL - read at source 2026-11-30
- Anyone who can view the role can see it.
  "The external ID for a role can be seen by anyone with permission to view the role."
  third-party URL - read at source 2026-11-30
- Must be generated by the third party, one per customer.
  "It is not intended to be a 'secret'. ... it must be generated by Example Corp and ***not*** their customers to ensure each external ID is unique."
  third-party URL - read at source 2026-11-30
- Format limits.
  "The `ExternalId` value must have a minimum of 2 characters and a maximum of 1,224 characters."
  third-party URL - read at source 2026-11-30
- Vendor-side hygiene: test the customer role without the external ID; if it works, refuse to store it.
  "If you can assume the role without the correct external ID, don't store the customer's role ARN in your system."
  third-party URL - read at source 2026-11-30
- The console Switch Role cannot use a role that requires an external ID; only the AssumeRole API can.
  "You cannot switch roles in the AWS Management Console to a role that requires an ExternalId value."
  https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_permissions-to-switch.html - read at source 2026-11-30
- Cross-service version: when an AWS service principal (for example cloudtrail.amazonaws.com) is granted access, AWS recommends aws:SourceArn, aws:SourceAccount, aws:SourceOrgID or aws:SourceOrgPaths.
  "We recommend using these condition keys whenever access to one of your resources is granted to an AWS service principal."
  confused-deputy URL - read at source 2026-11-30

## 5. Global condition context keys
URL: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html
- aws:PrincipalOrgID - definition.
  "Use this key to compare the identifier of the organization in AWS Organizations to which the requesting principal belongs with the identifier specified in the policy."
  URL above - read at source 2026-11-30
- aws:PrincipalOrgID - when present.
  "This key is included in the request context only if the principal is a member of an organization. Anonymous requests do not include this key."
  URL above - read at source 2026-11-30
- aws:PrincipalAccount - definition.
  "Use this key to compare the account to which the requesting principal belongs with the account identifier that you specify in the policy."
  URL above - read at source 2026-11-30
- aws:PrincipalAccount - when present.
  "This key is included in the request context for all requests, including anonymous requests."
  URL above - read at source 2026-11-30
- aws:ResourceOrgID - definition.
  "Use this key to compare the identifier of the organization in AWS Organizations to which the requested resource belongs with the identifier specified in the policy."
  URL above - read at source 2026-11-30
- aws:ResourceOrgID - when present.
  "This key is included in the request context only if the account that owns the resource is a member of an organization."
  URL above - read at source 2026-11-30
- aws:SourceVpce - definition.
  "Use this key to compare the VPC endpoint identifier of the request with the endpoint ID that you specify in the policy."
  URL above - read at source 2026-11-30
- aws:SourceVpce - when present.
  "This key is included in the request context only if the requester uses a VPC endpoint to make the request."
  URL above - read at source 2026-11-30
- aws:SourceAccount - definition (service principals only).
  "Use this key to compare the account ID of the resource making a service-to-service request ... but only when the request is made by an AWS service principal."
  URL above - read at source 2026-11-30
- aws:SourceAccount / aws:SourceArn - when present (same wording for both).
  "This key is included in the request context only when the call to your resource is being made directly by an AWS service principal"
  URL above - read at source 2026-11-30
- aws:SourceArn - definition (compares the ARN of the resource making the service-to-service request); if the ARN contains the account ID, SourceAccount is not needed too.
  "When the source's ARN includes the account ID, it is not necessary to use `aws:SourceAccount` with `aws:SourceArn`."
  URL above - read at source 2026-11-30

## 6. Account principal ("...:root") in a trust or resource policy
URLs: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_principal.html and https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_permissions-to-switch.html
- Naming an account delegates to that account; its admin must then grant an identity.
  "This delegates authority to the account. When you allow access to a different account, an administrator in that account must then grant access to an identity (IAM user or role) in that account."
  principal URL - read at source 2026-11-30
- ":root" does not mean only the root user.
  "Using the account ARN in the `Principal` element does not limit permissions to only the root user of the account."
  principal URL - read at source 2026-11-30
- arn:aws:iam::123456789012:root and plain "123456789012" behave the same.
  "The account ARN and the shortened account ID behave the same way. Both delegate permissions to the account."
  principal URL - read at source 2026-11-30
- Trusting the account only makes assumption possible; the trusted account's admin must still grant it.
  "That *potentially* allows any user in the trusted account to assume the role. To complete the configuration, the administrator of the trusted account must give specific groups or users..."
  switch-roles URL - read at source 2026-11-30
- That grant is an Allow on sts:AssumeRole with the role ARN as Resource.
  "A policy that grants a user permission to assume a role must include a statement with the `Allow` effect on the following: The `sts:AssumeRole` action"
  switch-roles URL - read at source 2026-11-30
- A role ARN in a trust policy is stored as a unique principal ID; delete and recreate the role and the trust breaks.
  "if you delete the role, then you break the relationship. The policy no longer applies, even if you recreate the role"
  principal URL - read at source 2026-11-30
- Wildcard principal plus Allow means public, but other-account principals still need their own identity permissions.
  "For principals in other accounts, they must also have identity-based permissions in their account that allow them to access your resource."
  principal URL - read at source 2026-11-30

## 7. S3 bucket policy for another account (Example 2) and Object Ownership
URLs: https://docs.aws.amazon.com/AmazonS3/latest/userguide/example-walkthroughs-managing-access-example2.html and https://docs.aws.amazon.com/AmazonS3/latest/userguide/about-object-ownership.html
- Account A grants Account B; Account B then delegates to its own users.
  "An AWS account - for example, Account A - can grant another AWS account, Account B, permission to access its resources such as buckets and objects." (page punctuation is an em dash; replaced with hyphens here)
  example2 URL - read at source 2026-11-30
- A user in B needs permission from both the resource owner and its own account.
  "As long as the user has permission from both the resource owner and the parent account, the user will be able to access the resource."
  example2 URL - read at source 2026-11-30
- Explicit deny in a bucket or user policy wins over any grant.
  "if there is an explicit deny set by either a bucket policy or a user policy, the explicit deny takes precedence over any other permissions."
  example2 URL - read at source 2026-11-30
- AWS now prefers roles over users for this pattern.
  "Granting permissions to IAM roles is a better practice than granting permissions to individual users."
  example2 URL - read at source 2026-11-30
- Object Ownership default is Bucket owner enforced, ACLs off.
  "By default, Object Ownership is set to the Bucket owner enforced setting and all ACLs are disabled."
  about-object-ownership URL - read at source 2026-11-30
- Under Bucket owner enforced, the bucket owner owns every object, whoever wrote it.
  "ACLs are disabled, and the bucket owner automatically owns and has full control over every object in the bucket."
  about-object-ownership URL - read at source 2026-11-30
- It is the default for all new buckets.
  "Bucket owner enforced is the default setting for all newly created buckets."
  about-object-ownership URL - read at source 2026-11-30
- Access is then policy-only (IAM, bucket policy, VPC endpoint policy, SCP, RCP).
  "ACLs no longer affect access permissions to your bucket. As a result, access control for your data is based on policies"
  about-object-ownership URL - read at source 2026-11-30
- With ACLs disabled, uploads with other ACLs fail.
  "`PUT` requests that contain other ACLs (for example, custom grants to certain AWS accounts) fail and return a `400` error with the error code `AccessControlListNotSupported`."
  about-object-ownership URL - read at source 2026-11-30
- Object writer setting: uploader owns the object.
  "The AWS account that uploads an object owns the object, has full control over it, and can grant other users access to it through ACLs."
  about-object-ownership URL - read at source 2026-11-30
- Bucket owner preferred: bucket owner owns only uploads that carry bucket-owner-full-control.
  "The bucket owner owns and has full control over new objects that other accounts write to the bucket with the `bucket-owner-full-control` canned ACL."
  about-object-ownership URL - read at source 2026-11-30
- Cross-account replication: Bucket owner enforced makes replicas owned by the destination bucket owner.
  "All objects that are replicated to the destination bucket with the Bucket owner enforced setting are owned by the destination bucket owner."
  about-object-ownership URL - read at source 2026-11-30
- Since when: AWS What's New, posted Apr 5, 2023, announced the rollout; posted Apr 28, 2023, said it was complete.
  "These new default security settings are deploying to all new S3 buckets in all AWS Regions."
  https://aws.amazon.com/about-aws/whats-new/2023/04/amazon-s3-two-security-best-practices-buckets-default/ - read at source 2026-11-30
  "is now applied to all AWS Regions"
  https://aws.amazon.com/about-aws/whats-new/2023/04/amazon-s3-security-best-practices-buckets-default/ - read at source 2026-11-30
- CAUTION, conflicting doc line: the "Setting Object Ownership when you create a bucket" page still says the CLI default is ObjectWriter. Do not state a CLI default on the course page without re-checking.
  "If you don't set Object Ownership when you create a bucket by using the AWS CLI, the default setting will be `ObjectWriter` (ACLs enabled)."
  https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-ownership-new-bucket.html - read at source 2026-11-30

## 8. Another account uploads without Bucket owner enforced
URL: https://docs.aws.amazon.com/AmazonS3/latest/userguide/example-walkthroughs-managing-access-example3.html
- By default (ACLs enabled), the writer owns the object, not the bucket owner.
  "By default, the bucket owner doesn't own objects written to a bucket by another AWS account. Objects are owned by the accounts that write them to an S3 bucket."
  URL above - read at source 2026-11-30
- The object owner must grant the bucket owner via object ACL before the bucket owner can pass access on.
  "If the bucket owner doesn't own objects in the bucket, the object owner must first grant permission to the bucket owner using an object access control list (ACL)."
  URL above - read at source 2026-11-30
- Bucket owner enforced fixes this.
  "If the bucket owner applies the bucket owner enforced setting for S3 Object Ownership for the bucket, the bucket owner will own all objects in the bucket, including objects written by another AWS account."
  URL above - read at source 2026-11-30
- Re-enabling ACLs (back to Object writer) hands old foreign objects back to their writers, and policies cannot grant on them.
  "Objects owned by other accounts use ACLs for permissions, so you can't use policies to grant permissions to these objects."
  https://docs.aws.amazon.com/AmazonS3/latest/userguide/about-object-ownership.html - read at source 2026-11-30
- bucket-owner-full-control canned ACL gives both object owner and bucket owner FULL_CONTROL.
  "Both the object owner and the bucket owner get FULL_CONTROL over the object."
  https://docs.aws.amazon.com/AmazonS3/latest/userguide/acl-overview.html - read at source 2026-11-30

## Not found / could not verify
- No AWS page read says in one sentence the exact words "the bucket owner cannot read" a foreign-owned object. The Example 3 page says the bucket owner does not own it and needs an object ACL grant first; teach it that way, do not invent the stronger phrasing.
- The policy-evaluation order is shown as a sequence of section headings, not one stated sentence. Cite the page, do not quote an "order" sentence.
- The exact April 2023 rollout start date (April 5, 2023) is reported by a WebSearch summary of the AWS "Heads-Up" blog, not read at source. The two What's New posting dates (Apr 5 and Apr 28, 2023) were read at source.
- The two What's New pages say "disabling S3 access control lists (ACLs) for all new S3 buckets" but do not use the words "Bucket owner enforced" and do not say whether existing buckets change. "Existing buckets are not touched" is reported only (WebSearch summary of the AWS blog).
- The cross-account page has no separate exception sentence about callers in the same account; the same-account "union" rule comes from the general evaluation-logic page (section 2).

## 9. Condition operators with a missing key (read by the lead)
URL: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html
- Missing key: a positive operator is false, a negated operator is true.
  "If the key that you specify in a policy condition is not present in the request context, the values do not match and the condition is *false*."
  "If the policy condition requires that the key is *not* matched, such as `StringNotLike` or `ArnNotLike`, and the right key is not present, the condition is *true*."
  URL above - read at source 2026-11-30
- IfExists with a Deny and a negated operator still denies a caller that lacks the key.
  "If you are using an `"Effect": "Deny"` element with a negated condition operator like `StringNotEqualsIfExists`, the request is still denied even if the condition key is not present."
  URL above - read at source 2026-11-30
