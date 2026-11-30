# Agent brief - shared by every fan-out page of learn-cross-account-data-sharing-with-phoebe

You are writing ONE static HTML session page. No servers, no npm. **If your target file already
exists on disk, do not write it; report that and stop.** Write the file, return its path and one
line of coverage. No HTML in your reply.

## Read first, in this order

1. The template page. Copy its structure, classes, SVG grammar and quiz markup EXACTLY, including
   four options per quiz question:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-cross-account-data-sharing-with-phoebe/courses/01-two-accounts-one-estate.html`
   (rhythm reference for a build-along with a widget: `.../courses/06-the-cross-account-path-bench.html`)
2. The source map: every verified fact, its evidence tier, per-session coverage, the seams, the canon
   numbers each widget prints. Use ONLY its facts; never invent a statistic.
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-cross-account-data-sharing-with-phoebe/materials/official-course-map.md`
   Verbatim quotes live in the three facts files it points to (same folder):
   `facts-iam-s3.md`, `facts-redshift.md`, `facts-kms-cloudtrail.md`. Quote ONLY from those, word for
   word, short (under 25 words), in double quotes. Anything marked "reported" or "Not found" must not be quoted.
3. The stylesheet `:root` block for the palette tokens:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-cross-account-data-sharing-with-phoebe/assets/style.css`
4. The widget engine, to see what your page's widget prints (search for your mode name):
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-cross-account-data-sharing-with-phoebe/assets/xas-live.js`

## Page skeleton (keep every component)

toolbar (crumb EXACTLY "learn-cross-account-data-sharing-with-phoebe / Session N of 6" with the repo
name linking ../index.html, #toggle-all, #zoom-toggle) · masthead (eyebrow
"Learn Cross-Account Data Sharing with Phoebe · Session N of 6", h1 with one `<span class="accent">`,
.sub, .chip-row with the level chip (🟡 Core for session 2; 🟠 Stretch for sessions 3, 4, 5), the two
audience chips and the time chip exactly as the template, .agenda a1-a4) · main.wrap · section#intro
(Part 0: kicker, .lede, .legend pills, .callout.win "★ What you walk out with tonight.") · 3 Parts,
each `section.section#part-N` with section-kicker (klabel "Part N · covers ...", h2,
`.tag.concept "N min live"`), a `.lede`, ONE figure, `details.card` accordions (summary: `.mode.live`
or `.mode.self`, title, `.mini`, `.caret ▶`), a `.callout.example` with `span.ex-pill` "Real world" in
every Part · section#demo-1 Build-along (kicker `.tag.demo "★ 22 min · everyone builds"`, .lede, ONE
figure, `.steps > .step`, at least two steps carrying a `.prompt-box.good` with a `span.label`; the
widget `<div class="xas-bench" data-mode="..."></div>` placed between step groups as in the template;
a `.callout.tip`) · section#exercise Homework (ol, 4 items) · section#quiz (3 x
`.quiz-q data-answer="0-based"`, `p.qtext`, four `button.qopt` "A · ..." to "D · ...", `p.qwhy`; one
`p.quiz-score` after the last) · section#official, h2 EXACTLY "What this session teaches, and where it
came from", `.covered > .covered-row` (pill solid ✓ / light ◐ + name + note), then the `.mono` line
EXACTLY "Every fact on this page, and its verification tier, is recorded in the course's source map." ·
section.cheat#cheatsheet (h3 "Session N cheat sheet <span>· pin this</span>", .grid-2 of six
.cheat-item) · `.callout.next` with `.nx-pill` "Next session" · footer.pagefoot · then the three
scripts exactly as the template: `../assets/xas-sample.js?v=1`, `../assets/xas-live.js?v=1`, `../assets/app.js?v=1`.

Head: the template's social meta block with this page's own title/description/url;
`<title>Session N · <Title> - learn cross-account data sharing with phoebe</title>`;
`<link rel="stylesheet" href="../assets/style.css?v=1">`. Nothing else external.

First `details.card` in the FIRST Part is `open`; no other. Sentence case headings. Warm practitioner
voice, concrete, never dry. Plain words first; define every AWS term on first use. Inside prompt-boxes
escape `&` `<` `>`. 500 to 700 lines is guidance about depth, never a target.

## Hard rules (a violation is rework)

- NEVER an em dash or en dash, anywhere (prose, code, aria-labels, comments). Hyphen only.
- No meta text: never "this course", "in this course", "the course teaches". The two exact phrases
  above are the only self-references; "session 5" cross-references are fine.
- Attribution "by Phoebe Fu". Never "built with" a tool.
- Browser only: NEVER tell the learner to log in to an AWS account or run anything against AWS.
  Console/CLI/SQL walkthroughs are read on the page; any output shown is labelled "illustrative".
- Every number comes from the map (canon or facts) or is labelled constructed. Any number about a
  widget must be one the widget prints (the map lists them).
