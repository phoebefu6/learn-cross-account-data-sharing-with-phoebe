"""Python reference for the cross-account path bench. Re-implements, independently of assets/xas-live.js,
the documented evaluation: explicit deny first; across accounts BOTH the caller's identity policy and the
owner's resource policy must allow; inside one account one allow is enough, except that a trust policy or
a KMS key policy must allow the caller itself or enable IAM policies that do. Prints the canon JSON.
Usage: python3 materials/xas_reference.py > py.json   (then compare-ladder.py py.json node.json)
"""
import copy, fnmatch, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
raw = open(os.path.join(HERE, "..", "assets", "xas-sample.js")).read()
D = json.loads(raw[raw.index("{"): raw.rindex(";")])
M = D["meta"]
POLICY = {"s3": "bucket policy", "kms": "key policy", "role": "trust policy", "datashare": "datashare authorisation"}


def lst(x):
    return [] if x is None else (x if isinstance(x, list) else [x])


def glob(p, s):
    return re.match(fnmatch.translate(p), s) is not None


def any_glob(pats, v):
    return any(glob(p, v) for p in lst(pats))


def cond_holds(cond, ctx):
    for op in sorted(cond or {}):
        for k in sorted(cond[op]):
            vals, present, base = lst(cond[op][k]), k in ctx, op
            if op.endswith("IfExists"):
                if not present:
                    continue
                base = op[:-8]
            if base == "StringEquals":
                ok = present and ctx[k] in vals
            elif base == "StringNotEquals":
                ok = (not present) or ctx[k] not in vals
            elif base == "StringLike":
                ok = present and any(glob(v, ctx[k]) for v in vals)
            elif base == "StringNotLike":
                ok = (not present) or not any(glob(v, ctx[k]) for v in vals)
            else:
                ok = False
            if not ok:
                return False
    return True


def principal_match(pr, caller):
    if pr == "*":
        return "direct"
    best = None
    for v in lst((pr or {}).get("AWS") if isinstance(pr, dict) else None):
        if v == "*" or v == caller["arn"]:
            best = "direct"
        elif best != "direct" and v in ("arn:aws:iam::%s:root" % caller["account"], caller["account"]):
            best = "account"
    return best


def member(cfg, a):
    return bool(cfg["accounts"].get(a, {}).get("org"))


def context(cfg, caller, extra):
    c = {"aws:PrincipalAccount": caller["account"], "aws:PrincipalArn": caller["arn"]}
    if member(cfg, caller["account"]):
        c["aws:PrincipalOrgID"] = M["org"]
    c.update(extra or {})
    return c


def side(stmts, action, resource, ctx, caller, is_res):
    out = {"deny": None, "allow": None, "how": None}
    for st in lst(stmts):
        if not any_glob(st.get("Action"), action):
            continue
        if "Resource" in st and not any_glob(st["Resource"], resource):
            continue
        if st.get("Condition") and not cond_holds(st["Condition"], ctx):
            continue
        how = principal_match(st.get("Principal"), caller) if is_res else "identity"
        if not how:
            continue
        sid = st.get("Sid") or "(no Sid)"
        if st["Effect"] == "Deny":
            out["deny"] = out["deny"] or sid
        elif st["Effect"] == "Allow":
            if not out["allow"] or (out["how"] == "account" and how == "direct"):
                out["allow"], out["how"] = sid, how
    return out


def decide(c, fault=None):
    I = side(c["identity"], c["action"], c["resource"], c["ctx"], c["caller"], False)
    R = side(c["policy"], c["action"], c["resource"], c["ctx"], c["caller"], True)
    cross = c["caller"]["account"] != c["owner"]
    r = {"allowed": False, "side": "", "sid": ""}
    if fault != "nodeny" and (I["deny"] or R["deny"]):
        r["side"] = "owner" if R["deny"] else "caller"
        r["sid"] = R["deny"] or I["deny"]
        return r
    cok, ook = bool(I["allow"]), bool(R["allow"])
    if cross and fault != "union":
        r["allowed"] = cok and ook
        if r["allowed"]:
            r["side"], r["sid"] = "both", I["allow"] + " + " + R["allow"]
        else:
            r["side"] = "both" if (not cok and not ook) else ("owner" if not ook else "caller")
        return r
    explicit = c["type"] in ("kms", "role")
    r["allowed"] = ((ook and R["how"] == "direct") or (ook and cok)) if explicit else (cok or (ook and R["how"] == "direct"))
    if r["allowed"]:
        r["side"] = "both" if (cok and ook) else ("caller" if cok else "owner")
        r["sid"] = (I["allow"] + " + " + R["allow"]) if (cok and ook) else (I["allow"] or R["allow"])
    else:
        r["side"] = "owner" if explicit else "both"
    return r


