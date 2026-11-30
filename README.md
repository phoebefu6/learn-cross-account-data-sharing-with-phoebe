<!-- learn-with-phoebe hub banner -->
> ### 📚 Part of [**Learn with Phoebe**](https://phoebefu6.github.io/learn-with-phoebe/)
> The shelf of 216 free, hands-on courses on AI, data, and the craft around them. **[Browse every course ↗](https://phoebefu6.github.io/learn-with-phoebe/)**
<!-- /learn-with-phoebe hub banner -->

# Learn Cross-Account Data Sharing with Phoebe

Six 45-minute sessions on moving and sharing data between AWS accounts without leaving your own AWS
estate, and proving it: both-sides policy evaluation, Redshift data shares, UNLOAD with S3 and KMS
across accounts, CloudTrail evidence, and a cross-account path bench that runs in the browser.
Course 3 of the AWS data platform series. By Phoebe Fu.

- Open `index.html` (static site, no build step, no AWS account needed).
- Sessions live in `courses/01-...` to `courses/06-...`; session 6 is the bench.
- The running case, Ironbark Freight, is constructed: its accounts, roles, policies and requests are
  invented, and the account ids are AWS documentation ids.
- The bench engine is `assets/xas-live.js` over the generated config `assets/xas-sample.js`
  (`python3 materials/build_xas_sample.py`). `materials/xas_reference.py` is an independent Python
  twin; `node materials/xas-node.js > node.json` and `python3 materials/xas_reference.py > py.json`,
  then `python3 materials/compare-ladder.py py.json node.json` must print MATCH.
- AWS behaviour was read from the AWS documentation on 2026-11-30; re-verify before relying on it.
