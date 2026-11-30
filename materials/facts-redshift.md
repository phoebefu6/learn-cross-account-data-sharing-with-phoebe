# Facts - Amazon Redshift cross-account data sharing, UNLOAD, audit logging

Source reader output. Every quote below was read at source on 2026-11-30 from docs.aws.amazon.com.
Quotes are verbatim. Plain-words lines are paraphrase, not quotes.

## 1. Data sharing overview (producer, consumer, live data)

- Data sharing shares live data with no copy and no data movement. "With data sharing, you can share live data, without having to create a copy or move it." https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html - read at source 2026-11-30
- Sharing works across clusters, workgroups, accounts and Regions; consumers see updates as soon as they land. "Since the data is live, all users can see the most up-to-date and consistent information in Amazon Redshift as soon as it's updated." https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html - read at source 2026-11-30
- The overview still frames the classic use as read-only access. "Database administrators and data engineers can use data sharing to provide secure, read-only access to data for analytics purposes" https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html - read at source 2026-11-30
- WRITES NOTE (current docs): writes through datashares now exist, including from one account to another. "You can share database objects for both reads and writes across different Amazon Redshift clusters" ... "or from one AWS account to another." https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html - read at source 2026-11-30
- Writes are opt-in: off unless the producer grants write privileges; cross-account needs authorize-for-writes plus associate-for-writes. "Objects in datashares are only write-enabled when a producer specifically grants write privileges like INSERT or CREATE on objects to the datashare." https://docs.aws.amazon.com/redshift/latest/dg/datashare-considerations.html - read at source 2026-11-30
- Same page, history line. "Previously, objects in datashares were read only in all circumstances. Writing to an object in a datashare is a new feature." https://docs.aws.amazon.com/redshift/latest/dg/datashare-considerations.html - read at source 2026-11-30
- Multi-warehouse writes have minimum versions. "Amazon Redshift multi-warehouse writes using data sharing is only supported on Amazon Redshift patch 186 for provisioned clusters on current track version 1.0.78881 or greater" https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-reads-writes.html - read at source 2026-11-30
- What a datashare is. "A datashare is a logical container of database objects, permissions, and consumers." https://docs.aws.amazon.com/redshift/latest/dg/datashare-creation.html - read at source 2026-11-30
- Consumers are provisioned clusters or Serverless namespaces in your account or other accounts. "Consumers are Amazon Redshift provisioned clusters or Amazon Redshift Serverless namespaces in your account and other AWS accounts." https://docs.aws.amazon.com/redshift/latest/dg/datashare-creation.html - read at source 2026-11-30
- One datashare is tied to one database. "Amazon Redshift associates each datashare with a single Amazon Redshift database. You can only add objects from the associated database to a datashare." https://docs.aws.amazon.com/redshift/latest/dg/r_CREATE_DATASHARE.html - read at source 2026-11-30
- Transactional consistency for consumers. "Amazon Redshift provides transactional consistency on all producer and consumer clusters and shares up-to-date and consistent views of the data with all consumers." https://docs.aws.amazon.com/redshift/latest/dg/datashare-overview.html - read at source 2026-11-30

## 2. Cross-account flow: two-way handshake

- Cross-account sharing needs a two-way handshake: producer account admin authorizes, consumer account admin associates (or declines). "The difference is that there is a two-way handshake required in sharing data across AWS accounts." https://docs.aws.amazon.com/redshift/latest/dg/across-account.html - read at source 2026-11-30
- Note: this cross-account page opens with read wording. "You can share data for read purposes across AWS accounts." https://docs.aws.amazon.com/redshift/latest/dg/across-account.html - read at source 2026-11-30
- Producer shares with the account as an entity; consumer admin picks namespaces. "When sharing data with AWS accounts, producer administrators share with the AWS account as an entity." https://docs.aws.amazon.com/redshift/latest/dg/across-account.html - read at source 2026-11-30
- Same datashare can serve in-account and cross-account consumers. "You don't need to create separate datashares for sharing within an account and cross-account sharing." https://docs.aws.amazon.com/redshift/latest/dg/across-account.html - read at source 2026-11-30