def logs(cfg, a, kind):
    t = cfg["trail"]
    if t["mode"] == "org":
        if not member(cfg, a) or (kind == "data" and a not in t["data"]):
            return None
        return t["store"]
    if a not in t["local"] or (kind == "data" and a not in t["data"]):
        return None
    return a


def uniq(xs):
    out = []
    for x in xs:
        if x not in out:
            out.append(x)
    return out


def records(cfg, caller, owner, action, typ, allowed):
    name = action.split(":")[1]
    if typ == "datashare":
        if allowed and cfg["trail"]["redshiftUserActivity"] and member(cfg, caller):
            return [[caller, "query text (Redshift user activity log)", caller]]
        return []
    if typ == "s3":
        kind, who = "data", uniq([caller, owner])
    else:
        kind = "mgmt"
        who = uniq([caller, owner]) if (allowed or caller == owner) else [caller]
    out = []
    for a in who:
        s = logs(cfg, a, kind)
        if s:
            out.append([a, name + ("" if allowed else " (AccessDenied)"), s])
    return out


def share_hop(cfg, p):
    s = cfg["resources"]["share"]
    cross = p["account"] != s["account"]
    granted = p["account"] in s["granted"]
    auth = (not cross) or p["account"] in s["authorized"]
    assoc = (not cross) or p["account"] in s["associated"]
    enc = (not cross) or (s["encrypted"]["producer"] and s["encrypted"]["consumer"])
    if not granted or not auth:
        return {"allowed": False, "side": "both" if not assoc else "owner", "sid": ""}
    if not assoc:
        return {"allowed": False, "side": "caller", "sid": ""}
    if not enc:
        return {"allowed": False, "side": "owner", "sid": ""}
    return {"allowed": True, "side": "both", "sid": "authorised + associated" if cross else "namespace grant"}


def principal(cfg, k):
    p = cfg["principals"][k]
    return {"key": k, "arn": p["arn"], "account": p["account"]}


def eval_request(cfg, q, fault=None):
    who, hops, allowed, copies = principal(cfg, q["principal"]), [], True, 0
    for h in q["hops"]:
        p = principal(cfg, h["as"]) if h.get("as") else who
        res = cfg["resources"][h["res"]]
        if res["type"] == "datashare":
            r = share_hop(cfg, p)
        else:
            r = decide({"caller": {"arn": p["arn"], "account": p["account"]}, "owner": res["account"], "action": h["action"],
                        "type": res["type"], "resource": res["arn"] + h.get("path", ""), "identity": cfg["identity"][p["key"]],
                        "policy": res["policy"], "ctx": context(cfg, p, {})}, fault)
        r.update({"action": h["action"], "caller": p["account"], "owner": res["account"]})
        r["records"] = records(cfg, p["account"], res["account"], h["action"], res["type"], r["allowed"])
        hops.append(r)
        if not r["allowed"]:
            allowed = False
            break
        if h.get("copy"):
            copies += 1
    return {"id": q["id"], "req": q, "allowed": allowed, "hops": hops, "copies": copies if allowed else 0}


def rung(rid):
    return next(r for r in D["rungs"] if r["id"] == rid)


def exposure(cfg):
    b, k, out = cfg["resources"]["bucket"], cfg["resources"]["key"], []
    for a in uniq(sorted(x for x in cfg["accounts"] if member(cfg, x) and x != b["account"])):
        caller = {"arn": "arn:aws:iam::%s:role/any-role" % a, "account": a}
        ctx = context(cfg, caller, {})
        sb = side(b["policy"], "s3:GetObject", b["arn"] + "/warehouse/shipments/part-0000.parquet", ctx, caller, True)
        sk = side(k["policy"], "kms:Decrypt", k["arn"], ctx, caller, True)
        if sb["allow"] and not sb["deny"] and sk["allow"] and not sk["deny"]:
            out.append(a)
    return out


def evidence(cfg, row):
    complete = all(len(h["records"]) > 0 for h in row["hops"])
    a = cfg["acct"]["A"]
    in_audit = a != cfg["acct"]["L"] and a != cfg["acct"]["W"] and all(any(r[2] == a for r in h["records"]) for h in row["hops"])
    accts = sorted(uniq([r[0] for h in row["hops"] for r in h["records"]]))
    return {"complete": complete, "inAudit": in_audit, "accounts": accts}


