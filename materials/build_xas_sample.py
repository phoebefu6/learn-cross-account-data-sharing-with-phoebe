"""Build assets/xas-sample.js: the CONSTRUCTED Ironbark Freight cross-account config.

Every account id is an AWS documentation-style id; every role, bucket, key and share is invented.
The policies are written in real IAM policy grammar so the engine (assets/xas-live.js) and the
python reference (materials/xas_reference.py) evaluate them the way AWS documents.
Run: python3 materials/build_xas_sample.py   (writes assets/xas-sample.js with json.dumps)
"""
import copy, json, os

ACCT = {"W": "111122223333", "L": "444455556666", "A": "777788889999", "G": "333333333333",
        "S": "123456789012", "M": "210987654321", "F": "111111111111", "O": "999988887777"}
NAMES = {"W": "warehouse", "L": "lake", "A": "audit", "G": "management", "S": "sandbox",
         "M": "marketing", "F": "finance", "O": "outside"}
ORG = "o-ir0nbark42"
REGION = "ap-southeast-2"
BUCKET = "ironbark-raw-apsoutheast"
KEYID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d"
SHARE = "shipments_share"

ROLES = {  # logical principal -> (account key, role name)
    "unload": ("W", "ironbark-redshift-unload"),
    "glue": ("L", "ironbark-glue-raw-reader"),
    "analytics": ("L", "ironbark-lake-analytics"),
    "collector": ("A", "ironbark-evidence-collector"),
    "reader": ("L", "ironbark-evidence-reader"),
    "marketing": ("M", "marketing-analyst"),
    "sandbox": ("S", "sandbox-admin"),
    "outsider": ("O", "unknown-admin"),
}


def build(acct):
    """One full config with concrete ids. acct maps account key -> id for this rung."""
    def arn_role(p):
        k, n = ROLES[p]
        return "arn:aws:iam::%s:role/%s" % (acct[k], n)
    bucket_arn = "arn:aws:s3:::" + BUCKET
    key_arn = "arn:aws:kms:%s:%s:key/%s" % (REGION, acct["L"], KEYID)
    reader_arn = arn_role("reader")
    accounts = {}
    for k, i in acct.items():
        accounts.setdefault(i, {"keys": [], "org": k != "O"})
        accounts[i]["keys"].append(k)
    cfg = {
        "acct": dict(acct),
        "accounts": accounts,
        "principals": {p: {"arn": arn_role(p), "account": acct[ROLES[p][0]]} for p in ROLES},
        "identity": {p: [] for p in ROLES},
        "resources": {
            "bucket": {"type": "s3", "arn": bucket_arn, "account": acct["L"], "label": "lake bucket " + BUCKET, "policy": []},
            "key": {"type": "kms", "arn": key_arn, "account": acct["L"], "label": "lake key (customer managed)", "policy": [
                {"Sid": "EnableIAMUserPermissions", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:root" % acct["L"]},
                 "Action": "kms:*", "Resource": "*"}]},
            "reader": {"type": "role", "arn": reader_arn, "account": acct["L"], "label": "role ironbark-evidence-reader", "policy": []},
            "share": {"type": "datashare", "arn": "arn:aws:redshift:%s:%s:datashare:9f8e7d6c/%s" % (REGION, acct["W"], SHARE),
                      "account": acct["W"], "label": "datashare " + SHARE, "granted": [], "authorized": [], "associated": [],
                      "encrypted": {"producer": True, "consumer": True}},
        },
        "trail": {"mode": "local", "local": sorted(set([acct["W"], acct["L"], acct["A"]])), "data": [], "store": None,
                  "redshiftUserActivity": False},
    }
    return cfg, bucket_arn, key_arn, reader_arn, arn_role