### 2a. Producer database admin (SQL) - exact syntax as documented

CREATE DATASHARE syntax (r_CREATE_DATASHARE.html):
```
CREATE DATASHARE datashare_name
[[SET] PUBLICACCESSIBLE [=] TRUE | FALSE ];
```
Example: `CREATE DATASHARE salesshare;`
- Who can run it: "Superuser", "Users with the CREATE DATASHARE privilege", "Database owner". https://docs.aws.amazon.com/redshift/latest/dg/r_CREATE_DATASHARE.html - read at source 2026-11-30

Add objects, delegate, add consumer account, revoke (producer-cluster-admin.html, verbatim):
```
ALTER DATASHARE salesshare ADD SCHEMA PUBLIC;
ALTER DATASHARE salesshare ADD TABLE public.tickit_sales_redshift;
ALTER DATASHARE salesshare ADD ALL TABLES in schema public;
GRANT ALTER, SHARE ON DATASHARE salesshare TO dbuser;
GRANT USAGE ON DATASHARE salesshare TO ACCOUNT '123456789012';
REVOKE USAGE ON DATASHARE salesshare FROM ACCOUNT '123456789012';
```
- ADD ALL TABLES does not cover future tables: the doc comment says "(does not include future table)".
- One consumer per GRANT. "You can only grant permissions to one data consumer in a GRANT statement." https://docs.aws.amazon.com/redshift/latest/dg/producer-cluster-admin.html - read at source 2026-11-30
- ALTER DATASHARE ADD SCHEMA grants USAGE only; ADD TABLE grants SELECT only. "Only USAGE permissions are granted when a schema is added this way." / "When you do, only SELECT permissions are granted on the objects added." https://docs.aws.amazon.com/redshift/latest/dg/datashare-creation.html - read at source 2026-11-30

### 2b. Producer ACCOUNT admin authorizes

- After GRANT USAGE TO ACCOUNT the status is pending_authorization; the producer account admin authorizes. "After granting usage to the AWS account, the datashare status is `pending_authorization`." https://docs.aws.amazon.com/redshift/latest/dg/producer-cluster-admin.html - read at source 2026-11-30
- Namespace consumers (same account) skip authorization. "If you are adding a namespace as a data consumer, you don't have to perform authorization." https://docs.aws.amazon.com/redshift/latest/dg/producer-cluster-admin.html - read at source 2026-11-30
- CLI: aws redshift authorize-data-share. Synopsis (required + data-sharing options only):
```
authorize-data-share
--data-share-arn <value>
--consumer-identifier <value>
[--allow-writes | --no-allow-writes]
```
  "From a data producer account, authorizes the sharing of a datashare with one or more consumer accounts or managing entities."
  --consumer-identifier: "This identifier is an Amazon Web Services account ID or a keyword, such as ADX." https://docs.aws.amazon.com/cli/latest/reference/redshift/authorize-data-share.html - read at source 2026-11-30
  (The CLI page shows no worked example command, only the synopsis.)

### 2c. Consumer ACCOUNT admin associates

- Consumer account admin associates the share with the whole account or specific namespaces (doc names the console). "associate one or more datashares that are shared from other accounts with your entire AWS account or specific namespaces in your account." https://docs.aws.amazon.com/redshift/latest/dg/consumer-account-admin.html - read at source 2026-11-30
- Whole-account association includes future namespaces. "All namespaces in the account get access to the data, including any namespaces created after the association." https://docs.aws.amazon.com/redshift/latest/dg/consumer-account-admin.html - read at source 2026-11-30
- CLI: aws redshift associate-data-share-consumer. Synopsis (data-sharing options only):
```
associate-data-share-consumer
--data-share-arn <value>
[--associate-entire-account | --no-associate-entire-account]
[--consumer-arn <value>]
[--consumer-region <value>]
[--allow-writes | --no-allow-writes]
```
  "From a datashare consumer account, associates a datashare with the account (AssociateEntireAccount) or the specified namespace (ConsumerArn)." https://docs.aws.amazon.com/cli/latest/reference/redshift/associate-data-share-consumer.html - read at source 2026-11-30

