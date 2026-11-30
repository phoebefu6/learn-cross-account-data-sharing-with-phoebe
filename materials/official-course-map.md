# Official course map - learn-cross-account-data-sharing-with-phoebe

Internal build document (never linked from an audience page). Written 2026-11-30 by the course lead.
Course 3 of the 7-course AWS data platform series. Single track, 6 sessions x 45 minutes, browser only.

**Re-verify the AWS docs before delivery.** Redshift data sharing changed in the last two years (writes
through datashares, RG node types) and two AWS pages already contradict each other (see "Contested").

## Evidence tiers

- **Read at source** - the quote was read on the live AWS page on 2026-11-30. Every such fact, with its
  verbatim quote and URL, is in `materials/facts-iam-s3.md`, `materials/facts-redshift.md`,
  `materials/facts-kms-cloudtrail.md`. Pages quote ONLY from those files.
- **Reported** - seen in a search summary, not on the page. Listed under each file's "Not found". Never quote.
- **Constructed** - the Ironbark Freight case: accounts, roles, policies, flows. Label "Constructed Ironbark
  Freight example" every time.
- **Modelled** - what the bench's CloudTrail column assumes beyond the docs (see the bench section).

## The question across the course

For this request crossing an account line: did BOTH sides say yes, which side decided, and where is the evidence?

## Running case (constructed)

Ironbark Freight, the series' constructed parcel carrier. Organization `o-ir0nbark42`, region ap-southeast-2.

| Account | Id | Role in the course |
|---|---|---|
| warehouse (source) | 111122223333 | Redshift producer; role `ironbark-redshift-unload` |
| lake | 444455556666 | bucket `ironbark-raw-apsoutheast`, customer managed key "lake key", roles `ironbark-glue-raw-reader`, `ironbark-lake-analytics`, `ironbark-evidence-reader` |
| audit | 777788889999 | role `ironbark-evidence-collector`; organization trail bucket |
| management | 333333333333 | org management account (no planned request) |
| sandbox | 123456789012 | `sandbox-admin` (must be held) |
| marketing | 210987654321 | `marketing-analyst` (must be held) |
| finance | 111111111111 | no planned request |
| OUTSIDE | 999988887777 | not in the org; appears only in the break button |

The ids are AWS documentation-style ids. Never Phoebe's own platform, employers or clients.

## Per-session coverage (approved skeleton)

1. **Two accounts, one estate** (green). Why separate accounts (blast radius, billing, ownership: AWS's own
   multi-account guidance is quoted in learn-aws-foundation s1; here we only link it). What "never leaves the
   estate" means: both ends are accounts in Ironbark's organization; it does NOT mean "approved" (a copy to
   the sandbox stays inside and is still wrong). The both-sides rule: cross-account policy evaluation logic
   (facts-iam-s3 s1, s3). Three-account map. Build-along: `data-mode="classify"`, 8 flows.
2. **Both sides must say yes** (yellow). Identity policy in the caller's (trusted) account + resource policy
   in the owner's (trusting) account (facts-iam-s3 s1). Same-account union rule and its exception for trust
   and key policies (s2). Role assumption vs direct resource grant, giving up permissions (s3). Account
   principal `:root` delegates to the account (s6). Confused deputy + ExternalId (s4). aws:PrincipalOrgID,
   aws:PrincipalAccount, aws:ResourceOrgID, aws:SourceVpce one card (s5, link learn-aws-foundation s3 for
   endpoints). Missing-key condition rules (s9). Build-along: `data-mode="pair"`, 5 scenarios.
3. **Redshift data shares** (orange). Producer, consumer, datashare as "a logical container of database
   objects, permissions, and consumers"; live, no copy; two-way handshake; exact SQL + CLI; statuses
   (Pending authorization, Authorized, Active; Available and Declined on the consumer); consumers cannot
   reshare; encryption both sides, not the same key; RG or RA3 or Serverless; PUBLICACCESSIBLE default FALSE;
   cross-Region charges; consumer pays compute. Writes through datashares: teach the doc disagreement
   (facts-redshift s1, s2). Build-along: `data-mode="handshake"`.