def same_account_identity(cfg, bucket_arn, key_arn, reader_arn, arn_role, acct):
    """Identity policies every account team writes for work INSIDE its own account."""
    I = cfg["identity"]
    I["glue"] = [{"Sid": "ReadRawLayer", "Effect": "Allow", "Action": ["s3:GetObject"], "Resource": [bucket_arn + "/*"]},
                 {"Sid": "DecryptRawLayer", "Effect": "Allow", "Action": ["kms:Decrypt"], "Resource": [key_arn]}]
    I["reader"] = [{"Sid": "ReadManifests", "Effect": "Allow", "Action": ["s3:GetObject"], "Resource": [bucket_arn + "/warehouse/*"]},
                   {"Sid": "DecryptManifests", "Effect": "Allow", "Action": ["kms:Decrypt"], "Resource": [key_arn]}]
    I["unload"] = [{"Sid": "UnloadToOwnAccount", "Effect": "Allow", "Action": ["s3:PutObject"], "Resource": ["arn:aws:s3:::ironbark-warehouse-exports/*"]}]
    # Account admins in other teams can grant their own principals anything in their own account.
    I["marketing"] = [{"Sid": "MarketingAnalystBroad", "Effect": "Allow", "Action": ["s3:*", "kms:Decrypt"], "Resource": ["*"]}]
    I["sandbox"] = [{"Sid": "SandboxAdminEverything", "Effect": "Allow", "Action": ["*"], "Resource": ["*"]}]
    I["outsider"] = [{"Sid": "OutsideAdminEverything", "Effect": "Allow", "Action": ["*"], "Resource": ["*"]}]
    I["analytics"] = []
    I["collector"] = []
    # Trust policy on the evidence reader role, inside the lake account only.
    cfg["resources"]["reader"]["policy"] = [
        {"Sid": "TrustLakeAdmins", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:root" % acct["L"]}, "Action": "sts:AssumeRole"}]
    # The warehouse shares with its own namespaces only.
    cfg["resources"]["share"]["granted"] = [acct["W"]]


def cross_identity(cfg, bucket_arn, key_arn, reader_arn, arn_role, acct):
    """Rung 3: the caller side of every planned cross-account request, plus the role's trust policy."""
    I = cfg["identity"]
    I["unload"] = I["unload"] + [
        {"Sid": "UnloadToLakeBucket", "Effect": "Allow", "Action": ["s3:PutObject"], "Resource": [bucket_arn + "/warehouse/shipments/*"]},
        {"Sid": "UseLakeKeyForUnload", "Effect": "Allow", "Action": ["kms:GenerateDataKey"], "Resource": [key_arn]}]
    I["collector"] = [{"Sid": "AssumeEvidenceReader", "Effect": "Allow", "Action": ["sts:AssumeRole"], "Resource": [reader_arn]}]
    cfg["resources"]["reader"]["policy"] = cfg["resources"]["reader"]["policy"] + [
        {"Sid": "TrustAuditCollector", "Effect": "Allow", "Principal": {"AWS": arn_role("collector")}, "Action": "sts:AssumeRole"}]


def resource_grants(cfg, bucket_arn, key_arn, reader_arn, arn_role, acct):
    """Rung 4: the owner side for the unload path: bucket policy + key policy statements."""
    cfg["resources"]["bucket"]["policy"] = [
        {"Sid": "AllowWarehouseUnload", "Effect": "Allow", "Principal": {"AWS": arn_role("unload")},
         "Action": ["s3:PutObject"], "Resource": [bucket_arn + "/warehouse/shipments/*"]}]
    cfg["resources"]["key"]["policy"] = cfg["resources"]["key"]["policy"] + [
        {"Sid": "AllowWarehouseUnloadKeyUse", "Effect": "Allow", "Principal": {"AWS": arn_role("unload")},
         "Action": ["kms:GenerateDataKey"], "Resource": "*"}]


def share_grants(cfg, acct):
    s = cfg["resources"]["share"]
    s["granted"] = [acct["W"], acct["L"]]
    s["authorized"] = [acct["L"]]
    s["associated"] = [acct["L"]]


def org_guard(cfg, bucket_arn, key_arn):
    guard = {"Effect": "Deny", "Principal": "*", "Condition": {"StringNotEqualsIfExists": {"aws:PrincipalOrgID": ORG}}}
    cfg["resources"]["bucket"]["policy"] = cfg["resources"]["bucket"]["policy"] + [
        dict(guard, Sid="DenyOutsideOrg", Action=["s3:*"], Resource=[bucket_arn, bucket_arn + "/*"])]
    cfg["resources"]["key"]["policy"] = cfg["resources"]["key"]["policy"] + [
        dict(guard, Sid="DenyOutsideOrgKeyUse", Action=["kms:*"], Resource="*")]
    cfg["trail"] = {"mode": "org", "local": [], "data": sorted(set(v for k, v in cfg["acct"].items() if k != "O")),
                    "store": cfg["acct"]["A"], "redshiftUserActivity": True}


def org_wide(cfg, bucket_arn, key_arn):
    """Anti-lever: replace the named grants with 'any principal in the organization'."""
    cfg["resources"]["bucket"]["policy"] = [st for st in cfg["resources"]["bucket"]["policy"] if st["Effect"] == "Deny"] + [
        {"Sid": "AllowAnyAccountInOrg", "Effect": "Allow", "Principal": "*", "Action": ["s3:GetObject", "s3:PutObject"],
         "Resource": [bucket_arn + "/*"], "Condition": {"StringEquals": {"aws:PrincipalOrgID": ORG}}}]
    keep = [st for st in cfg["resources"]["key"]["policy"] if st["Sid"] in ("EnableIAMUserPermissions", "DenyOutsideOrgKeyUse")]
    cfg["resources"]["key"]["policy"] = keep + [
        {"Sid": "AllowAnyAccountInOrgKeyUse", "Effect": "Allow", "Principal": "*", "Action": ["kms:Decrypt", "kms:GenerateDataKey"],
         "Resource": "*", "Condition": {"StringEquals": {"aws:PrincipalOrgID": ORG}}}]


def rung(rid, label, one=False, steps=0, anti=False, brk=False):
    acct = dict(ACCT)
    if one:
        for k in acct:
            if k != "O":
                acct[k] = ACCT["W"]
    cfg, b, k, r, ar = build(acct)
    same_account_identity(cfg, b, k, r, ar, acct)
    if one:  # a single-account team writes the planned grants as identity policy, no cross-account work at all
        cross_identity(cfg, b, k, r, ar, acct)
        cfg["identity"]["analytics"] = []
        cfg["resources"]["share"]["granted"] = [acct["W"]]
    if steps >= 3:
        cross_identity(cfg, b, k, r, ar, acct)
    if steps >= 4:
        resource_grants(cfg, b, k, r, ar, acct)
    if steps >= 5:
        share_grants(cfg, acct)
    if steps >= 6:
        org_guard(cfg, b, k)
    if anti:
        org_wide(cfg, b, k)
    if brk:
        s = cfg["resources"]["share"]
        s["granted"] = [acct["W"], ACCT["O"]]
        s["authorized"] = [ACCT["O"]]
        s["associated"] = [acct["L"], ACCT["O"]]  # assumed: the outside account's own admin associates what it is offered
    return {"id": rid, "label": label, "cfg": cfg}


RUNGS = [
    rung("one", "1 · Everything in one account", one=True),
    rung("split", "2 · Split accounts, no grants", steps=2),
    rung("trust", "3 · + Role trust and identity policies", steps=3),
    rung("unload", "4 · + Bucket policy and key policy", steps=4),
    rung("share", "5 · + Datashare authorised and associated", steps=5),
    rung("guard", "6 · + Organization guard and organization trail", steps=6),
    rung("orgwide", "Open the bucket and key to the whole organization", steps=6, anti=True),
    rung("typo", "Authorise the datashare to a mistyped account", steps=6, brk=True),
]

REQUESTS = [
    {"id": "unload", "label": "Nightly UNLOAD writes shipments Parquet into the lake bucket", "principal": "unload", "expect": "allow",
     "hops": [{"action": "s3:PutObject", "res": "bucket", "path": "/warehouse/shipments/part-0000.parquet", "copy": True},
              {"action": "kms:GenerateDataKey", "res": "key"}]},
    {"id": "glue", "label": "Lake Glue job reads the unloaded files", "principal": "glue", "expect": "allow",
     "hops": [{"action": "s3:GetObject", "res": "bucket", "path": "/warehouse/shipments/part-0000.parquet"},
              {"action": "kms:Decrypt", "res": "key"}]},
    {"id": "query", "label": "Lake analysts query the shipments datashare, live", "principal": "analytics", "expect": "allow",
     "hops": [{"action": "redshift:QueryDatashare", "res": "share"}]},
    {"id": "audit", "label": "Audit collector assumes the lake's evidence reader, then reads the unload manifest", "principal": "collector", "expect": "allow",
     "hops": [{"action": "sts:AssumeRole", "res": "reader"},
              {"action": "s3:GetObject", "res": "bucket", "path": "/warehouse/shipments/manifest", "as": "reader"},
              {"action": "kms:Decrypt", "res": "key", "as": "reader"}]},
    {"id": "mkt", "label": "Marketing account reads the unloaded files", "principal": "marketing", "expect": "block",
     "hops": [{"action": "s3:GetObject", "res": "bucket", "path": "/warehouse/shipments/part-0000.parquet"},
              {"action": "kms:Decrypt", "res": "key"}]},
    {"id": "sbshare", "label": "Sandbox account queries the shipments datashare", "principal": "sandbox", "expect": "block",
     "hops": [{"action": "redshift:QueryDatashare", "res": "share"}]},
    {"id": "sbassume", "label": "Sandbox admin assumes the lake's evidence reader", "principal": "sandbox", "expect": "block",
     "hops": [{"action": "sts:AssumeRole", "res": "reader"}]},
    {"id": "outside", "label": "Account 999988887777, outside the organization, queries the shipments datashare", "principal": "outsider",
     "expect": "block", "onlyIn": ["typo"], "hops": [{"action": "redshift:QueryDatashare", "res": "share"}]},
]

# Session 1: eight proposed flows. The engine decides inside or outside the estate from the two endpoints.
FLOWS = [
    ["Redshift UNLOAD from the warehouse account to the lake bucket", "W", "L", "copies files"],
    ["Lake analysts query the warehouse datashare", "W", "L", "no copy"],
    ["Organization trail delivers log files to the audit account", "L", "A", "copies log files"],
    ["Replicate the lake bucket into the sandbox account for testing", "L", "S", "copies files"],
    ["Authorise the datashare to a partner carrier's AWS account", "W", "O", "no copy"],
    ["Analyst downloads a query result to a laptop", "W", "NET", "copies a file"],
    ["Email a weekly CSV of late parcels to a customer", "L", "NET", "copies a file"],
    ["Marketing account reads gold tables through a bucket policy", "L", "M", "no copy"],
]

# Session 2: read two policies, predict the verdict. Each pair is evaluated by the same hop engine.
L, W, A = ACCT["L"], ACCT["W"], ACCT["A"]
O = "555555555555"  # a constructed vendor / partner account for session 2 only; 999988887777 stays reserved for the break
BARN = "arn:aws:s3:::" + BUCKET
PAIRS = [
    {"id": "silent", "label": "Role policy allows, bucket policy is silent",
     "caller": "arn:aws:iam::%s:role/ironbark-redshift-unload" % W, "action": "s3:PutObject", "resource": BARN + "/warehouse/shipments/part-0000.parquet", "type": "s3", "owner": L, "ctx": {},
     "identity": [{"Sid": "UnloadToLakeBucket", "Effect": "Allow", "Action": "s3:PutObject", "Resource": BARN + "/warehouse/shipments/*"}],
     "policy": [{"Sid": "AllowGlueRead", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:role/ironbark-glue-raw-reader" % L}, "Action": "s3:GetObject", "Resource": BARN + "/*"}]},
    {"id": "both", "label": "Both sides name each other",
     "caller": "arn:aws:iam::%s:role/ironbark-redshift-unload" % W, "action": "s3:PutObject", "resource": BARN + "/warehouse/shipments/part-0000.parquet", "type": "s3", "owner": L, "ctx": {},
     "identity": [{"Sid": "UnloadToLakeBucket", "Effect": "Allow", "Action": "s3:PutObject", "Resource": BARN + "/warehouse/shipments/*"}],
     "policy": [{"Sid": "AllowWarehouseUnload", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:role/ironbark-redshift-unload" % W}, "Action": "s3:PutObject", "Resource": BARN + "/warehouse/shipments/*"}]},
    {"id": "rootonly", "label": "Bucket policy trusts the whole warehouse account, role policy is silent",
     "caller": "arn:aws:iam::%s:role/ironbark-bi-refresh" % W, "action": "s3:GetObject", "resource": BARN + "/warehouse/shipments/part-0000.parquet", "type": "s3", "owner": L, "ctx": {},
     "identity": [{"Sid": "ReadWarehouseExports", "Effect": "Allow", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::ironbark-warehouse-exports/*"}],
     "policy": [{"Sid": "AllowWarehouseAccount", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:root" % W}, "Action": "s3:GetObject", "Resource": BARN + "/*"}]},
    {"id": "deny", "label": "Both allow, and the bucket also carries an organization guard",
     "caller": "arn:aws:iam::%s:role/partner-loader" % O, "action": "s3:GetObject", "resource": BARN + "/warehouse/shipments/part-0000.parquet", "type": "s3", "owner": L, "ctx": {},
     "identity": [{"Sid": "PartnerReadsEverything", "Effect": "Allow", "Action": "s3:GetObject", "Resource": "*"}],
     "policy": [{"Sid": "AllowPartnerRead", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:root" % O}, "Action": "s3:GetObject", "Resource": BARN + "/*"},
                {"Sid": "DenyOutsideOrg", "Effect": "Deny", "Principal": "*", "Action": "s3:*", "Resource": BARN + "/*", "Condition": {"StringNotEqualsIfExists": {"aws:PrincipalOrgID": ORG}}}]},
    {"id": "extid", "label": "A vendor assumes Ironbark's role, but sends the wrong external ID",
     "caller": "arn:aws:iam::%s:role/vendor-monitoring" % O, "action": "sts:AssumeRole", "resource": "arn:aws:iam::%s:role/vendor-cost-reader" % L, "type": "role", "owner": L,
     "ctx": {"sts:ExternalId": "ironbark-7781"},
     "identity": [{"Sid": "AssumeCustomerRoles", "Effect": "Allow", "Action": "sts:AssumeRole", "Resource": "*"}],
     "policy": [{"Sid": "TrustVendorWithExternalId", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:root" % O}, "Action": "sts:AssumeRole",
                 "Condition": {"StringEquals": {"sts:ExternalId": "vX9-ironbark-4471"}}}]},
]

# Session 4: the unload path with a key policy that is missing its cross-account statement.
KEYPOL = {
    "start": [
        {"Sid": "EnableIAMUserPermissions", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:root" % L}, "Action": "kms:*", "Resource": "*"},
        {"Sid": "AllowLakeGlueDecrypt", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:role/ironbark-glue-raw-reader" % L}, "Action": "kms:Decrypt", "Resource": "*"}],
    "fix": {"Sid": "AllowWarehouseUnloadKeyUse", "Effect": "Allow", "Principal": {"AWS": "arn:aws:iam::%s:role/ironbark-redshift-unload" % W}, "Action": "kms:GenerateDataKey", "Resource": "*"},
}

# Session 5: six CloudTrail questions. The answer is computed from the engine's records for that hop.
EVENTS = [
    {"id": "e1", "label": "AssumeRole: the audit collector becomes the lake's evidence reader", "rung": "guard", "req": "audit", "hop": 0},
    {"id": "e2", "label": "GenerateDataKey: the nightly UNLOAD asks the lake key for a data key", "rung": "guard", "req": "unload", "hop": 1},
    {"id": "e3", "label": "PutObject: the UNLOAD writes a file, per-account trails with management events only", "rung": "unload", "req": "unload", "hop": 0},
    {"id": "e4", "label": "PutObject: the same write, organization trail with S3 data events on", "rung": "guard", "req": "unload", "hop": 0},
    {"id": "e5", "label": "AssumeRole, denied: the sandbox admin tries the evidence reader", "rung": "guard", "req": "sbassume", "hop": 0},
    {"id": "e6", "label": "PutObject: only the lake account's trail logs S3 data events", "rung": "unload", "req": "unload", "hop": 0, "data": ["L"]},
]

DATA = {
    "meta": {"case": "Constructed Ironbark Freight example", "org": ORG, "region": REGION, "read": "2026-11-30",
             "accounts": ACCT, "names": NAMES, "orgMembers": [k for k in ACCT if k != "O"]},
    "rungs": RUNGS, "requests": REQUESTS, "flows": FLOWS, "pairs": PAIRS, "keypol": KEYPOL, "events": EVENTS,
}

if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "..", "assets", "xas-sample.js")
    body = json.dumps(DATA, sort_keys=True, separators=(",", ":"))
    with open(out, "w") as f:
        f.write("/* CONSTRUCTED Ironbark Freight cross-account config. Generated by materials/build_xas_sample.py; do not edit by hand. */\n")
        f.write("window.XAS_DATA = " + body + ";\n")
    print(out, len(body), "bytes")