### 2d. Consumer database admin (SQL) - exact syntax as documented

```
DESC DATASHARE salesshare OF ACCOUNT '123456789012' NAMESPACE 'dd8772e1-d792-4fa4-996b-1870577efc0d';
CREATE DATABASE sales_db FROM DATASHARE salesshare OF ACCOUNT '123456789012' NAMESPACE 'dd8772e1-d792-4fa4-996b-1870577efc0d';
CREATE DATABASE sales_db WITH PERMISSIONS FROM DATASHARE salesshare OF ACCOUNT '123456789012' NAMESPACE 'dd8772e1-d792-4fa4-996b-1870577efc0d';
CREATE EXTERNAL SCHEMA sales_schema FROM REDSHIFT DATABASE 'sales_db' SCHEMA 'public';
GRANT USAGE ON DATABASE sales_db TO Bob;
GRANT USAGE ON SCHEMA sales_schema TO ROLE Analyst_role;
GRANT SELECT ON sales_db.public.tickit_sales_redshift to Bob;
SELECT * FROM sales_db.public.tickit_sales_redshift;
```
  https://docs.aws.amazon.com/redshift/latest/dg/consumer-cluster-admin.html - read at source 2026-11-30
- Content is visible only after both sides act. "The content of datashares is available only when the producer administrator has authorized the datashares and the consumer administrator has accepted and associated the datashares." https://docs.aws.amazon.com/redshift/latest/dg/consumer-cluster-admin.html - read at source 2026-11-30
- WITH PERMISSIONS means USAGE alone is not enough. "A user with only the USAGE permission can't access any objects in a database created with WITH PERMISSIONS until they're granted additional object-level permissions" https://docs.aws.amazon.com/redshift/latest/dg/consumer-cluster-admin.html - read at source 2026-11-30
- In the read flow consumers only SELECT. "You can only use SELECT statements on shared objects." https://docs.aws.amazon.com/redshift/latest/dg/consumer-cluster-admin.html - read at source 2026-11-30
- Consumers cannot reshare; they can copy into a local table and share that. "You can't create a datashare on top of database objects created from an existing datashare." https://docs.aws.amazon.com/redshift/latest/dg/consumer-cluster-admin.html - read at source 2026-11-30
- Consumers see only what is shared, not producer metadata. "The users on the consumer side can see only the subset of objects that are made available through the datashare." https://docs.aws.amazon.com/redshift/latest/dg/consumer-cluster-admin.html - read at source 2026-11-30

## 3. Considerations and limitations