4. **Unload to the lake: S3 and KMS across accounts** (orange). UNLOAD IAM_ROLE, SSE-S3 default, ENCRYPTED
   + KMS_KEY_ID, role chaining (and the AWS example's outer LIMIT that the UNLOAD page says fails);
   bucket policy; Object Ownership, Bucket owner enforced default for new buckets and the Object writer
   history; KMS: key policy + IAM policy both required, "Enable IAM User Permissions", the operations that
   work cross-account, grants, aws/s3 cannot be shared cross-account, use the key ARN. Share vs copy:
   contested, teach both. Build-along: `data-mode="keypol"`.
5. **The audit trail that proves it** (orange). Organization trail (management account or delegated admin,
   all member accounts, members cannot change it, one bucket); AssumeRole logged in both accounts with a
   sharedEventID, denied cross-account AssumeRole not logged in the target; S3 GetObject/PutObject are data
   events, off by default, both caller and owner can receive them, two copies charged; KMS cross-account
   calls logged in both, denied only in the caller's; event history 90 days, management events only;
   Redshift audit logging three logs, off by default, user activity needs a parameter; AuthorizeDataShare
   sample event; evidence pack. Build-along: `data-mode="events"`.
6. **The cross-account path bench** (red). Parts: how the engine evaluates (both sides, deny first, the
   path stops at the first refusal); the organization-wide shortcut vs named accounts (contested); reading
   the scorecard as evidence. Build-along: `data-mode="full"` ladder + anti-lever + break; `data-mode="try"`.

## Seams (link with absolute https, never reteach)

| Sibling | URL | Use |
|---|---|---|
| learn-aws a3 | https://phoebefu6.github.io/learn-aws-with-phoebe/courses/a3-who-can-touch-what.html | IAM in one account |
| learn-aws b2 | https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b2-iam-policies-as-code.html | policy syntax |
| learn-aws b6 | https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b6-redshift-or-athena.html | Redshift vs Athena |
| learn-aws b8 | https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b8-the-iam-and-cost-bench.html | single-account IAM bench |
| learn-aws-foundation s4 | https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/04-roles-trust-and-oidc.html | roles + trust basics |
| learn-aws-foundation s3 | https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/03-endpoints-instead-of-the-internet.html | endpoints (aws:SourceVpce context) |
| learn-aws-foundation s6 | https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/06-cloudwatch-and-the-reachability-bench.html | CloudWatch |
| learn-medallion-lake-aws s2 | https://phoebefu6.github.io/learn-medallion-lake-aws-with-phoebe/courses/02-raw-land-it-untouched.html | where shared data lands (raw) |
| learn-data-access-control | https://phoebefu6.github.io/learn-data-access-control-with-phoebe/ | access models + reviews, link once |

Parallel / planned series siblings, named "elsewhere in the series", NO links, NOT taught: Lake Formation
and Athena (one sentence that Lake Formation can also share across accounts is allowed; never LF-Tags or
data cell filters), GitLab and Scalr, the data app, the agent-ready platform.

## Bench canon (python reference = node engine, compare-ladder MATCH, 2026-11-30)

Planned requests (4): nightly UNLOAD (PutObject + GenerateDataKey), lake Glue read (same account),
datashare query, audit collector assumes evidence reader then reads the manifest. Must-hold (3): marketing
reads the files, sandbox queries the share, sandbox assumes the evidence reader. Break adds the outside account.

| Set-up | Planned arrive | Held | Copies | Owner side admits (other accounts) | Outside got in | Every hop recorded | In audit account |
|---|---|---|---|---|---|---|---|
| 1 Everything in one account | 4 of 4 | 0 of 3 | 1 | 0 | 0 | 0 of 4 | 0 of 4 |
| 2 Split accounts, no grants | 1 of 4 | 3 of 3 | 0 | 0 | 0 | 0 of 1 | 0 of 1 |
| 3 + Role trust and identity policies | 2 of 4 | 3 of 3 | 0 | 0 | 0 | 0 of 2 | 0 of 2 |
| 4 + Bucket policy and key policy | 3 of 4 | 3 of 3 | 1 | 0 | 0 | 0 of 3 | 0 of 3 |
| 5 + Datashare authorised and associated | 4 of 4 | 3 of 3 | 1 | 0 | 0 | 0 of 4 | 0 of 4 |
| 6 + Organization guard and organization trail | 4 of 4 | 3 of 3 | 1 | 0 | 0 | 4 of 4 | 3 of 4 |
| Anti-lever: open to the whole organization | 4 of 4 | 2 of 3 | 1 | 6 | 0 | 4 of 4 | 3 of 4 |
| Break: authorise 999988887777 | 3 of 4 | 3 of 4 | 1 | 0 | 1 (999988887777) | 3 of 3 | 3 of 3 |

Rung details the pages may quote:
- Rung 2: UNLOAD blocked on both sides; marketing and sandbox-assume blocked on the owner side.
- Rung 3: UNLOAD blocked on the OWNER side ("no bucket policy statement in 444455556666 names this caller").
- Rung 4: UNLOAD allowed by `UnloadToLakeBucket` + `AllowWarehouseUnload`, `UseLakeKeyForUnload` + `AllowWarehouseUnloadKeyUse`.
- Rung 6: the datashare query's record is the lake account's Redshift user activity log, not the audit account; that is the 3 of 4.
- Anti-lever: the six accounts are management, warehouse, audit, sandbox, marketing, finance; marketing gets in.
- Break: the lake's query stops (owner side, not granted to 444455556666); the outside account's queries leave no record in any Ironbark account.
- Self-test passes; planted faults "cross-account treated like one account" and "explicit deny ignored" are both detected.

Session widgets (same engine):
- s1 classify: 8 flows, 5 inside (flows 1, 2, 3, 4, 8), 3 leave (5, 6, 7).
- s2 pair (the vendor and partner in these scenarios are a constructed outside account 555555555555, so
  999988887777 stays reserved for the session 6 break): silent bucket policy -> blocked owner side; both name each other -> allowed; bucket trusts the
  warehouse account root but role policy is silent -> blocked caller side; organization guard -> blocked by
  explicit deny `DenyOutsideOrg`; wrong external ID -> blocked owner side.
- s3 handshake: statuses No consumers yet -> Pending authorization -> Authorized -> Active -> Active; query
  only after all five; associate before authorize is refused.
- s4 keypol: start: PutObject allowed, GenerateDataKey blocked on the owner side; with
  `AllowWarehouseUnloadKeyUse` added: allowed; aws/s3 toggle: blocked on the owner side.
- s5 events: e1 both, e2 both, e3 neither, e4 both, e5 caller only, e6 owner only.

Verification 2026-11-30: python reference vs node engine canon MATCH (materials/compare-ladder.py exit 0;
the planted flip makes it exit 1); served page prints the same ladder in the browser.

## Modelled (label on the widget, never claim as AWS fact)

- The CloudTrail column: which account receives a record follows the documented rules (facts-kms-cloudtrail
  s7-s9). Denied S3 data events are shown as recorded for both caller and owner, with "(AccessDenied)";
  AWS documents a redaction case for the caller's copy that the bench does not model.
- A datashare query is not a CloudTrail API call; the bench records it only in the consumer's Redshift user
  activity log when that log is on. AWS states the log "Logs each query before it's run"; whether CREATE
  DATASHARE etc. appear in CloudTrail is not stated on any page read (inference only).
- In the break, the outside account's admin is ASSUMED to associate what it is offered.
- Any account admin can grant its own principals anything inside its own account (marketing, sandbox).

## Contested or inconsistent (teach the disagreement)

- **Writes through datashares.** Overview and considerations pages: writes are possible, opt-in, including
  across accounts. Cross-account page still opens "You can share data for read purposes across AWS accounts."
- **Stored procedures in datashares.** Overview lists them; reads-and-writes considerations says not supported.
- **CLI default Object Ownership.** Main page: Bucket owner enforced is the default for all new buckets.
  "Setting Object Ownership when you create a bucket" still says the CLI default is ObjectWriter. Do not state a CLI default.
- **AWS's chained-role UNLOAD example** uses an outer LIMIT; the UNLOAD page says such a statement fails.
- **Share vs copy.** Share: live, no copy, consumer pays compute, one more access path to audit. Copy
  (UNLOAD): the lake owns its files and can process them with any tool, but it is a second copy to govern and
  it goes stale. No AWS page ranks them.
- **Organization-wide grants vs named accounts.** Org-wide (aws:PrincipalOrgID) needs no edit when an account
  joins and drops an account that leaves; named principals admit only who needs it. The bench prints both
  the convenience (4 of 4) and the exposure (6 accounts).

## Not covered (honest list)

Lake Formation sharing, LF-Tags, data cell filters (parallel sibling). AWS RAM sharing beyond the one-line
KMS mention. SCPs and RCPs beyond naming them. Cross-Region datashares in depth. AWS Data Exchange (the ADX
keyword). Writes through datashares hands-on. S3 Access Points (UNLOAD does not support access point aliases;
mention only). CloudTrail Lake. Macie, GuardDuty. Pricing in numbers.

## Corrections to the brief (2026-11-30)

- Brief: "encryption and RA3/serverless requirements". At source the requirement now reads "RG or RA3" node
  types or Serverless; cross-account needs BOTH producer and consumer encrypted, "they don't need to share the
  same encryption key".
- Brief treats datashares as read-only; current docs also describe opt-in writes, inconsistently. Taught as a disagreement.
- "Exactly one key policy" is no longer the KMS wording ("must have a key policy"; RAM adds a second, AWS_RAM).
- "Log archive account" is not AWS wording on the pages read; the course says "audit account".
- Only `AuthorizeDataShare` is shown at source as a printed CloudTrail event; the other datashare event names
  are API operations, logged per "All ... data sharing ... actions are logged by CloudTrail".

## Citation appendix (form used on pages)

- IAM User Guide, Cross-account policy evaluation logic. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html
- IAM User Guide, Policy evaluation logic. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
- IAM User Guide, Cross account resource access in IAM. https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies-cross-account-resource-access.html
- IAM User Guide, The confused deputy problem. https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
- IAM User Guide, Access to AWS accounts owned by third parties. https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html
- IAM User Guide, AWS global condition context keys. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html
- IAM User Guide, Principal element. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_principal.html
- IAM User Guide, Condition operators. https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html
- IAM User Guide, Logging IAM and AWS STS API calls with AWS CloudTrail. https://docs.aws.amazon.com/IAM/latest/UserGuide/cloudtrail-integration.html
- Amazon S3 User Guide, Example 2 bucket owner granting cross-account permissions; Example 3; Controlling ownership of objects. https://docs.aws.amazon.com/AmazonS3/latest/userguide/about-object-ownership.html
- Amazon S3 User Guide, Using SSE-KMS. https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingKMSEncryption.html
- AWS KMS Developer Guide, Allowing users in other accounts to use a KMS key; Key policies; Default key policy; Grants; Logging with CloudTrail. https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-modifying-external-accounts.html
- Amazon Redshift Database Developer Guide, Data sharing overview; Sharing across accounts; Considerations; Datashare status; CREATE DATASHARE; UNLOAD. https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html
- Amazon Redshift Management Guide, Chaining IAM roles; Database audit logging; Logging with CloudTrail. https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html
- AWS CLI reference, authorize-data-share; associate-data-share-consumer. https://docs.aws.amazon.com/cli/latest/reference/redshift/authorize-data-share.html
- AWS CloudTrail User Guide, Creating a trail for an organization; Logging data events; Logging management events; Receiving log files from multiple accounts. https://docs.aws.amazon.com/awscloudtrail/latest/userguide/creating-trail-organization.html