- Contested or inconsistent evidence (the map's "Contested" list): teach the disagreement; never resolve it.
- NEVER "lottery" or "lotteries". No cross marks anywhere (✗ ✘ ✕ ❌ ×): state outcomes in words
  ("blocked", "held", "refused").
- English words only.
- Do NOT teach Lake Formation, LF-Tags or data cell filters (a sibling course). One sentence that Lake
  Formation can also share across accounts is allowed, with no link. Planned series siblings (GitLab
  and Scalr, the data app, the agent-ready platform) are "elsewhere in the series", no links.
- Titles, widget ids and class names must not collide with siblings; use only `xas-` classes from the
  stylesheet; no new CSS, no `<style>` outside SVGs.
- Running case: the Constructed Ironbark Freight example, labelled "constructed" every time it
  appears in a Part or build-along. Account ids exactly as the map. Never anyone's real company.

## Figure grammar (hand-drawn, every figure)

Palette, ONLY these hexes: ink `#2A1620`, muted `#6B4C5B`, accent text `#94395F`, deep `#6B2847`,
primary `#B2577D` (hachure line only), tint `#FBF0F5`, orange `#FF9900` (fill only, for the ONE thing
the figure is about, ink text on it), `#FFFFFF` · universal reds `#991B1B` `#FEF2F2` `#FCA5A5` only for
a wrong-way panel.

- `<figure class="zoomable">` > `<svg viewBox="0 0 880 H" xmlns="http://www.w3.org/2000/svg" role="img"
  aria-label="the data, not the shape">` > `<defs>` + `<style>` + content, then
  `<figcaption>🔍 Click to zoom - takeaway</figcaption>`. Grow H, never W.
- Prefix unique per figure, used for every class and id: `s<N>a`, `s<N>b`, `s<N>c` for Parts 1-3 and
  `s<N>d` for the build-along (N = session number).
- `<defs>` holds the wobble filter `id="PSk"` (`feTurbulence type="fractalNoise" baseFrequency="0.02"
  numOctaves="2" seed="<int>"` + `feDisplacementMap scale="2.4" xChannelSelector="R"
  yChannelSelector="G"`, `x="-3%" y="-3%" width="106%" height="106%"`), optionally a hachure pattern
  `id="PHc"` (7x7 userSpaceOnUse, rotate(-38), one `#B2577D` line, opacity .5), an open arrowhead
  `id="PAr"` (path `M1 1 L9 5 L1 9`, fill none, ink stroke 1.6). ALL shapes sit inside ONE
  `<g filter="url(#PSk)" fill="none" stroke="#2A1620" stroke-width="2" stroke-linecap="round"
  stroke-linejoin="round">`; rects carry a tiny rotation (-1.2 to 1.2 degrees for items, under 0.4 for
  panels). Text classes as in the template: `.PH` 800 12px ink · `.PL` 600 12px ink · `.PS` 400 11px
  muted · `.PB` 800 11px deep `#6B2847` · `.PA` 700 11px `#94395F` caption · `.PN` 400 12px muted note.
  Text on the orange fill uses ink (`.PH`), never white. Put a white `<rect>` behind any text that sits
  on hachure.
- ALL `<text>` outside the filtered group, sans stack, never below 10.5px.
- Fit: max chars ≈ (box width - 20) / 7 at 12px, (box width - 20) / 6.4 at 11px; full-width note under
  110 chars; 40px between neighbouring labels; bottom note 22px below the last shape, H clears it by 8px.
  No line, arrow or box edge may pass through a label: route arrows in the gaps between boxes. Nothing
  may extend past x=880. When in doubt, shorten.
- Draw the MECHANISM (which account holds which policy, which statement opens which gate, where the
  record lands), never decoration, never a mascot.

## Voice and honesty

Every Part gets a real-world story from the facts files (an AWS documentation detail that bites in
practice) or a constructed Ironbark story labelled constructed. Honesty limits: the CloudTrail column
and the datashare query record are modelled (the map's "Modelled" list); say so where you rely on them.

## Cross-links (absolute URLs, only these)

- learn-aws a3 https://phoebefu6.github.io/learn-aws-with-phoebe/courses/a3-who-can-touch-what.html (IAM in one account)
- learn-aws b2 https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b2-iam-policies-as-code.html (policy syntax)
- learn-aws b6 https://phoebefu6.github.io/learn-aws-with-phoebe/courses/b6-redshift-or-athena.html (Redshift vs Athena)
- AWS Foundation s4 https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/04-roles-trust-and-oidc.html (roles, trust basics)
- AWS Foundation s3 https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/03-endpoints-instead-of-the-internet.html (VPC endpoints)
- AWS Foundation s6 https://phoebefu6.github.io/learn-aws-foundation-with-phoebe/courses/06-cloudwatch-and-the-reachability-bench.html (CloudWatch)
- Medallion Lake s2 https://phoebefu6.github.io/learn-medallion-lake-aws-with-phoebe/courses/02-raw-land-it-untouched.html (raw layer)
- Hub: https://phoebefu6.github.io/learn-with-phoebe/

## Footer chain and session titles

Footer left: "Session N of 6 · learn-cross-account-data-sharing-with-phoebe · by Phoebe Fu &nbsp;·&nbsp; 📚 <a href="https://phoebefu6.github.io/learn-with-phoebe/">Learn with Phoebe ↗</a>"
Footer right: `<a href="PREV">← Prev: <title></a> &nbsp;·&nbsp; <a href="NEXT">Next: <title> →</a>`

Session titles and files (exact, sentence case, one accent span in h1):
1. Two accounts, one estate - 01-two-accounts-one-estate.html
2. Both sides must say yes - 02-both-sides-must-say-yes.html
3. Redshift data shares - 03-redshift-data-shares.html
4. Unload to the lake: S3 and KMS across accounts - 04-unload-to-the-lake.html
5. The audit trail that proves it - 05-the-audit-trail-that-proves-it.html
6. The cross-account path bench - 06-the-cross-account-path-bench.html
