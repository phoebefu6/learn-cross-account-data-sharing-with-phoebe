/* learn-cross-account-data-sharing-with-phoebe - the cross-account path bench and the session exercises.
   ENGINE: evaluates a request crossing an account line the way AWS documents it: the caller side
   (identity policy in the caller's account) and the owner side (bucket policy, key policy, trust policy
   or datashare authorisation in the owner's account), explicit deny first, both sides required across
   accounts, the same-account union rule with its trust-policy and key-policy exception. It prints which
   side and which statement decided, the hop-by-hop path, and the CloudTrail records each account keeps.
   The config is the Constructed Ironbark Freight example (assets/xas-sample.js). The python twin is
   materials/xas_reference.py; both print the same canon. */
(function () {
  "use strict";
  var D = window.XAS_DATA, M = D.meta;

  /* ---------- policy grammar ---------- */
  function list(x) { return x === undefined || x === null ? [] : (Array.isArray(x) ? x : [x]); }
  function keys(o) { return Object.keys(o || {}).sort(); }
  function glob(pat, s) {
    var re = "^" + String(pat).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$";
    return new RegExp(re).test(String(s));
  }
  function anyGlob(pats, v) { return list(pats).some(function (p) { return glob(p, v); }); }
  function condHolds(cond, ctx) {
    return keys(cond).every(function (op) {
      return keys(cond[op]).every(function (k) {
        var vals = list(cond[op][k]), present = Object.prototype.hasOwnProperty.call(ctx, k), base = op;
        if (/IfExists$/.test(op)) { if (!present) return true; base = op.replace(/IfExists$/, ""); }
        if (base === "StringEquals") return present && vals.indexOf(ctx[k]) !== -1;
        if (base === "StringNotEquals") return !present || vals.indexOf(ctx[k]) === -1;
        if (base === "StringLike") return present && vals.some(function (v) { return glob(v, ctx[k]); });
        if (base === "StringNotLike") return !present || !vals.some(function (v) { return glob(v, ctx[k]); });
        return false;
      });
    });
  }
  function principalMatch(pr, caller) {
    if (pr === "*") return "direct";
    var best = null;
    list(pr && pr.AWS).forEach(function (v) {
      if (v === "*" || v === caller.arn) best = "direct";
      else if (best !== "direct" && (v === "arn:aws:iam::" + caller.account + ":root" || v === caller.account)) best = "account";
    });
    return best;
  }
  function isMember(cfg, acct) { var a = cfg.accounts[acct]; return !!(a && a.org); }
  function context(cfg, caller, extra) {
    var c = { "aws:PrincipalAccount": caller.account, "aws:PrincipalArn": caller.arn };
    if (isMember(cfg, caller.account)) c["aws:PrincipalOrgID"] = M.org;
    keys(extra).forEach(function (k) { c[k] = extra[k]; });
    return c;
  }
  /* One side's statements -> first matching Deny, first matching Allow (and how the principal matched). */
  function side(stmts, action, resource, ctx, caller, isResource) {
    var out = { deny: null, allow: null, how: null, condFail: null };
    list(stmts).forEach(function (st) {
      if (!anyGlob(st.Action, action)) return;
      if (st.Resource !== undefined && !anyGlob(st.Resource, resource)) return;
      var how = isResource ? principalMatch(st.Principal, caller) : "identity";
      if (!how) return;
      if (st.Condition && !condHolds(st.Condition, ctx)) { if (st.Effect === "Allow" && !out.condFail) out.condFail = st.Sid || "(no Sid)"; return; }
      if (st.Effect === "Deny") { if (!out.deny) out.deny = st.Sid || "(no Sid)"; }
      else if (st.Effect === "Allow") {
        if (!out.allow || (out.how === "account" && how === "direct")) { out.allow = st.Sid || "(no Sid)"; out.how = how; }
      }
    });
    return out;
  }
  var POLICY = { s3: "bucket policy", kms: "key policy", role: "trust policy", datashare: "datashare authorisation" };

  /* Evaluate one call. faults: "union" treats a cross-account call like a same-account one; "nodeny" ignores Deny. */
  function decide(c, fault) {
    var I = side(c.identity, c.action, c.resource, c.ctx, c.caller, false);
    var R = side(c.policy, c.action, c.resource, c.ctx, c.caller, true);
    var cross = c.caller.account !== c.owner, pol = POLICY[c.type];
    var r = { cross: cross, callerSid: I.allow, ownerSid: R.allow, allowed: false, side: "", sid: "", why: "" };
    if (fault !== "nodeny" && (I.deny || R.deny)) {
      r.side = R.deny ? "owner" : "caller"; r.sid = R.deny || I.deny;
      r.why = "Explicit deny: statement " + r.sid + " in the " + (R.deny ? pol : "identity policy") + ". An explicit deny overrides any allow.";
      return r;
    }
    var callerOk = !!I.allow, ownerOk = !!R.allow;
    if (cross && fault !== "union") {
      r.allowed = callerOk && ownerOk;
      if (r.allowed) { r.side = "both"; r.sid = I.allow + " + " + R.allow; r.why = "Both sides said yes: identity policy statement " + I.allow + " in " + c.caller.account + ", " + pol + " statement " + R.allow + " in " + c.owner + "."; }
      else if (!callerOk && !ownerOk) { r.side = "both"; r.why = "Neither side said yes: no identity policy statement in " + c.caller.account + " and no " + pol + " statement in " + c.owner + " allows this call."; }
      else if (!ownerOk) { r.side = "owner"; r.why = "Caller side said yes (" + I.allow + "), owner side did not: " + (R.condFail ? pol + " statement " + R.condFail + " names this caller, but its condition does not hold for this request." : "no " + pol + " statement in " + c.owner + " names this caller."); }
      else { r.side = "caller"; r.why = "Owner side said yes (" + R.allow + "), caller side did not: no identity policy statement in " + c.caller.account + " allows this call."; }
      return r;
    }
    var explicitOnly = c.type === "kms" || c.type === "role";
    if (explicitOnly) r.allowed = (ownerOk && R.how === "direct") || (ownerOk && callerOk);
    else r.allowed = callerOk || (ownerOk && R.how === "direct");
    if (r.allowed) {
      r.side = (callerOk && ownerOk) ? "both" : (callerOk ? "caller" : "owner");
      r.sid = (callerOk && ownerOk) ? I.allow + " + " + R.allow : (I.allow || R.allow);
      r.why = (cross ? "" : "Same account: ") + (explicitOnly ? "the " + pol + " allows it" + (R.how === "account" ? " by enabling IAM policies, and identity policy statement " + I.allow + " allows it." : " directly (" + R.allow + ").") : "one allow on either side is enough inside one account (" + r.sid + ").");
    } else {
      r.side = explicitOnly ? "owner" : "both";
      r.why = (cross ? "" : "Same account: ") + (explicitOnly ? "a " + pol + " must allow the caller itself, or enable IAM policies that do; " + (ownerOk ? "identity policy is silent." : "it does neither.") : "no statement on either side allows this call.");
    }
    return r;
  }

  /* ---------- CloudTrail records ---------- */
  function logs(cfg, acct, kind) {
    var t = cfg.trail;
    if (t.mode === "org") { if (!isMember(cfg, acct)) return null; if (kind === "data" && t.data.indexOf(acct) === -1) return null; return t.store; }
    if (t.local.indexOf(acct) === -1) return null;
    if (kind === "data" && t.data.indexOf(acct) === -1) return null;
    return acct;
  }
  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }
  function records(cfg, caller, owner, action, type, allowed) {
    var name = action.split(":")[1], out = [], who, kind;
    if (type === "datashare") {
      if (allowed && cfg.trail.redshiftUserActivity && isMember(cfg, caller)) out.push([caller, "query text (Redshift user activity log)", caller]);
      return out;
    }
    if (type === "s3") { kind = "data"; who = uniq([caller, owner]); }
    else { kind = "mgmt"; who = (allowed || caller === owner) ? uniq([caller, owner]) : [caller]; }
    who.forEach(function (a) { var s = logs(cfg, a, kind); if (s) out.push([a, name + (allowed ? "" : " (AccessDenied)"), s]); });
    return out;
  }

  /* ---------- requests ---------- */
  function hopCall(cfg, p, hop, extra) {
    var res = cfg.resources[hop.res];
    return { caller: { arn: p.arn, account: p.account }, owner: res.account, action: hop.action, type: res.type,
             resource: res.arn + (hop.path || ""), identity: cfg.identity[p.key], policy: res.policy, ctx: context(cfg, p, extra || {}) };
  }
  function shareHop(cfg, p) {
    var s = cfg.resources.share, cross = p.account !== s.account, r = { cross: cross, allowed: false, side: "", sid: "", why: "", callerSid: null, ownerSid: null };
    var granted = s.granted.indexOf(p.account) !== -1, auth = !cross || s.authorized.indexOf(p.account) !== -1, assoc = !cross || s.associated.indexOf(p.account) !== -1;
    var enc = !cross || (s.encrypted.producer && s.encrypted.consumer);
    if (!granted || !auth) { r.side = (!assoc) ? "both" : "owner"; r.why = "The producer has not " + (!granted ? "granted usage on " : "authorised ") + "the datashare to account " + p.account + (!assoc ? ", and no consumer admin there has associated it." : "."); return r; }
    if (!assoc) { r.side = "caller"; r.ownerSid = "authorised"; r.why = "Authorised by the producer, but no consumer admin in " + p.account + " has associated the datashare yet."; return r; }
    if (!enc) { r.side = "owner"; r.why = "Across accounts both the producer and the consumer must be encrypted."; return r; }
    r.allowed = true; r.side = "both"; r.ownerSid = "authorised"; r.callerSid = "associated"; r.sid = cross ? "authorised + associated" : "namespace grant";
    r.why = cross ? "Both sides said yes: the producer authorised account " + p.account + " and its admin associated the share. The data stays in " + s.account + "; no copy." : "Same account: a namespace consumer needs no authorisation step.";
    return r;
  }
  function principal(cfg, key) { var p = cfg.principals[key]; return { key: key, arn: p.arn, account: p.account }; }
  function evalRequest(cfg, q, fault) {
    var who = principal(cfg, q.principal), hops = [], allowed = true, copies = 0;
    for (var i = 0; i < q.hops.length; i++) {
      var h = q.hops[i], p = h.as ? principal(cfg, h.as) : who, res = cfg.resources[h.res], r;
      if (res.type === "datashare") r = shareHop(cfg, p);
      else r = decide(hopCall(cfg, p, h), fault);
      r.action = h.action; r.res = h.res; r.caller = p.account; r.owner = res.account; r.as = p.arn;
      r.records = records(cfg, p.account, res.account, h.action, res.type, r.allowed);
      hops.push(r);
      if (!r.allowed) { allowed = false; break; }
      if (h.copy) copies++;
    }
    return { id: q.id, req: q, allowed: allowed, hops: hops, copies: allowed ? copies : 0, last: hops[hops.length - 1] };
  }
  function rung(id) { for (var i = 0; i < D.rungs.length; i++) if (D.rungs[i].id === id) return D.rungs[i]; return null; }
  function exposure(cfg) {
    var b = cfg.resources.bucket, k = cfg.resources.key, names = [];
    uniq(keys(cfg.accounts).filter(function (a) { return isMember(cfg, a) && a !== b.account; })).forEach(function (a) {
      var caller = { arn: "arn:aws:iam::" + a + ":role/any-role", account: a }, ctx = context(cfg, caller, {});
      var sb = side(b.policy, "s3:GetObject", b.arn + "/warehouse/shipments/part-0000.parquet", ctx, caller, true);
      var sk = side(k.policy, "kms:Decrypt", k.arn, ctx, caller, true);
      if (sb.allow && !sb.deny && sk.allow && !sk.deny) names.push(a);
    });
    return names;
  }
  function evidence(cfg, row) {
    var complete = row.hops.every(function (h) { return h.records.length > 0; });
    var audit = cfg.acct.A;
    var inAudit = audit !== cfg.acct.L && audit !== cfg.acct.W && row.hops.every(function (h) { return h.records.some(function (r) { return r[2] === audit; }); });
    var accts = uniq([].concat.apply([], row.hops.map(function (h) { return h.records.map(function (r) { return r[0]; }); }))).sort();
    return { complete: complete, inAudit: inAudit, accounts: accts };
  }
  function run(id, fault, cfgOverride) {
    var rg = rung(id), cfg = cfgOverride || rg.cfg, rows = [];
    D.requests.forEach(function (q) { if (q.onlyIn && q.onlyIn.indexOf(id) === -1) return; var r = evalRequest(cfg, q, fault); r.ev = evidence(cfg, r); rows.push(r); });
    var s = { id: id, rows: rows, planned: 0, plannedTotal: 0, held: 0, heldTotal: 0, copies: 0, complete: 0, inAudit: 0, outside: [] };
    rows.forEach(function (r) {
      if (r.req.expect === "allow") { s.plannedTotal++; if (r.allowed) { s.planned++; if (r.ev.complete) s.complete++; if (r.ev.inAudit) s.inAudit++; } }
      else { s.heldTotal++; if (!r.allowed) s.held++; }
      s.copies += r.copies;
      var acct = cfg.principals[r.req.principal].account;
      if (r.allowed && !isMember(cfg, acct) && s.outside.indexOf(acct) === -1) s.outside.push(acct);
    });
    s.exposed = exposure(cfg);
    return s;
  }

  /* ---------- session exercises ---------- */
  function flow(f) {
    var a = M.accounts[f[1]], b = f[2] === "NET" ? null : M.accounts[f[2]];
    var inside = !!b && M.orgMembers.indexOf(f[1]) !== -1 && M.orgMembers.indexOf(f[2]) !== -1;
    return { inside: inside, from: a, to: b, fromName: M.names[f[1]], toName: f[2] === "NET" ? "off AWS" : M.names[f[2]] };
  }
  function pairEval(p, identity, policy, fault) {
    var cfgLike = { accounts: {} };
    M.orgMembers.forEach(function (k) { cfgLike.accounts[M.accounts[k]] = { org: true }; });
    var caller = { arn: p.caller, account: p.caller.split(":")[4] };
    return decide({ caller: caller, owner: p.owner, action: p.action, type: p.type, resource: p.resource, identity: identity, policy: policy, ctx: context(cfgLike, caller, p.ctx) }, fault);
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function keypolCheck(policy, managed) {
    var cfg = clone(rung("unload").cfg);
    cfg.resources.key.policy = policy;
    var q = D.requests.filter(function (r) { return r.id === "unload"; })[0], row = evalRequest(cfg, q, null);
    if (managed) {
      if (row.hops[0].allowed) {
        row.hops[1] = { action: "kms:GenerateDataKey", allowed: false, side: "owner", sid: "", cross: true, caller: cfg.acct.W, owner: cfg.acct.L, records: [],
          why: "The lake bucket encrypts with the AWS managed key aws/s3. Objects encrypted with an AWS managed key can't be shared cross-account; only a customer managed key can carry a key policy that names another account." };
        row.allowed = false; row.last = row.hops[1];
      }
    }
    return row;
  }
  var STEPS = [
    { id: "create", who: "Producer database admin (warehouse 111122223333)", needs: null, status: "No consumers yet" },
    { id: "grant", who: "Producer database admin (warehouse 111122223333)", needs: "create", status: "Pending authorization" },
    { id: "authorize", who: "Producer account admin (warehouse 111122223333)", needs: "grant", status: "Authorized" },
    { id: "associate", who: "Consumer account admin (lake 444455556666)", needs: "authorize", status: "Active" },
    { id: "database", who: "Consumer database admin (lake 444455556666)", needs: "associate", status: "Active" }
  ];
  function handshake(order) {
    var done = {}, out = [], status = "No datashare";
    order.forEach(function (id) {
      var st = STEPS.filter(function (s) { return s.id === id; })[0];
      if (st.needs && !done[st.needs]) { out.push({ id: id, ok: false, status: status, needs: st.needs }); return; }
      done[id] = true; status = st.status; out.push({ id: id, ok: true, status: status, needs: null });
    });
    return { steps: out, query: !!(done.create && done.grant && done.authorize && done.associate && done.database), status: status };
  }
  function eventAnswer(e) {
    var cfg = clone(rung(e.rung).cfg);
    if (e.data) cfg.trail.data = e.data.map(function (k) { return cfg.acct[k]; });
    var q = D.requests.filter(function (r) { return r.id === e.req; })[0], row = evalRequest(cfg, q, null), h = row.hops[e.hop];
    var accts = h.records.map(function (r) { return r[0]; }), c = accts.indexOf(h.caller) !== -1, o = accts.indexOf(h.owner) !== -1;
    return { answer: c && o ? "both" : c ? "caller" : o ? "owner" : "neither", caller: h.caller, owner: h.owner, allowed: h.allowed, records: h.records };
  }

  /* ---------- canon + self-test ---------- */
  function slim(s) {
    return { planned: s.planned, plannedTotal: s.plannedTotal, held: s.held, heldTotal: s.heldTotal, copies: s.copies, complete: s.complete, inAudit: s.inAudit,
      outside: s.outside, exposed: s.exposed,
      rows: s.rows.map(function (r) { return { id: r.id, allowed: r.allowed, evidence: r.ev, hops: r.hops.map(function (h) { return { action: h.action, allowed: h.allowed, side: h.side, sid: h.sid, records: h.records }; }) }; }) };
  }
  function canon() {
    var c = { rungs: {}, flows: [], pairs: {}, keypol: {}, handshake: {}, events: {} };
    D.rungs.forEach(function (rg) { c.rungs[rg.id] = slim(run(rg.id)); });
    D.flows.forEach(function (f) { c.flows.push(flow(f).inside); });
    D.pairs.forEach(function (p) { var r = pairEval(p, p.identity, p.policy); c.pairs[p.id] = { allowed: r.allowed, side: r.side, sid: r.sid }; });
    var fixed = D.keypol.start.concat([D.keypol.fix]);
    [["start", D.keypol.start, false], ["fixed", fixed, false], ["managed", fixed, true]].forEach(function (k) {
      var r = keypolCheck(k[1], k[2]); c.keypol[k[0]] = { allowed: r.allowed, hops: r.hops.map(function (h) { return [h.action, h.allowed, h.side]; }) };
    });
    var good = handshake(["create", "grant", "authorize", "associate", "database"]), early = handshake(["create", "grant", "associate"]);
    c.handshake = { good: good.steps.map(function (s) { return s.status; }), goodQuery: good.query, early: early.steps.map(function (s) { return s.ok; }), earlyQuery: early.query };
    D.events.forEach(function (e) { c.events[e.id] = eventAnswer(e).answer; });
    return c;
  }
  function selfTest(fault) {
    var fails = [];
    var g = run("guard", fault);
    g.rows.forEach(function (r) { if ((r.req.expect === "allow") !== r.allowed) fails.push("guard: " + r.id + " should " + r.req.expect); });
    var mk = g.rows.filter(function (r) { return r.id === "mkt"; })[0];
    if (mk.hops.length !== 1 || mk.last.side !== "owner") fails.push("guard: marketing must stop at the bucket, on the owner side");
    var t = run("trust", fault).rows.filter(function (r) { return r.id === "unload"; })[0];
    if (t.allowed || t.last.side !== "owner") fails.push("trust: the unload must stop at the owner side");
    var o = run("orgwide", fault);
    if (o.exposed.length !== 6 || !o.rows.filter(function (r) { return r.id === "mkt"; })[0].allowed) fails.push("orgwide: six accounts exposed and marketing in");
    var b = run("typo", fault);
    if (b.outside.indexOf(M.accounts.O) === -1) fails.push("typo: the outside account must be named");
    var dp = D.pairs.filter(function (p) { return p.id === "deny"; })[0];
    if (pairEval(dp, dp.identity, dp.policy, fault).allowed) fails.push("deny pair: the organization guard must hold");
    return { pass: fails.length === 0, fails: fails };
  }

  var ENGINE = { glob: glob, condHolds: condHolds, decide: decide, evalRequest: evalRequest, run: run, rung: rung, flow: flow, pairEval: pairEval,
    keypolCheck: keypolCheck, handshake: handshake, eventAnswer: eventAnswer, canon: canon, selfTest: selfTest, STEPS: STEPS };
  window.XAS_ENGINE = ENGINE;

  /* ---------- widgets ---------- */
  if (typeof document === "undefined" || !document.createElement) return;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  var CASE = M.case;
  var NAME = {}; keys(M.accounts).forEach(function (k) { NAME[M.accounts[k]] = M.names[k]; });
  function acctName(cfg, id) {
    var a = cfg && cfg.accounts[id];
    if (a && a.keys.length > 1) return "the one account " + id;
    return (NAME[id] || "account") + " " + id;
  }
  var SIDE = { caller: "caller side", owner: "owner side", both: "both sides" };
  var WHY = {
    one: "Where many teams start: the warehouse, the lake, the audit work and every other team share one account. Every planned request works, because inside one account a single allow on either side is enough. Nothing is held either: the marketing role reads the landing files and the sandbox admin assumes the evidence reader, because nothing stands between teams but their own identity policies.",
    split: "The warehouse, lake and audit work move into their own accounts, and nobody has written a single cross-account grant yet. Only the request that stays inside the lake account still works. Every other request stops, and the bench names which side said no: often both.",
    trust: "Each caller's account now allows its own role to make the call, and the evidence reader's trust policy names the audit collector. The audit request works end to end. The UNLOAD still stops: its own account said yes, but the lake bucket's policy names no one from the warehouse.",
    unload: "The lake account writes the owner side of the UNLOAD: a bucket policy statement and a key policy statement, both naming the warehouse's unload role and nothing wider. The UNLOAD now lands, and that is one copy of the shipments data in a second account.",
    share: "The warehouse grants usage on shipments_share to the lake account, its account admin authorises it, and the lake's admin associates it. Lake analysts query the warehouse's tables live. No file moves; the copy count does not change.",
    guard: "Two additions that change no verdict: a deny on the bucket and the key for any principal outside Ironbark's organization, and one organization trail with S3 data events and Redshift user activity logging. Every planned request now leaves a durable record of every hop. One of them, the datashare query, keeps its record in the lake account, not the audit account.",
    orgwide: "The tempting shortcut: replace the named grants with \"any principal in the organization\". Every planned request still works, and nobody has to update a policy when a new account joins. The marketing role now reads the landing files, and the owner side admits six accounts that have no plan to read them.",
    typo: "One wrong account id in the authorisation: the producer authorises 999988887777 instead of the lake account 444455556666. The lake's live query stops, and an account outside Ironbark's organization can associate the share. The organization guard sits on the bucket and the key; it was never on the datashare."
  };
  function storeName(cfg, rec) {
    if (/Redshift/.test(rec[1])) return acctName(cfg, rec[2]) + ", Redshift audit log";
    if (cfg.trail.mode === "org") return "organization trail bucket in " + acctName(cfg, rec[2]);
    return "its own trail in " + acctName(cfg, rec[2]);
  }
  function recordList(cfg, h) {
    if (!h.records.length) return "No durable record: " + (h.res === "share" || /Datashare/.test(h.action) ? "a query is not an API call, and Redshift user activity logging is off." : /^s3:/.test(h.action) ? "S3 object reads and writes are data events, which trails do not log by default." : "no trail in these accounts records it.");
    return h.records.map(function (r) { return r[1] + " recorded for " + acctName(cfg, r[0]) + " (kept in the " + storeName(cfg, r) + ")"; }).join(" · ");
  }
  function pathList(cfg, row) {
    var ol = el("ol", "xas-path");
    row.hops.forEach(function (h) {
      var li = el("li", h.allowed ? "" : "xas-stop");
      li.appendChild(el("b", null, h.action));
      li.appendChild(el("span", null, " on the " + cfg.resources[h.res].label + " in " + acctName(cfg, h.owner) + ", called by " + acctName(cfg, h.caller) + (h.cross ? " (crosses an account line)" : " (same account)") + ". "));
      li.appendChild(el("span", null, (h.allowed ? "Allowed. " : "Blocked on the " + SIDE[h.side] + ". ") + h.why));
      li.appendChild(el("span", "xas-rec", " CloudTrail: " + recordList(cfg, h)));
      ol.appendChild(li);
    });
    if (row.hops.length < row.req.hops.length) ol.appendChild(el("li", "xas-skip", "Not attempted: " + row.req.hops.slice(row.hops.length).map(function (h) { return h.action; }).join(", ") + ". The path stops at the first refusal."));
    ol.appendChild(el("li", row.allowed ? "xas-ok" : "xas-stop", row.allowed ? "Arrives." : "Blocked on the " + SIDE[row.last.side] + "."));
    return ol;
  }
  function verdict(r) {
    var good = (r.req.expect === "allow") === r.allowed;
    return el("td", "xas-verdict " + (good ? "xas-good" : "xas-bad"), r.allowed ? (r.req.expect === "allow" ? "arrives" : "gets in") : (r.req.expect === "allow" ? "blocked" : "held"));
  }
  function rail(root, extra) { root.appendChild(el("p", "xas-rail", CASE + ". The accounts, roles and policies are invented; the evaluation is computed live in your browser. " + extra)); }

  function mountFull(root) {
    var start = root.getAttribute("data-rung");
    var state = { rung: start === null ? "one" : start, open: null };
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "The cross-account path bench · Ironbark Freight (constructed)"));
    rail(root, "Policy evaluation follows the AWS documentation read on " + M.read + ". The CloudTrail column is modelled from the documented rules for which account logs what; real trails depend on your selectors.");
    var presets = el("div", "xas-presets");
    D.rungs.forEach(function (rg) {
      var trap = rg.id === "orgwide" || rg.id === "typo";
      var b = el("button", "xas-preset" + (trap ? " xas-trap" : ""), rg.label);
      b.type = "button"; b.setAttribute("data-rung", rg.id);
      b.addEventListener("click", function () { api.setRung(rg.id); });
      presets.appendChild(b);
    });
    var sb = el("button", "xas-preset", "Scorecard"); sb.type = "button"; sb.setAttribute("data-rung", "scorecard");
    sb.addEventListener("click", function () { api.setRung("scorecard"); });
    presets.appendChild(sb);
    root.appendChild(presets);
    root.appendChild(el("p", "xas-note", "Rungs 1 to 6 climb the ladder. The two dashed buttons start from rung 6: one is the shortcut that widens the door, one is a single mistyped account id. Click a row to walk its path hop by hop."));
    var headline = el("div", "xas-headline"), why = el("p", "xas-why"), tw = el("div", "xas-tablewrap"), detail = el("div", "xas-detail"), foot = el("p", "xas-foot");
    [headline, why, tw, detail, foot].forEach(function (n) { root.appendChild(n); });
    function scorecard() {
      headline.innerHTML = ""; detail.innerHTML = "";
      headline.appendChild(el("div", "xas-big", "Every rung, side by side"));
      why.textContent = "No single column picks the winner. Rung 1 and the organization-wide shortcut both deliver every planned request; they differ in who else gets in. The evidence columns count planned requests that arrived.";
      tw.innerHTML = "";
      var t = el("table", "clean xas-table"), hr = el("tr");
      ["Set-up", "Planned requests that arrive", "Must-hold requests held", "Copies of the data outside the warehouse", "Other accounts the owner side admits to read", "Accounts outside the organization that got in", "Durable record of every hop", "Records reach the audit account"].forEach(function (h) { hr.appendChild(el("th", null, h)); });
      t.appendChild(hr);
      D.rungs.forEach(function (rg) {
        var s = run(rg.id), tr = el("tr");
        tr.appendChild(el("td", "xas-q", rg.label));
        tr.appendChild(el("td", "xas-num" + (s.planned < s.plannedTotal ? " xas-bad" : ""), s.planned + " of " + s.plannedTotal));
        tr.appendChild(el("td", "xas-num" + (s.held < s.heldTotal ? " xas-bad" : ""), s.held + " of " + s.heldTotal));
        tr.appendChild(el("td", "xas-num", String(s.copies)));
        tr.appendChild(el("td", "xas-num" + (s.exposed.length ? " xas-bad" : ""), String(s.exposed.length)));
        tr.appendChild(el("td", "xas-num" + (s.outside.length ? " xas-bad" : ""), String(s.outside.length)));
        tr.appendChild(el("td", "xas-num", s.complete + " of " + s.planned));
        tr.appendChild(el("td", "xas-num", s.inAudit + " of " + s.planned));
        t.appendChild(tr);
      });
      tw.appendChild(t);
    }
    function render() {
      [].forEach.call(presets.children, function (b) { b.classList.toggle("is-on", b.getAttribute("data-rung") === state.rung); });
      if (state.rung === "scorecard") { scorecard(); footer(); return; }
      var s = run(state.rung), cfg = rung(state.rung).cfg;
      headline.innerHTML = "";
      var big = el("div", "xas-big");
      big.appendChild(el("b", null, s.planned + " of " + s.plannedTotal));
      big.appendChild(el("span", null, "planned requests arrive · " + s.held + " of " + s.heldTotal + " must-hold requests held"));
      headline.appendChild(big);
      var two = el("div", "xas-two");
      function stat(txt, bad) { two.appendChild(el("span", "xas-stat" + (bad ? " is-bad" : ""), txt)); }
      stat(s.copies + (s.copies === 1 ? " copy" : " copies") + " of the shipments data outside the warehouse", false);
      stat(s.exposed.length + (s.exposed.length === 1 ? " other account" : " other accounts") + " the owner side admits to read", s.exposed.length > 0);
      stat(s.outside.length + (s.outside.length === 1 ? " account" : " accounts") + " outside the organization got in", s.outside.length > 0);
      stat(s.complete + " of " + s.planned + " arrivals with a durable record of every hop", false);
      stat(s.inAudit + " of " + s.planned + " with records in the audit account", false);
      headline.appendChild(two);
      if (s.exposed.length) headline.appendChild(el("p", "xas-alert", "Wider exposure: " + s.exposed.length + " accounts other than the lake could now read the landing files and decrypt them, if their own admins allow it: " + s.exposed.map(function (a) { return acctName(cfg, a); }).join(", ") + ". Only the warehouse needed write access, and nobody needed read access from outside the lake."));
      if (s.outside.length) headline.appendChild(el("p", "xas-alert", "Outside the organization: " + s.outside.map(function (a) { return acctName(cfg, a); }).join(", ") + " could associate shipments_share and query it live. Its queries run on its own compute, so no Ironbark trail records them."));
      why.textContent = WHY[state.rung];
      tw.innerHTML = "";
      var t = el("table", "clean xas-table"), hr = el("tr");
      ["#", "Request (constructed)", "Should", "Verdict", "Deciding side", "Deciding statement"].forEach(function (h) { hr.appendChild(el("th", null, h)); });
      t.appendChild(hr);
      s.rows.forEach(function (r, i) {
        var tr = el("tr", "xas-row"); tr.tabIndex = 0;
        tr.appendChild(el("td", "xas-num", String(i + 1)));
        tr.appendChild(el("td", "xas-q", r.req.label));
        tr.appendChild(el("td", "xas-id", r.req.expect === "allow" ? "arrive" : "be held"));
        tr.appendChild(verdict(r));
        tr.appendChild(el("td", "xas-id", (r.allowed ? "both said yes" : SIDE[r.last.side]) + (r.hops.length > 1 || r.req.hops.length > 1 ? " (hop " + r.hops.length + " of " + r.req.hops.length + ")" : "")));
        tr.appendChild(el("td", "xas-id", r.last.sid || "none: nothing allows it"));
        function show() { state.open = r.id; detail.innerHTML = ""; detail.appendChild(el("p", "xas-dt", "Request " + (i + 1) + ", hop by hop: " + r.req.label)); detail.appendChild(pathList(cfg, r)); }
        tr.addEventListener("click", show);
        tr.addEventListener("keydown", function (e) { if (e.key === "Enter") show(); });
        t.appendChild(tr);
        if (state.open === r.id) show();
      });
      tw.appendChild(t);
      if (!state.open) detail.innerHTML = "";
      footer();
    }
    function footer() {
      var st = selfTest(null), p1 = selfTest("union"), p2 = selfTest("nodeny");
      foot.textContent = "Engine self-test: " + (st.pass ? "pass" : "FAIL") + ". Planted fault, cross-account treated like one account: " + (p1.pass ? "not detected" : "detected") + ". Planted fault, explicit deny ignored: " + (p2.pass ? "not detected" : "detected") + ".";
    }
    var api = { setRung: function (id) { state.rung = id; state.open = null; render(); }, open: function (id) { state.open = id; render(); }, run: run };
    render();
    return api;
  }

  function mountTry(root) {
    var r0 = root.getAttribute("data-rung"), q0 = root.getAttribute("data-req"), only = root.getAttribute("data-rungs");
    var state = { rung: r0 === null ? "guard" : r0, req: q0 === null ? "unload" : q0 }, allow = only === null ? null : only.split(",");
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "Trace one request across the account line (constructed)"));
    rail(root, "Pick a set-up and a request; the path below is what the engine evaluated.");
    var s1 = el("select", "xas-select"), s2 = el("select", "xas-select");
    s1.setAttribute("aria-label", "Set-up"); s2.setAttribute("aria-label", "Request");
    D.rungs.forEach(function (rg) { if (allow && allow.indexOf(rg.id) === -1) return; var o = el("option", null, rg.label); o.value = rg.id; if (rg.id === state.rung) o.selected = true; s1.appendChild(o); });
    root.appendChild(s1); root.appendChild(s2);
    var out = el("div", "xas-tryout"); root.appendChild(out);
    function fillReqs() {
      s2.innerHTML = "";
      D.requests.forEach(function (q) { if (q.onlyIn && q.onlyIn.indexOf(state.rung) === -1) return; var o = el("option", null, q.label); o.value = q.id; if (q.id === state.req) o.selected = true; s2.appendChild(o); });
      if (!s2.value || [].map.call(s2.options, function (o) { return o.value; }).indexOf(state.req) === -1) state.req = s2.options[0].value;
    }
    function render() {
      fillReqs();
      var s = run(state.rung), cfg = rung(state.rung).cfg, r = s.rows.filter(function (x) { return x.id === state.req; })[0];
      out.innerHTML = "";
      out.appendChild(el("p", "xas-fired", r.allowed ? "Arrives: both sides said yes at every hop" : "Blocked on the " + SIDE[r.last.side] + " at hop " + r.hops.length + " of " + r.req.hops.length));
      out.appendChild(pathList(cfg, r));
    }
    s1.addEventListener("change", function () { state.rung = s1.value; render(); });
    s2.addEventListener("change", function () { state.req = s2.value; render(); });
    render();
    return { set: function (rg, rq) { state.rung = rg; state.req = rq; s1.value = rg; render(); } };
  }

  function mountClassify(root) {
    var picks = {};
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "Eight proposed data flows: inside or outside Ironbark's estate? (constructed)"));
    rail(root, "Inside means both ends are accounts in Ironbark's AWS organization. The engine decides from the two endpoints; you decide first.");
    var list = el("div", "xas-place"), score = el("p", "xas-fired");
    D.flows.forEach(function (f, i) {
      var row = el("div", "xas-prow"), fl = flow(f);
      row.appendChild(el("span", "xas-pname", (i + 1) + " · " + f[0]));
      var btns = el("span", "xas-pbtns");
      [["inside", "Inside the estate"], ["outside", "Leaves the estate"]].forEach(function (o) {
        var b = el("button", "xas-preset", o[1]); b.type = "button";
        b.addEventListener("click", function () { picks[i] = o[0]; render(); });
        btns.appendChild(b);
      });
      row.appendChild(btns); row.appendChild(el("span", "xas-pres"));
      list.appendChild(row);
      row.fl = fl;
    });
    root.appendChild(list); root.appendChild(score);
    function render() {
      var right = 0, done = 0;
      [].forEach.call(list.children, function (row, i) {
        var f = D.flows[i], want = row.fl.inside ? "inside" : "outside", got = picks[i];
        [].forEach.call(row.children[1].children, function (b, k) { b.classList.toggle("is-on", (k === 0 ? "inside" : "outside") === got); });
        if (got) { done++; if (got === want) right++; }
        var ends = row.fl.fromName + " " + row.fl.from + " to " + (row.fl.to ? row.fl.toName + " " + row.fl.to : "a place off AWS") + ", " + f[3];
        row.children[2].textContent = !got ? "" : (got === want ? "yes: " : "not quite: ") + (want === "inside" ? "inside, " : "leaves, ") + ends;
        row.children[2].className = "xas-pres " + (!got ? "" : got === want ? "xas-good" : "xas-bad");
      });
      score.textContent = right + " of " + D.flows.length + " classified correctly" + (done < D.flows.length ? " (" + (D.flows.length - done) + " still to decide)" : "");
    }
    render();
    return { pick: function (i, v) { picks[i] = v; render(); } };
  }

  function pretty(o) { return JSON.stringify(o, null, 2); }
  function mountPair(root) {
    var p0 = root.getAttribute("data-pair"), state = { pair: p0 === null ? "silent" : p0 };
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "Read both policies, then predict the verdict (constructed)"));
    rail(root, "Edit either policy and the same engine as the session 6 bench re-evaluates the request. The organization in this exercise holds Ironbark's seven accounts.");
    var presets = el("div", "xas-presets");
    D.pairs.forEach(function (p) { var b = el("button", "xas-preset", p.label); b.type = "button"; b.setAttribute("data-pair", p.id); b.addEventListener("click", function () { api.set(p.id); }); presets.appendChild(b); });
    root.appendChild(presets);
    var req = el("p", "xas-note"), cols = el("div", "xas-cols"), c1 = el("div"), c2 = el("div");
    c1.appendChild(el("p", "xas-dt", "Caller side: identity policy on the calling role"));
    c2.appendChild(el("p", "xas-dt", "Owner side: resource policy on the thing being called"));
    var ta1 = el("textarea", "xas-input xas-code"), ta2 = el("textarea", "xas-input xas-code");
    [ta1, ta2].forEach(function (t) { t.rows = 11; t.spellcheck = false; });
    ta1.setAttribute("aria-label", "Identity policy statements (JSON array)"); ta2.setAttribute("aria-label", "Resource policy statements (JSON array)");
    c1.appendChild(ta1); c2.appendChild(ta2); cols.appendChild(c1); cols.appendChild(c2);
    root.appendChild(req); root.appendChild(cols);
    var guess = el("div", "xas-presets"), out = el("div", "xas-tryout"), pick = null;
    [["yes", "I predict: allowed"], ["no", "I predict: blocked"]].forEach(function (g) { var b = el("button", "xas-preset", g[1]); b.type = "button"; b.addEventListener("click", function () { pick = g[0]; render(); }); guess.appendChild(b); });
    root.appendChild(guess); root.appendChild(out);
    function cur() { return D.pairs.filter(function (p) { return p.id === state.pair; })[0]; }
    function load() { var p = cur(); ta1.value = pretty(p.identity); ta2.value = pretty(p.policy); pick = null; render(); }
    function render() {
      var p = cur();
      [].forEach.call(presets.children, function (b) { b.classList.toggle("is-on", b.getAttribute("data-pair") === state.pair); });
      [].forEach.call(guess.children, function (b, i) { b.classList.toggle("is-on", (i === 0 ? "yes" : "no") === pick); });
      req.textContent = "Request: " + p.caller + " calls " + p.action + " on " + p.resource + " (owner account " + p.owner + ")" + (keys(p.ctx).length ? ", sending " + keys(p.ctx).map(function (k) { return k + " = " + p.ctx[k]; }).join(", ") : "") + ".";
      out.innerHTML = "";
      var a, b;
      try { a = JSON.parse(ta1.value); b = JSON.parse(ta2.value); } catch (e) { out.appendChild(el("p", "xas-fired", "Not valid JSON yet: check the commas, quotes and brackets.")); return; }
      if (!pick) { out.appendChild(el("p", "xas-note", "Make your prediction first; the verdict appears after you choose.")); return; }
      var r = pairEval(p, a, b);
      out.appendChild(el("p", "xas-fired", (r.allowed ? "Allowed" : "Blocked on the " + SIDE[r.side]) + " · your prediction was " + ((pick === "yes") === r.allowed ? "right" : "not right")));
      out.appendChild(el("p", "xas-note", r.why));
    }
    ta1.addEventListener("input", render); ta2.addEventListener("input", render);
    var api = { set: function (id) { state.pair = id; load(); }, predict: function (g) { pick = g; render(); } };
    load();
    return api;
  }

  var STEPTEXT = {
    create: "CREATE DATASHARE shipments_share;\nALTER DATASHARE shipments_share ADD SCHEMA public;\nALTER DATASHARE shipments_share ADD TABLE public.shipments;",
    grant: "GRANT USAGE ON DATASHARE shipments_share TO ACCOUNT '444455556666';",
    authorize: "aws redshift authorize-data-share \\\n  --data-share-arn <shipments_share ARN> \\\n  --consumer-identifier 444455556666",
    associate: "aws redshift associate-data-share-consumer \\\n  --data-share-arn <shipments_share ARN> \\\n  --associate-entire-account",
    database: "CREATE DATABASE shipments_db FROM DATASHARE shipments_share\n  OF ACCOUNT '111122223333' NAMESPACE '<producer namespace id>';\nGRANT USAGE ON DATABASE shipments_db TO ROLE lake_analyst;"
  };
  function mountHandshake(root) {
    var order = [];
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "Run the datashare handshake in any order (constructed)"));
    rail(root, "Statements follow the documented syntax; the ARN and namespace id are placeholders. The status words are the console's. Try a step out of order and see what stops it.");
    var steps = el("div", "xas-place"), out = el("div", "xas-tryout");
    STEPS.forEach(function (s, i) {
      var row = el("div", "xas-hrow");
      var b = el("button", "xas-preset", "Run step " + (i + 1)); b.type = "button";
      b.addEventListener("click", function () { order.push(s.id); render(); });
      row.appendChild(b);
      var txt = el("div", "xas-htext"); txt.appendChild(el("b", null, s.who)); txt.appendChild(el("pre", "xas-pre", STEPTEXT[s.id]));
      row.appendChild(txt);
      steps.appendChild(row);
    });
    var reset = el("button", "xas-preset", "Start again"); reset.type = "button"; reset.addEventListener("click", function () { order = []; render(); });
    root.appendChild(steps); root.appendChild(reset); root.appendChild(out);
    function render() {
      var h = handshake(order);
      out.innerHTML = "";
      out.appendChild(el("p", "xas-fired", "Producer status: " + h.status + " · lake analysts can query: " + (h.query ? "yes, live, no copy" : "not yet")));
      var ol = el("ol", "xas-path");
      h.steps.forEach(function (s) {
        var n = STEPS.map(function (x) { return x.id; }).indexOf(s.id) + 1, need = STEPS.map(function (x) { return x.id; }).indexOf(s.needs) + 1;
        ol.appendChild(el("li", s.ok ? "" : "xas-stop", "Step " + n + (s.ok ? ": done. Status " + s.status + "." : ": refused. It needs step " + need + " first.")));
      });
      if (h.steps.length) out.appendChild(ol);
    }
    render();
    return { run: function (ids) { order = ids.slice(); render(); return handshake(order); } };
  }

  function mountKeypol(root) {
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "Find the missing key-policy statement (constructed)"));
    rail(root, "The bucket policy already names the warehouse's unload role. The key policy below is the lake key's. Edit it and the UNLOAD path is re-evaluated on both sides.");
    var ta = el("textarea", "xas-input xas-code"); ta.rows = 14; ta.spellcheck = false; ta.setAttribute("aria-label", "Lake key policy statements (JSON array)");
    var row = el("div", "xas-presets"), mg = el("button", "xas-preset", "Encrypt with the AWS managed key aws/s3 instead"), rs = el("button", "xas-preset", "Reset to the broken policy");
    mg.type = "button"; rs.type = "button";
    var managed = false;
    mg.addEventListener("click", function () { managed = !managed; render(); });
    rs.addEventListener("click", function () { managed = false; ta.value = pretty(D.keypol.start); render(); });
    row.appendChild(mg); row.appendChild(rs);
    root.appendChild(ta); root.appendChild(row);
    var out = el("div", "xas-tryout"); root.appendChild(out);
    ta.value = pretty(D.keypol.start);
    function render() {
      mg.classList.toggle("is-on", managed);
      out.innerHTML = "";
      var pol;
      try { pol = JSON.parse(ta.value); } catch (e) { out.appendChild(el("p", "xas-fired", "Not valid JSON yet: check the commas, quotes and brackets.")); return; }
      var r = keypolCheck(pol, managed), cfg = rung("unload").cfg;
      out.appendChild(el("p", "xas-fired", r.allowed ? "The UNLOAD lands: both hops allowed on both sides" : "The UNLOAD stops at " + r.last.action + ", on the " + SIDE[r.last.side]));
      var ol = el("ol", "xas-path");
      r.hops.forEach(function (h) { var li = el("li", h.allowed ? "" : "xas-stop"); li.appendChild(el("b", null, h.action)); li.appendChild(el("span", null, " " + (h.allowed ? "Allowed. " : "Blocked. ") + h.why)); ol.appendChild(li); });
      out.appendChild(ol);
      void cfg;
    }
    ta.addEventListener("input", render); render();
    return { set: function (text, m) { ta.value = text; managed = !!m; render(); return keypolCheck(JSON.parse(text), managed); } };
  }

  function mountEvents(root) {
    var picks = {}, OPTS = [["caller", "Caller's account only"], ["owner", "Owner's account only"], ["both", "Both accounts"], ["neither", "Neither"]];
    root.innerHTML = "";
    root.appendChild(el("h4", "xas-head", "Six events: which account keeps the record? (constructed)"));
    rail(root, "The answer is computed from the same record rules as the bench: AssumeRole and KMS calls are logged in both accounts, denied cross-account AssumeRole only in the caller's, S3 object calls only where a trail logs data events.");
    var list = el("div", "xas-place"), score = el("p", "xas-fired");
    D.events.forEach(function (e, i) {
      var row = el("div", "xas-prow");
      row.appendChild(el("span", "xas-pname", (i + 1) + " · " + e.label));
      var btns = el("span", "xas-pbtns");
      OPTS.forEach(function (o) { var b = el("button", "xas-preset", o[1]); b.type = "button"; b.addEventListener("click", function () { picks[i] = o[0]; render(); }); btns.appendChild(b); });
      row.appendChild(btns); row.appendChild(el("span", "xas-pres"));
      list.appendChild(row);
    });
    root.appendChild(list); root.appendChild(score);
    function render() {
      var right = 0, done = 0;
      [].forEach.call(list.children, function (row, i) {
        var a = eventAnswer(D.events[i]), got = picks[i];
        [].forEach.call(row.children[1].children, function (b, k) { b.classList.toggle("is-on", OPTS[k][0] === got); });
        if (got) { done++; if (got === a.answer) right++; }
        var label = OPTS.filter(function (o) { return o[0] === a.answer; })[0][1].toLowerCase();
        row.children[2].textContent = !got ? "" : (got === a.answer ? "yes: " : "not quite: ") + label + " (caller " + (NAME[a.caller] || a.caller) + ", owner " + (NAME[a.owner] || a.owner) + ")";
        row.children[2].className = "xas-pres " + (!got ? "" : got === a.answer ? "xas-good" : "xas-bad");
      });
      score.textContent = right + " of " + D.events.length + " matched" + (done < D.events.length ? " (" + (D.events.length - done) + " still to match)" : "");
    }
    render();
    return { pick: function (i, v) { picks[i] = v; render(); } };
  }

  var MODES = { full: mountFull, "try": mountTry, classify: mountClassify, pair: mountPair, handshake: mountHandshake, keypol: mountKeypol, events: mountEvents };
  window.XAS_BENCH = null;
  [].forEach.call(document.querySelectorAll(".xas-bench"), function (root) {
    var mode = root.getAttribute("data-mode") || "full";
    var api = (MODES[mode] || mountFull)(root);
    root.xas = api;
    if (mode === "full") window.XAS_BENCH = api;
  });
})();