def run(rid, fault=None, cfg=None):
    cfg = cfg or rung(rid)["cfg"]
    s = {"planned": 0, "plannedTotal": 0, "held": 0, "heldTotal": 0, "copies": 0, "complete": 0, "inAudit": 0, "outside": [], "rows": []}
    for q in D["requests"]:
        if q.get("onlyIn") and rid not in q["onlyIn"]:
            continue
        r = eval_request(cfg, q, fault)
        r["ev"] = evidence(cfg, r)
        s["rows"].append(r)
        if q["expect"] == "allow":
            s["plannedTotal"] += 1
            if r["allowed"]:
                s["planned"] += 1
                s["complete"] += r["ev"]["complete"]
                s["inAudit"] += r["ev"]["inAudit"]
        else:
            s["heldTotal"] += 1
            s["held"] += not r["allowed"]
        s["copies"] += r["copies"]
        acct = cfg["principals"][q["principal"]]["account"]
        if r["allowed"] and not member(cfg, acct) and acct not in s["outside"]:
            s["outside"].append(acct)
    s["exposed"] = exposure(cfg)
    return s


def flow(f):
    if f[2] == "NET":
        return False
    return f[1] in M["orgMembers"] and f[2] in M["orgMembers"]


def pair_eval(p, fault=None):
    cfg = {"accounts": {M["accounts"][k]: {"org": True} for k in M["orgMembers"]}}
    caller = {"arn": p["caller"], "account": p["caller"].split(":")[4]}
    return decide({"caller": caller, "owner": p["owner"], "action": p["action"], "type": p["type"], "resource": p["resource"],
                   "identity": p["identity"], "policy": p["policy"], "ctx": context(cfg, caller, p["ctx"])}, fault)


def keypol(policy, managed):
    cfg = copy.deepcopy(rung("unload")["cfg"])
    cfg["resources"]["key"]["policy"] = policy
    q = next(r for r in D["requests"] if r["id"] == "unload")
    row = eval_request(cfg, q)
    if managed and row["hops"][0]["allowed"]:
        row["hops"] = row["hops"][:1] + [{"action": "kms:GenerateDataKey", "allowed": False, "side": "owner"}]
        row["allowed"] = False
    return {"allowed": row["allowed"], "hops": [[h["action"], h["allowed"], h["side"]] for h in row["hops"]]}


STEPS = [("create", None, "No consumers yet"), ("grant", "create", "Pending authorization"), ("authorize", "grant", "Authorized"),
         ("associate", "authorize", "Active"), ("database", "associate", "Active")]


def handshake(order):
    done, out, status = set(), [], "No datashare"
    for i in order:
        _, needs, st = next(s for s in STEPS if s[0] == i)
        if needs and needs not in done:
            out.append((False, status))
            continue
        done.add(i)
        status = st
        out.append((True, status))
    return out, all(s[0] in done for s in STEPS)


def event_answer(e):
    cfg = copy.deepcopy(rung(e["rung"])["cfg"])
    if e.get("data"):
        cfg["trail"]["data"] = [cfg["acct"][k] for k in e["data"]]
    q = next(r for r in D["requests"] if r["id"] == e["req"])
    h = eval_request(cfg, q)["hops"][e["hop"]]
    accts = [r[0] for r in h["records"]]
    c, o = h["caller"] in accts, h["owner"] in accts
    return "both" if c and o else "caller" if c else "owner" if o else "neither"


def canon():
    c = {"rungs": {}, "flows": [flow(f) for f in D["flows"]], "pairs": {}, "keypol": {}, "handshake": {}, "events": {}}
    for rg in D["rungs"]:
        s = run(rg["id"])
        c["rungs"][rg["id"]] = {k: s[k] for k in ("planned", "plannedTotal", "held", "heldTotal", "copies", "complete", "inAudit", "outside", "exposed")}
        c["rungs"][rg["id"]]["rows"] = [{"id": r["id"], "allowed": r["allowed"], "evidence": r["ev"],
                                         "hops": [{"action": h["action"], "allowed": h["allowed"], "side": h["side"], "sid": h["sid"], "records": h["records"]} for h in r["hops"]]}
                                        for r in s["rows"]]
    for p in D["pairs"]:
        r = pair_eval(p)
        c["pairs"][p["id"]] = {"allowed": r["allowed"], "side": r["side"], "sid": r["sid"]}
    fixed = D["keypol"]["start"] + [D["keypol"]["fix"]]
    c["keypol"] = {"start": keypol(D["keypol"]["start"], False), "fixed": keypol(fixed, False), "managed": keypol(fixed, True)}
    g, gq = handshake(["create", "grant", "authorize", "associate", "database"])
    e, eq = handshake(["create", "grant", "associate"])
    c["handshake"] = {"good": [s[1] for s in g], "goodQuery": gq, "early": [s[0] for s in e], "earlyQuery": eq}
    c["events"] = {ev["id"]: event_answer(ev) for ev in D["events"]}
    return c


if __name__ == "__main__":
    json.dump(canon(), sys.stdout, indent=1)