- Compute type: RG or RA3 provisioned, or Serverless (stated on the reads-and-writes considerations page). "You must use Serverless workgroups or provisioned clusters with RG or RA3 node types to use this feature." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-reads-writes.html - read at source 2026-11-30
- Same point from the Serverless guide. "Amazon Redshift supports data sharing as producers or consumers on provisioned RG and RA3 clusters, and serverless endpoint workgroups." https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-datasharing.html - read at source 2026-11-30
- Serverless is encrypted by default. "Amazon Redshift Serverless is encrypted by default." https://docs.aws.amazon.com/redshift/latest/mgmt/serverless-datasharing.html - read at source 2026-11-30
- Encryption: cross-account needs BOTH producer and consumer encrypted; keys need not match. "To share data across an AWS account, both the producer and consumer cluster must be encrypted." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-general.html - read at source 2026-11-30
- Same page, key point. "However, they don't need to share the same encryption key." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-general.html - read at source 2026-11-30
- Same-account rule differs: same encryption type (both on or both off). "If both the producer and consumer clusters and serverless namespaces are in the same account, they must have the same encryption type" https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-general.html - read at source 2026-11-30
- Cross-Region works but adds transfer charges; consumer pays compute and transfer, producer pays storage. "Cross-Region data sharing includes additional cross-Region data-transfer charges." "The consumer is charged for all compute and cross-region data transfer fees required to query the producer's data." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-general.html - read at source 2026-11-30
- Query performance depends on the consumer's compute. "The performance of the queries on shared data depends on the compute capacity of the consumer clusters." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-general.html - read at source 2026-11-30
- Consumers cannot reshare or modify a datashare. "Consumers warehouses can't add datashare objects or views referencing datashare objects to another datashare. Consumers also can't modify or drop an existing datashare." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-reads-writes.html - read at source 2026-11-30
- Consumers cannot attach RLS, CLS or masking policies to datashare objects. "You can't attach or remove security policies such as column-level (CLS), row-level (RLS) and dynamic data masking (DDM) to datashare objects." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-reads-writes.html - read at source 2026-11-30
- PUBLICACCESSIBLE default is FALSE. "A clause that specifies whether the datashare can be shared to clusters that are publicly accessible." / "The default value for `SET PUBLICACCESSIBLE` is `FALSE`." https://docs.aws.amazon.com/redshift/latest/dg/r_CREATE_DATASHARE.html - read at source 2026-11-30
- Publicly accessible consumers are rejected at query time unless allowed. "Queries from consumer clusters that don't meet security restrictions specified in datashare are rejected at query runtime." https://docs.aws.amazon.com/redshift/latest/dg/datashare-creation.html - read at source 2026-11-30
- Python and Lambda UDFs cannot be shared; stored procedures cannot be shared (reads-and-writes page). "You can only share SQL UDFs through datashares. Python and Lambda UDFs aren't supported." https://docs.aws.amazon.com/redshift/latest/dg/considerations-datashare-reads-writes.html - read at source 2026-11-30
  Note: the overview page lists stored procedures among shareable levels, while this page says "Amazon Redshift doesn't support sharing stored procedures through datashares." The two pages disagree; do not teach either as settled.

## 4. Datashare statuses

- API enum values (DataShareAssociation Status): ACTIVE, PENDING_AUTHORIZATION, AUTHORIZED, DEAUTHORIZED, REJECTED, AVAILABLE.
  Listed under "Possible values:" for Status, "The status of the datashare that is associated." https://docs.aws.amazon.com/cli/latest/reference/redshift/authorize-data-share.html - read at source 2026-11-30
- Console wording, producer side, on creation. "When a producer administrator creates a datashare, the datashare status on the producer cluster is **Pending authorization**." https://docs.aws.amazon.com/redshift/latest/dg/datashare_status.html - read at source 2026-11-30
- Authorized to Active once one consumer associates. "When there is at least one association with a data consumer for the datashare, the datashare status changes from **Authorized** to **Active**." https://docs.aws.amazon.com/redshift/latest/dg/datashare_status.html - read at source 2026-11-30
- Consumer side shows Available (action required) before association. "The datashare share status then becomes **Available (Action required on the Amazon Redshift console)** on the consumer cluster." https://docs.aws.amazon.com/redshift/latest/dg/datashare_status.html - read at source 2026-11-30
- Decline: producer sees Action required, consumer sees Declined. "When a consumer administrator declines a datashare, the datashare status on the producer cluster becomes **Action required** and **Declined** on the consumer cluster." https://docs.aws.amazon.com/redshift/latest/dg/datashare_status.html - read at source 2026-11-30
- Remove authorization: producer sees Action required. "When the producer administrator removes authorization from a datashare, the datashare's status becomes **Action required** on the producer cluster." https://docs.aws.amazon.com/redshift/latest/dg/datashare_status.html - read at source 2026-11-30
- API sample responses show REJECTED after RejectDataShare and DEAUTHORIZED after DeauthorizeDataShare (`<Status>REJECTED</Status>`, `<Status>DEAUTHORIZED</Status>`). https://docs.aws.amazon.com/redshift/latest/APIReference/API_RejectDataShare.html and https://docs.aws.amazon.com/redshift/latest/APIReference/API_DeauthorizeDataShare.html - read at source 2026-11-30

## 5. UNLOAD to S3 (including another account)

- UNLOAD encrypts with SSE-S3 by default; SSE-KMS optional. "Unloads the result of a query to one or more text, JSON, or Apache Parquet files on Amazon S3, using Amazon S3 server-side encryption (SSE-S3)." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- Same point, parameter section. "UNLOAD automatically creates encrypted files using Amazon S3 server-side encryption (SSE), including the manifest file if MANIFEST is used." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- IAM_ROLE syntax as documented, allows a comma-separated chain across accounts:
```
IAM_ROLE { default | 'SESSION' | 'arn:aws:iam::<AWS account-id-1>:role/<role-name>[,arn:aws:iam::<AWS account-id-2>:role/<role-name>][,...]' }
```
  "The IAM\_ROLE can be chained." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- ENCRYPTED [AUTO] and KMS_KEY_ID; KMS_KEY_ID requires ENCRYPTED. "If you specify KMS\_KEY\_ID, you must specify the ENCRYPTED parameter also." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- ENCRYPTED AUTO uses the bucket's default KMS key, else SSE-S3. "If ENCRYPTED AUTO is used, the UNLOAD command fetches the default AWS KMS encryption key on the target Amazon S3 bucket property" https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- Client-side encryption for COPY/UNLOAD ends after April 30, 2026. "After April 30, 2026, you won't be able to use client-side encryption for COPY and UNLOAD." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- REGION is required when the bucket is in a different Region. "REGION is required when the Amazon S3 bucket isn't in the same AWS Region as the Amazon Redshift database." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- Required privileges: SELECT on the data plus write permission to the S3 location. "at least SELECT privilege on the data in the database is needed, along with permission to write to the Amazon S3 location." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30
- UNLOAD does not support S3 access point aliases. "You can't use Amazon S3 access point aliases with the UNLOAD command." https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html - read at source 2026-11-30

### 5a. Chaining IAM roles (cross-account)

- Chaining grants cross-account access; each role assumes the next. "You can also grant cross-account access by chaining roles. Each role in the chain assumes the next role in the chain" https://docs.aws.amazon.com/redshift/latest/mgmt/authorizing-redshift-service-chaining-roles.html - read at source 2026-11-30
- Two policies needed: RoleA needs sts:AssumeRole on RoleB; RoleB needs a trust policy naming RoleA (or RoleA's account root). "A role that passes to another role must establish a trust relationship with the role that assumes the role or with the AWS account that owns the role." https://docs.aws.amazon.com/redshift/latest/mgmt/authorizing-redshift-service-chaining-roles.html - read at source 2026-11-30
- First role must be attached to the cluster. "The first role in the chain must be a role attached to the cluster." https://docs.aws.amazon.com/redshift/latest/mgmt/authorizing-redshift-service-chaining-roles.html - read at source 2026-11-30
- No spaces in the chain. "The entire role chain is enclosed in single quotes and must not contain spaces." https://docs.aws.amazon.com/redshift/latest/mgmt/authorizing-redshift-service-chaining-roles.html - read at source 2026-11-30
- Documented cross-account UNLOAD example (verbatim):
```
unload ('select * from venue limit 10') 
to 's3://companyb/redshift/venue_pipe_'
iam_role 'arn:aws:iam::123456789012:role/RoleA,arn:aws:iam::210987654321:role/RoleB';
```
  Caution: r_UNLOAD.html says a LIMIT in the outer SELECT fails ("the following UNLOAD statement fails"), so this verbatim chaining example would fail as written. Use a nested LIMIT if teaching it.
- Role count limit is a quota, not a fixed number on this page. "The maximum number of IAM roles that you can associate is subject to a quota." https://docs.aws.amazon.com/redshift/latest/mgmt/authorizing-redshift-service-chaining-roles.html - read at source 2026-11-30

## 6. Database audit logging

- Three logs. "Connection log - Logs authentication attempts, connections, and disconnections." / "User log - Logs information about changes to database user definitions." / "User activity log - Logs each query before it's run on the database." https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html - read at source 2026-11-30
- Destinations: Amazon S3 buckets or Amazon CloudWatch; Serverless goes to CloudWatch only. "When you collect audit logging data for Amazon Redshift Serverless, it can't be sent to log files, only to CloudWatch." https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html - read at source 2026-11-30
- Off by default. "Audit logging is not turned on by default in Amazon Redshift." https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html - read at source 2026-11-30
- User activity log also needs a parameter, default false. "For the user activity log, you must also enable the `enable_user_activity_logging` database parameter." https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html - read at source 2026-11-30
- S3 log bucket constraints: SSE-S3 only, Object Lock off. "You can use only Amazon S3-managed keys (SSE-S3) encryption (AES-256)." / "The Amazon S3 buckets must have the S3 Object Lock feature turned off." https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html - read at source 2026-11-30
- API calls go to CloudTrail; usable alongside audit logging. "CloudTrail captures all API calls for Amazon Redshift as events." https://docs.aws.amazon.com/redshift/latest/mgmt/db-auditing.html - read at source 2026-11-30

## 7. CloudTrail and data sharing

- Data sharing is named as CloudTrail-integrated; all its actions are logged. "All Amazon Redshift, Amazon Redshift Serverless, Data API, data sharing, and query editor v2 actions are logged by CloudTrail." https://docs.aws.amazon.com/redshift/latest/mgmt/logging-with-cloudtrail.html - read at source 2026-11-30
- The page shows a full sample event with "eventName": "AuthorizeDataShare", eventSource redshift.amazonaws.com, requestParameters dataShareArn and consumerIdentifier, and response status "AUTHORIZED". https://docs.aws.amazon.com/redshift/latest/mgmt/logging-with-cloudtrail.html - read at source 2026-11-30
- Data sharing API actions that exist (Redshift API Reference action list): AssociateDataShareConsumer, AuthorizeDataShare, DeauthorizeDataShare, DescribeDataShares, DescribeDataSharesForConsumer, DescribeDataSharesForProducer, DisassociateDataShareConsumer, RejectDataShare. https://docs.aws.amazon.com/redshift/latest/APIReference/API_Operations.html - read at source 2026-11-30
  Note: only AuthorizeDataShare is shown as a named CloudTrail event; the others are API actions which, per the "all ... actions are logged" sentence, should appear as events of the same name. Inference, not a quote.
- RejectDataShare: "From a datashare consumer account, rejects the specified datashare." https://docs.aws.amazon.com/redshift/latest/APIReference/API_RejectDataShare.html - read at source 2026-11-30
- DeauthorizeDataShare: "From a datashare producer account, removes authorization from the specified datashare." https://docs.aws.amazon.com/redshift/latest/APIReference/API_DeauthorizeDataShare.html - read at source 2026-11-30
- DisassociateDataShareConsumer: "From a datashare consumer account, remove association for the specified datashare." https://docs.aws.amazon.com/redshift/latest/APIReference/API_DisassociateDataShareConsumer.html - read at source 2026-11-30
- Data API ExecuteStatement events hide the SQL text: the sample shows "sql":"***OMITTED***". https://docs.aws.amazon.com/redshift/latest/mgmt/logging-with-cloudtrail.html - read at source 2026-11-30

## Not found / could not verify

- No page read says in plain words whether SQL statements such as CREATE DATASHARE or GRANT USAGE ON DATASHARE are CloudTrail events. Inference only: they are SQL, not API calls, so they would show in the user activity log (which "Logs each query before it's run"), not CloudTrail. Do not state this as an AWS quote.
- https://docs.aws.amazon.com/redshift/latest/dg/considerations.html and https://docs.aws.amazon.com/redshift/latest/dg/how_it_works.html returned an empty body twice. A search snippet attributed to considerations.html said ra3.16xlarge, ra3.4xlarge and ra3.xlplus plus Serverless are supported and "Other cluster types are not supported" - reported only, not read at source.
- No worked CLI example (with real ARNs) on the authorize-data-share or associate-data-share-consumer CLI pages; synopsis only.
- The consumer-account-admin page describes association through the console only; it does not show the CLI command (the CLI command is verified from the CLI reference page).
- No page read defined the AVAILABLE API enum value beyond the console wording "Available (Action required ...)".
- Stored procedures: overview lists them as shareable, reads-and-writes considerations says they are not supported. Unresolved conflict.
