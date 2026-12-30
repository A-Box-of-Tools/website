# Deploying

[← README](../README.md)

The site is one domain, `abox.tools`. It is served by **GitHub Pages** from the
`dist` branch of this repository, behind **Cloudflare's proxy**.

```
a change  ->  pull request  ->  dev  ->  pull request  ->  main  ->  dist  ->  Pages

visitor  ->  Cloudflare (DNS, TLS, response headers)  ->  GitHub Pages (dist branch)
```

`main` holds the sources of what is live. `dist` holds the built site, and
nothing else: it is written only by
[the Build workflow](../.github/workflows/build.yml), never by hand.

To see what would be deployed before pushing, run `python build.py` and look at
`dist/`. To check that what *is* deployed matches these sources, run
`python build.py --check`, which diffs a fresh build against the `dist` branch.

## The branches, and why there is one in the middle

| Branch | What it holds | What a push to it does |
|---|---|---|
| a working branch | one change | builds and checks it; previews it once a pull request is open |
| `dev` | everything merged since the last release | builds it, and previews it twice: at `dev.abox-preview.pages.dev`, and at `dev-pr-<n>.abox-preview.pages.dev` for the merge that caused it |
| `main` | what is live | builds, publishes to `dist`, tags the version, tells IndexNow |
| `dist` | the built site, and nothing else — one commit, replaced every deploy | GitHub Pages serves it |

Work is opened against `dev`. **Releasing is opening a pull request from `dev`
to `main`** and merging it. Ordinary releases need no other step or version
file edit; choosing a major version has the manual tag step described below.

**That merge is done by hand, on purpose, and nothing here will ever do it for
you.** No schedule opens the pull request, no workflow merges it, and nothing
fast-forwards `main` on to `dev`. Auto-merge is not to be enabled on it either.
Deciding that what is on `dev` is ready to be live is the one judgement this
arrangement exists to make room for: `main` moving is a deploy, a version tag
and a submission to five search engines, and it should happen because somebody
looked at the bundle and its QA run and said yes. Everything upstream of that
merge is automatic so that this one step can be deliberate.

`main` used to be where pull requests landed, which made every merge a release:
its own deploy, its own version tag, its own IndexNow submission. Most changes
do not deserve one — a phrase in one language, a colour, a fix to one tool — and
on 27 August thirty-seven of them went out in a day. The cost is not runner
time. It is that a version tag then names the last change rather than a set of
them; that thirty-seven deploys are thirty-seven chances to be the one that
broke something; and that finding which one did means bisecting a day instead
of reading a pull request.

Bundling on `dev` changes that and nothing else. Production moves once, with
everything reviewed and previewed since the last time, under one version tag
that names the whole set. What it costs is one more merge between a change and
the visitor, and a `dev` that has to be merged forward whenever `main` moves
without it — a hotfix taken straight to `main`, which is the one occasion to go
round this rather than through it.

Every version release includes the reason its number moved and an automatically
generated summary of the changes, with links to the merged pull requests,
contributors and the full changelog. The summary starts at the highest version
tag below the one being released, using the same ordering as the version rule,
so a bundle describes all its changes rather than just the final merge from
`dev`. The first release has no previous tag. If creating the release page fails
after its tag was pushed, a rerun creates it with the same summary.

The gates are unchanged in kind and doubled in number. A pull request builds
without publishing, so a change that breaks the build is caught before it
reaches `dev`; and the pull request from `dev` to `main` builds the bundle,
previews it, and runs the QA suite against that preview before any of it is
live. See [cloudflare/README.md](../cloudflare/README.md), "Previews".

**A pull request into `dev` runs only the browser tests that could see it.**
The QA suite is twelve runners and about fourteen minutes, and a change to one
tool spent all of it re-testing forty others its diff cannot touch. A change
confined to `tools/<slug>/` now asks for that tool's cases and no more — a slug
is enough to find them, because every case about a tool carries the slug in its
title, and over the tools the site ships a slug selects between 29 and 71 cases
of the 1573 a project runs.

Everything else runs the whole suite, and the list is meant to read as *what
can reach a page the diff does not name*: a tool added or removed (the footer,
the hub, the 404, the sitemap and `llms.txt` all list every tool, and the cases
that count that list name no slug); anything outside one tool's folder —
`shared/`, `templates/`, `config/`, `build.py`, `buildlib/`, `locales/`; a diff
too long for the compare endpoint to list; and the `dev` → `main` pull request,
which is the release and is never scoped. Anything unrecognised runs
everything, so the failure mode is a suite that ran when it need not have and
never a change that shipped untested.

**A tool may reach `dev` without its QA spec, but not a release.** The tool
lives here and the spec that tests what it *does* lives in the QA repository,
so the two cannot land in one change. On a pull request into `dev` the coverage
check reports the missing spec instead of failing — otherwise every tool would
need two pull requests in two repositories in a fixed order, with the first red
until the second merged. The `dev` → `main` pull request is not excused it, so
nothing ships untested, and the QA repository opens an issue for a missing spec
daily regardless.

**A change that reaches no page is not built at all.** If everything a pull
request touches is on a short allowlist — `docs/`, `.claude/`, `media/`,
`cloudflare/`, and the root markdown files — then the build, both
unit suites, the preview and the QA run are all skipped, because the site it
would produce is the one already deployed. Anything else, anything new,
anything unrecognised, builds and runs everything.

The standard for being on that list is that **no test opens the file**, which
is not the same as no test mentioning it. Four that look like they belong
are deliberately absent, each checked rather than assumed: `workers/`, which
`tests/js/rendezvous.test.js` imports outright; `serve.ps1`, which
`tests/python/test_serve.py` reads; `cloudflare/redirects.py` and the
`redirects.json` it writes, which `tests/python/test_cloudflare.py` holds to
each other while the rest of that folder stays exempt; and `tests/` itself.

`.github/` is deliberately **not** on the list, though it would qualify under
that rule — no test opens a workflow. A workflow exempt from the run it defines
never gets one: the first thing to exercise an edited step would be the deploy
that needed it, and the first sign of a mistake a release that did not happen.
GitHub parsing the file is not the same assurance, since a workflow can load
perfectly and still hold a condition that never fires. So a change to CI builds
and runs both suites like any other.

The build and the unit tests are **not** scoped by tool. They are nine minutes on one
runner between them, and they are what catches a change that breaks every page
— which a build of one tool, by construction, cannot see.

**Every merge into `dev` is kept at an address of its own.** The stable
`dev.abox-preview.pages.dev` is replaced by the next merge, which makes it
useless for the question you actually ask of a bundle — *which of these
changes did that?* So each merge is also deployed to
`dev-pr-<n>.abox-preview.pages.dev`, named after the pull request behind it.
They accumulate deliberately; opening the two either side of a merge is how
you see what it did. A commit that came from no pull request — a direct push,
a merge forward from `main` after a hotfix — gets the stable address only.

**`main` stays this repository's default branch**, and that is load-bearing
rather than inertia. The QA suite reads the tool list and the CSP out of a
checkout of this repository rather than keeping its own copy, and a run that
was told no commit reads the default branch — which is every production run.
Point the default at `dev` and each of those would count the bundle's tools
against the live site's cards and fail, correctly, about two different sites.
The cost of leaving it is that a pull request opened by hand in the GitHub UI
arrives based on `main`, and the base has to be changed to `dev`.

**`python build.py --check` cannot pass on `dev`.** It diffs a fresh build
against `dist`, `dist` tracks `main` exactly, and `dev` is ahead of `main` by
construction whenever it is holding anything at all. That is not a failure to
investigate, and CI does not run it.

**The footer links to the release it was built for.** The number still lives
in Git tags, not in a source file. A production run works out the next tag
before building, passes it to both builds with `--release-version`, and keeps
that same decision for the tag it pushes after publication. Rebuilding the
tagged checkout therefore shows the same number. Local and preview builds use
an existing local release tag: the one on `HEAD`, or the highest version when
`HEAD` is untagged. A source archive without Git or version tags omits the link
unless a release version is supplied; discovering it never contacts GitHub.

### Choosing a major version

A major version is a deliberate tag, not an automatic bump. This procedure
requires explicit authorization to open and merge `dev` → `main` and to publish
the chosen major tag; preparing a launch does not grant that authorization.

1. Finish the release changes and device checks, then run the full release-PR
   QA gate on the final candidate. Keep that reviewed `dev` commit fixed.
2. Choose an unused version higher than the existing version tags. Verify that
   the prospective release merge has exactly the same file tree as the reviewed
   commit. A different merge commit ID is fine; different contents are not.
3. Create the annotated tag on that explicit commit, for example
   `git tag -a 2.0.0 <reviewed-dev-sha> -m "Release 2.0.0"`, and push it with
   `git push origin refs/tags/2.0.0` before merging the release PR.
4. Merge the authorized release without further source changes. The production
   workflow fetches the tags before calculating its version. An empty diff from
   `2.0.0` to the deployment commit preserves `2.0.0`; the builds use that number
   and the workflow creates its GitHub release page after publication. Verify
   the deployment and the public footer before declaring the release live.

This manual tag precedes publication, unlike automatic patch and minor tags.
A tag-only push does not deploy, and its existence does not prove publication
succeeded. Tagging an older commit or adding changes afterwards can produce
`2.0.1`, or `2.1.0` if those changes add a tool. Pushing the tag after the workflow
has calculated its version cannot change the saved decision for that run.

## The Workers

The three Workers under [`workers/`](../workers/) go out with the release.
Before the pages are published, the push to `main` runs
[`scripts/deploy_workers.py`](../scripts/deploy_workers.py), which deploys
`rendezvous`, `abox-feedback` and `catalogue-mcp` wherever their bundle or
production configuration differs from what production runs. If that fails,
nothing is published. A rerun deploys only the Workers that are still behind.

They used to be deployed by hand, and that went wrong in exactly the way the
branches above were meant to prevent. Pull request previews and the release's
QA run use `rendezvous-dev`, which runs whatever Worker code is being tried. So
a release could pass every check against Worker code that production did not
have. 2.1.0 went out on 11 November that way. Production's rendezvous stayed on
its 21 October deploy for twelve more days, the feedback and catalogue Workers
were a release behind, and Share Text's local shares stopped being listed.
Nothing failed, because nothing compared the two.

**"Differs" is decided by bytes, not by paths.** The script bundles each Worker
with `wrangler deploy --dry-run` and hashes what would be uploaded together
with the parsed production configuration. It writes twelve digits of that hash
into the deployment's message, as `worker <digits>`, and the next release reads
them back. A comment, a README or a change to `env.dev` therefore deploys
nothing. A deployment without those digits, such as one made by hand, counts as
different, so not knowing what production runs costs one redeploy and can never
skip one. The catalogue Worker carries the built tool catalogue and the commit
it came from, so it is deployed with every release.

**The release pull request says what will happen.** On the pull request from
`dev` to `main`, the `workers` job runs the same script in `plan` mode. It lists
each Worker as unchanged or about to deploy, and it fails if the credential is
missing or refused. That is the time to fix it, while the release can still
wait. Nothing else depends on that job, so the preview and QA run go ahead
regardless. Starting the Build workflow by hand, on any branch, runs the same
job. That is how to check the token after changing it.

**The credential is the token the previews already use.** The release deploys
with `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, the secrets that
upload the Pages previews. So besides Cloudflare Pages edit, that token needs
Workers Scripts edit on the account and Workers Routes edit on the `abox.tools`
zone. Those two are what the "Edit Cloudflare Workers" template grants. They
cover deploying a Worker that already exists, with its bindings and migrations,
and the custom domains and routes the three configurations declare. Creating a
new Worker needs more, so a Worker added to the script's list is deployed by
hand once before its first release.

One token for both means every pull request's preview job holds a credential
that can deploy Workers. Previews already ran that way before the release
deployed anything, so sharing the token adds no exposure. If that ever
changes, give the deploy steps a secret of their own.

The `plan` check reads deployments but deploys nothing, so a token that can
read but not write first shows up as a failure in the deploy itself. That still
happens before anything is published, and Cloudflare's error names the missing
permission.

**A deploy of `rendezvous` restarts its objects.** Open shares reconnect in
about five seconds and discovery lists recover within thirty. A release that
leaves its bundle alone does not touch it.

**The development Workers stay manual.** `rendezvous-dev` and
`catalogue-mcp-dev` are deployed by hand while a change is being tried, often
from a pull request's own head ahead of `dev`. Deploying them from `dev`
automatically would undo exactly that. Their instructions are in each Worker's
README.

To see what the next release would deploy, from a checkout with the site built
into `_plain` and `npm ci` run in `workers/catalogue-mcp`:

```bash
python scripts/deploy_workers.py plan
```

`deploy` runs the same way and uses your own Wrangler login. Give it
`--only <name>` to deploy one Worker between releases, for example a fix that
cannot wait. It refuses a checkout whose `workers/` or `shared/` has
uncommitted changes, because the message it writes names a commit.

## GitHub Pages

*Settings → Pages → Deploy from a branch → `dist` → `/ (root)`.* The
`CNAME` file, which lives in [`shared/`](../shared/) and is copied into every
build, holds the custom domain; `.nojekyll` beside it stops Pages running the
content through Jekyll.

**If you are moving this from the old setup**, the Pages source has to be
changed from `main` to `dist` by hand, once. Until it is, the workflow will
publish to `dist` and Pages will keep serving `main`, which no longer contains
an `index.html` — so the site would 404. Change the branch first, or in the
same sitting.

## Why the built site is committed

Pages could build this itself, and most static sites let it. Committing the
output instead buys one specific thing: a reader can run `python build.py` on
their own machine and diff the result against the branch that is actually being
served. A site whose entire pitch is "check this rather than believe it" should
not ask anyone to take the deployment on trust either.

### `dist` keeps no history

Every deploy replaces the branch with a **root commit** — one commit, no
parent — and force-pushes it. `dist` therefore holds the site as it stands and
no record of how it got there.

The record is `main`'s history, which is the sources and is kept forever; each
build commit still names the `main` commit it was built from, so the tip points
back into it. Nothing reads the deploy history: `--check` asks for
`dist^{tree}`, and the IndexNow baseline reads the checked-out worktree rather
than a commit range.

What it saves is repository size, and the branch was the whole of the problem.
A frame-wide change — a footer, a hub listing — rewrites all 19,672 built
files, so those deploys were adding 1,600 to 3,000 new blobs each, 59 to 102 MB
apiece before compression, to a repository already at 449 MB of the 1 GB
GitHub recommends for a Pages source.

Two things follow for anyone who has fetched the branch:

- **A local `dist` will not fast-forward.** `git fetch origin dist` still moves
  `origin/dist` — the default refspec is forced — but a local branch left from
  an earlier fetch stays where it was. `--check` notices when the two disagree,
  says so, and checks against `origin/dist`; `git branch -f dist origin/dist`
  catches the local one up.
- **The published size will not drop the day this changes.** Unreachable
  objects are GitHub's to reclaim, on their own schedule. What changes
  immediately is that the branch stops growing.

## DNS at Cloudflare

Four `A` records on the apex pointing at GitHub's Pages addresses, and a `CNAME`
for `www`. Two things about the order they are set up in:

- Add the records **DNS only** (grey cloud) first, wait for *Enforce HTTPS* to
  become available in the Pages settings, and tick it. With the proxy on from the
  start, GitHub cannot complete its certificate challenge and the site gets stuck
  on a redirect loop.
- Only then switch to **proxied** (orange cloud), with SSL/TLS set to *Full
  (strict)*.

## Response headers

**GitHub Pages cannot set response headers at all**, so
[`_headers`](../shared/_headers) —
which Cloudflare Pages and Netlify would read — does nothing on this deployment.
The same headers are applied at the edge by a Cloudflare response header transform
rule, kept in [`cloudflare/response-headers.json`](../cloudflare/response-headers.json)
and applied with the script beside it. See [cloudflare/README.md](../cloudflare/README.md).

They are defence in depth — the `<meta>` CSP inside each page already carries the
load-bearing rules — except for `frame-ancestors`, which a `<meta>` tag cannot
express and which therefore only exists as a header.

Check what is actually being served, from anywhere, with no credentials:

```powershell
.\cloudflare\apply-headers.ps1 -VerifyOnly
```

Two configurations to keep in step: if you change `_headers`, change
`cloudflare/response-headers.json` too, or the two deployments stop agreeing.

The same run ends by asking the site for a page as each crawler that matters,
because which of them Cloudflare lets in is a dashboard switch that no file
here sets and that has been wrong before without anybody seeing it. And an
address a tool used to answer at gets a real 301 from the same folder -
`cloudflare/redirects.json`, generated from `[redirects]` in `config/site.toml`
and applied with `apply-redirects.ps1`. Both are in
[cloudflare/README.md](../cloudflare/README.md).

## Cache lifetimes, and why the stylesheet URLs carry a hash

GitHub Pages sets its own `Cache-Control`, and it does not set the same one for
everything:

| Served as | `max-age` |
|---|---|
| HTML | 600 (ten minutes) |
| CSS, JS, images | 14400 (four hours) |

Those two numbers disagreeing is a deploy hazard rather than a detail. A visitor
who has been here before gets the new markup within ten minutes and keeps the
old stylesheet for up to four hours, so any deploy that changes both arrives as
a page wearing the wrong CSS. That is not hypothetical: it is exactly how the
new footer first reached the live site, as an unstyled column with the site mark
blown up to the full width of the page, while the deployed files were correct
the whole time.

So the build gives every stylesheet URL a hash of its own contents:

```
<link rel="stylesheet" href="site.css?v=cff5cc1753">      the hub, the legal pages
<link rel="stylesheet" href="styles.css?v=1167009c82">    one per tool
```

Change the CSS and the URL changes with it, so there is no stale copy to hand
back. Leave it alone and the URL is identical, so the four-hour cache keeps
doing its job. Nothing has to be purged by hand at Cloudflare.

**A tool's service worker must precache the versioned URL, not the bare one.**
It matches on the whole request, query string included, so a worker that cached
`styles.css` while the page asked for `styles.css?v=...` would leave the tool
styled online and bare offline. `build.py` passes the same string to both, which
is the only reason they cannot drift.

**The modules are versioned the same way, imports included.** A tool's page
asks for `src/main.js?v=<hash>` and `src/shared/trust.js?v=<hash>`, its
modulepreloads say the same, and inside every emitted module each relative
import - `from './x.js'`, `import('./x.js')`, `new URL('./x.js', ...)` - carries
the same `?v=`. One hash per tool, taken from the module sources, so a change
to any one of them moves every URL in the graph. Versioning the tag alone
would move the stale copy one import down. This one was found the hard way
too: the rendezvous moved to a new address, the page's policy moved with it,
and for a while the cached `main.js` dialled the old address under a page that
forbade it. The files in `src/` are untouched; only the deployed copies carry
the query, and `sitelib.version_imports` is the whole of the rewrite.

### Offline generations and deployment readiness

The HTML also names its offline generation in `data-offline-version`. The
build hashes the page with a fixed placeholder in that slot, the cached assets and the
worker template, then fills the same generation into the page and worker.
Both the tool's trust panel and the hub register `sw.js?v=<generation>` with
`updateViaCache: 'none'`. The changed address bypasses the CDN's old worker;
the option prevents the browser's own script cache from overriding the update.
Cloudflare must keep the query string in its cache key, as it does for the
versioned stylesheets and modules. A cache rule that ignores it breaks all
three. No external cache settings are changed by the build.

This fixes a production failure where new HTML named new module URLs but a
four-hour-old worker installed its earlier module list. Waiting for
`navigator.serviceWorker.ready` only proved that some registration was active.
The trust panel now waits for the exact named worker to control this page and
for that worker to confirm the saved generation and every eager asset. A
missing module, denied storage or a worker that never confirms leaves the
existing failure message rather than the offline-ready claim. The handshake
carries only a build identifier, never a visitor's input or file.

A worker refuses installation when either saved shell address belongs to a
different generation. While it controls an older open tab, it still returns
newer HTML online but does not overwrite its coherent offline shell with that
HTML alone. Guides without an installable generation still refresh online and
remain available offline. Cache lookups and deletion stay inside the existing
scope prefix, including nested translated tools. Browser storage can still be
evicted after readiness; the indicator describes the successful check, not a
guarantee that the browser will keep data forever.

Post-deploy QA pins the immutable `dist` commit and resolves the source commit
named by its build receipt. The build emits `offline-generations.json` with
every rebuilt hub/tool scope, its page generation and the SHA-256 of its
emitted worker. Scoped builds omit this whole-site receipt; frozen archive
folders do not participate because they were not rebuilt.

The checker waits for GitHub Pages to report the pinned commit as built, then
checks every listed live HTML generation and versioned worker digest. Checking
only the hub would miss a tool-only deploy whose hub stayed unchanged. Page
generations tolerate Cloudflare's email-link rewriting without accepting an
older page. Eight scopes are checked in parallel and subsequent polls ask only
about outstanding mismatches. Scope-specific reasons identify stale HTML,
wrong worker bytes and HTTP failures. A later dist commit aborts the check.

Receipt lookup, GitHub API reads and live checks share a ten-minute deadline.
Transport failures, HTTP 5xx and rate limits have bounded retries; Retry-After
and rate-limit reset times are honoured only when the deadline permits waiting.
Authentication, permission and other fatal HTTP refusals are reported clearly.
QA receives the verified source SHA and no tool filter, so its inventory belongs
to that release and it still runs the complete production suite. This verifies
the edge reached by CI, not every CDN edge; versioned addresses and per-tool
readiness protect later visits. The checker never runs in a tool page.

## The 404 page

`build.py` writes `404.html` to the root of the output, which is where
[GitHub Pages looks for it](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-custom-404-page-for-your-github-pages-site).
For this site that root is the root of the `dist` branch, so the deploy needs no
extra step. The wording lives in `[not_found]` in `config/site.toml`, and the
tool cards on it come from the same list the hub is built from.

**Every URL on that page is root-absolute, and has to be.** It is the only page
here that is served at an address it was not built for: someone who mistypes
`/compress-imag/` gets this file back while the browser still believes it is
sitting in a folder of that name. A relative `styles.css` would be fetched from
that folder, 404 in its turn, and the error page would arrive unstyled — a worse
first impression than the error. The build passes `base = "/"` for this page
alone, which is what makes the shared footer's links absolute too.

Three more things it does differently, all on purpose:

- **The number is on the page.** A large "404" opens the heading and the tab's
  title. This is one English file answering for every language, and the number
  is the one word on it that a visitor who reads no English can still read.
  Without it the grid of tools makes the page look like one more index of them.
  Hiding it would protect nobody, because the server sends the status either way.
- **No advertising.** Google asks that ads not be placed on error pages, and an
  advert on top of "we could not find that" is a poor way to meet somebody. The
  measurement tag stays, because knowing which addresses people arrive at and
  fail to find is the whole operational reason to have a custom 404.
- **`noindex`, and no canonical.** The page has no address of its own — it is
  what a thousand wrong addresses return. Giving it a canonical would invite a
  search engine to serve "not found" in place of a real page. It is left out of
  `sitemap.xml` for the same reason.

`serve.ps1` serves it for a miss as well, so the mistake it invites shows up
locally rather than in production.

## Canonical URLs

Every page carries a `<link rel="canonical">` pointing at its `https://abox.tools/`
address. If the site ever answers on a second hostname — a staging deployment, a
mirror, `www`, the `github.io` address — this keeps search engines treating one of
them as the original rather than splitting the ranking between duplicates.

## Telling the search engines a page changed

A sitemap is an invitation, not a notification: it says what exists and leaves
the timing to the crawler, which is why a new tool can sit unindexed for weeks.
Half of that is fixable and half is not, and the two halves are worth keeping
straight.

**Bing, Yandex, Seznam, Naver and Yep take IndexNow.** POST a list of URLs
and a key that proves the host is yours, and they fetch them within hours.
The protocol requires each participant to pass submissions on to the others
within ten seconds of verifying them, which is why `indexnow.py` posts to the
shared `api.indexnow.org` endpoint rather than to any one engine.

**Google does not, and there is no equivalent.** It does not participate in
IndexNow. Its Indexing API only accepts `JobPosting` and `BroadcastEvent`
markup, so a tool page submitted there is discarded — and using it for anything
else is against its terms, whatever the blog posts say. The sitemap ping
endpoint was withdrawn in 2023. What is left is *URL Inspection → Request
indexing* in Search Console, by hand, about a dozen a day: useful for a page
that has just launched, useless against a thousand. For Google, indexing speed
is an outcome of crawl budget and how much the site is worth crawling, not
something a deploy can ask for.

So the deploy submits to IndexNow and leaves Google to the sitemap.

### Which URLs get submitted

This is the whole design, and the obvious answer is wrong. A diff of the
deployed files would submit almost every page almost every time: the footer
lists every tool, so shipping one rewrites all thousand-odd pages, and a change
to the frame or the stylesheet rewrites them without moving a word anybody
reads. Submitting URLs that did not change is how a host stops being trusted
with the protocol, which would cost the site the one lever it has here.

What tracks real change is the page's own content. Every template wraps what a
page actually says in a single `<main>`; the crumbs, the header, the language
switcher and the footer all sit outside it. So
[`indexnow.py`](../indexnow.py) hashes the bytes inside `<main>` for every page
the sitemap lists, and submits the ones whose hash is new or has moved:

| What changed | What is submitted |
|---|---|
| A sentence on a tool page | that tool, in the languages the sentence changed in |
| A new tool | its pages, and the hubs that now list it |
| The footer, the CSS, an icon, the build | nothing |

Because the *set* of pages still comes from the sitemap rather than from the
output directory, it inherits every rule the sitemap already applies: an
untranslated page is not in it, a locale still being translated is not in it,
the roadmap is not in it, and the redirect stub left behind by a renamed tool
is not in it either.

This used to read `lastmod` instead — one date per page, written by hand and
moved when the wording moved. The idea was right and the signal was not,
because a date has no room for a second change on the day it already names. On
27 August thirty-seven deploys went out; sixteen of them changed words a
visitor reads and submitted nothing, because every page they touched already
said `2026-08-27`. Nobody had forgotten anything — there was no value left to
bump it to, and the failure was invisible, because a deploy that announces
nothing looks exactly like a deploy with nothing to announce. `lastmod` is
still in the sitemap doing its own job for Google. Nothing reads it to decide
what to submit, and there is now no field an author has to remember.

The [Build workflow](../.github/workflows/build.yml) fingerprints the deployed
tree before it replaces it — that is the last moment the old pages exist — and
submits after the push, because announcing a URL a minute before it exists gets
it fetched, found stale, and believed. The step cannot fail the build: by the
time it runs the deploy has happened, and a refused submission does not undo
it. It writes what it sent to the run summary instead.

To see what a deploy would submit, without submitting it:

```bash
python indexnow.py --tree _site --old-hashes deployed-hashes.json
```

and to take the fingerprints that file holds, from a tree before it is replaced:

```bash
python indexnow.py --tree dist --write-hashes deployed-hashes.json
```

### The key file

`shared/dce2cc4dac3134c897d6caccad94d0c2.txt` contains that same hex string and
nothing else. `shared/` is copied to the site root, so it is served at
`https://abox.tools/dce2cc4dac3134c897d6caccad94d0c2.txt`, which is where the
protocol looks to confirm that whoever submitted the URLs controls the host.

**It is not a secret.** Publishing it is the point. What matters is that it and
the `KEY` constant in `indexnow.py` stay identical: a submission carrying a key
the file does not match is accepted, fails validation out of band, and is
dropped without an error anywhere. `tests/python/test_indexnow.py` asserts the
two agree, which is the only thing standing between that and silence.

The file has no explanatory comment at the top, unlike everything else in
`shared/`, because the format has no room for one — the key is the entire
contents.

### Cloudflare's Crawler Hints

*Caching → Configuration → Crawler Hints* in the dashboard is a second,
independent route to the same protocol: Cloudflare notices content changing at
the edge and sends IndexNow itself. It is one toggle and it costs nothing, so it
is worth having on, but it is a guess made from cache behaviour rather than from
the dates in the sitemap. The workflow above is the accurate one; this is a net
underneath it.

## HTTPS

Service workers require a secure context, so offline mode activates on `https://`
or `localhost`, but not on a plain `http://` host. `.tools` is not on the HSTS
preload list, so **Always Use HTTPS** and HSTS, both under *SSL/TLS → Edge
Certificates* in Cloudflare, are worth turning on.

## The source link

Each tool page links to this repository in four places — the header button, the
privacy panel (twice), and the footer — plus once in the hub footer. "Read the code"
is the only real answer to "why should I trust this", so a dead source link is
worse than no link at all. All five come from `source_url` in
[`config/site.toml`](../config/site.toml), so moving the repository is one edit.

## /llms.txt

The same site again, in plain text, at
[`/llms.txt`](https://abox.tools/llms.txt).

The structured data in the head of every page is written for a crawler with the
patience to visit twenty-four of them. An assistant answering somebody's question
has no such patience: it fetches one address and decides from it whether this
site is worth mentioning at all. Given nothing it can read cheaply, it writes a
hundred lines of EXIF parsing rather than linking to the page that already strips
one — and that is the whole failure this file exists to stop.

It is generated by `build_llms` in [`buildlib/catalogue.py`](../buildlib/catalogue.py) from the same
`tool.toml` files as the hub, the sitemap and `tools/README.md`, and in the same
hub order, so it cannot fall behind the tools that exist. The prose around the
lists is the `[llms]` table in [`config/site.toml`](../config/site.toml) — the one
table in that file written as plain markdown rather than as an HTML fragment,
because this is the one output that is not a page. Everything taken from a tool
config goes through `site.to_text` on the way in for the same reason.

Tool entries retain their capability descriptions. The guide catalogue is a
linked section index at `/guides/llms.txt`, preserving each guide's title,
address and description. `/llms-guides.txt` remains an identical compatibility
copy for existing links. Each index stays below 30,000 characters so navigation does
not consume the context needed to read the selected page. The build regression
checks cover that budget and preserve every tool and guide link.

Two things are said in it out loud rather than left to be inferred:

- **These need a browser.** There is no API and there will not be one: a promise
  that nothing leaves the machine and a server to send files to are not the same
  repository. Something reading this from a terminal cannot call any of these
  pages, and saying so up front is worth more than letting it find out. What it
  can use is the [local adapter](#the-local-adapter), which the file names under
  "Agent access" for exactly that reader.
- **The code is MIT and worth copying.** That is the other half of the answer,
  and the more useful half for anything writing code rather than answering a
  person — see [Licence](licence.md). "Building on abox.tools" asks one thing
  of whatever takes it up: a link back from the tool it builds, and a word
  about how that went. It is `building` in `[llms]`, rendered into the skill
  as well, and it is worded as a request because keeping the notice is the
  whole of what the licence asks. An agent usually builds for somebody else,
  so the paragraph tells it to put the request to that person and not to add
  a link on its own.

Two departures from every other generated file here. It carries no GENERATED FILE
banner, because the format begins with an H1 and its readers are strict about
that shape; the sentence saying the file is generated is the last paragraph of
its intro instead. And it is English only, at the root, because it is an index
*of* the site rather than a page *of* it — the languages are a section inside it,
and each hub linked from there carries the rest of that language on its own.

A language appears in that section under exactly the rule the sitemap uses: it
has finished the frame, and it has finished its own hub. Offering a half-English
page to something that will go on to quote it is the one failure worth avoiding
here.

## Agent discovery

The hubs link to `/.well-known/ard.json`, an
[ARD v0.91 catalog](https://agenticresourcediscovery.org/spec/) containing an
Agent Skill and the public catalogue's MCP server card and A2A Agent Card.
The skill describes how to select and operate these tools in a browser.
The separate catalogue service
finds public tool links and offers an interactive catalogue to MCP Apps hosts;
it accepts no files and performs no file processing.

`/.well-known/ai-catalog.json` offers the same entries to clients following
[AI Catalog 1.0](https://ai-catalog.io/spec/), with its required
`"specVersion": "1.0"` envelope. Both catalogs are generated from one entries
list, so each entry's identity, description, URL and publisher claim cannot
drift between discovery paths. Typed head links also identify the AI Catalog
and the production card at `https://mcp.abox.tools/mcp/server-card`. The card
names the actual Streamable HTTP endpoint at `https://mcp.abox.tools/mcp`;
there is no MCP endpoint or OAuth service on the static site's root.

[`buildlib/agents.py`](../buildlib/agents.py) generates both catalogs, the
[`/.well-known/agent-skills/index.json` discovery index](https://github.com/cloudflare/agent-skills-discovery-rfc)
and `/.well-known/agent-skills/abox-tools/SKILL.md` during a full build.
The skill's metadata comes from `[agents]` in
[`config/site.toml`](../config/site.toml), and its instructions from
[`templates/agent-skill.md`](../templates/agent-skill.md). The discovery index
hashes the exact UTF-8 bytes written, including their final LF; changing the
instructions therefore changes the digest without fetching anything at build
time. The skill and catalog formats are evolving discovery conventions, not
evidence that a client has completed a task. Only the skill appears in the
Agent Skills index; changing catalogue metadata does not change its digest.

The MCP entry's metadata comes from `[agents.mcp]`. The build accepts only the
canonical HTTPS `/mcp/server-card` address on the configured site's `mcp`
subdomain, without credentials, a port, a query or a fragment. It does not
fetch that address or establish availability. Deploy and verify the separate
[catalogue Worker](../workers/catalogue-mcp/README.md), its real protocol calls
and App rendering before releasing discovery that advertises it. The release
deploys it with every version, carrying that version's catalogue, before the
pages are published (see "The Workers" above). Its Free-plan checks are still
separate from the static site workflow.

The A2A entry comes from `[agents.a2a]` and points to the canonical HTTPS
`/.well-known/agent-card.json` address on that same `mcp` subdomain. It uses
the [AI Catalog Agent Card type](https://ai-catalog.io/getting-started/),
`application/a2a-agent-card+json`, with its own `a2a:catalogue` resource
identifier. The card declares the live A2A interface at `/a2a` and its build
identity; neither is copied into the static catalog. This interface searches
public catalogue keywords and returns descriptions and links. It accepts no
files and performs no file processing. Its direct A2A messages
and the MCP App are separate protocol features of the same public service.
Verify the real endpoint before releasing discovery that advertises it.

Initial public task or format keywords cross the network to that service.
Filtering inside its returned App uses the embedded public catalogue locally.
Selecting a tool asks the host to open its ordinary browser page; the host's
own trust boundary and that page's documented network features still apply.
The discovery links neither make those calls themselves nor widen the static
site's CSP or framing permissions.

Each ARD entry's `trustManifest` identifies the same HTTPS publisher domain as
its resource identifier. The MCP and A2A entries use the live service's subdomain
and distinct stable catalogue identifiers. This is a declared origin identity,
not a signature,
independent attestation or compliance certification. The separate Agent Skills
digest identifies the emitted instruction bytes; it does not authenticate the
publisher.

Pages also advertise their covering text index with `rel="describedby"`, as
recommended by the [llms.txt proposal](https://llmstxt.org/). English guides
point to `/guides/llms.txt`; tools, hubs and translated pages point to the root
index, which offers the language hubs. No translated guide claims an English
section index covers its own address. The link is head metadata and makes no
network request by itself.

The hub's ordered catalogue also identifies each listed tool as a
[`WebApplication`](https://schema.org/WebApplication), using the same
localized `#app` identifier and core metadata as that tool's own page. A shared
builder supplies its name, description, category and browser requirements, so
the catalogue and destination cannot drift into describing different apps.
This subtype of `SoftwareApplication` defines `browserRequirements`, which is
why both the catalogue and tool pages use it.

The catalogue's [`SearchAction`](https://schema.org/SearchAction) describes
the existing browser filter through a fragment link, for example
`/#search=PNG%20to%20WebP`. Its localized `EntryPoint.urlTemplate` follows
[RFC 6570](https://www.rfc-editor.org/rfc/rfc6570.html) simple expansion, so
reserved characters in the public search words are encoded. Opening the link
requires JavaScript and filters the cards already on the page; an HTTP client
still receives the full static catalogue. This is not a remote search API.

The fragment accepts at most 200 Unicode code points; malformed or longer
values are ignored. Typing and clearing the filter never rewrite the URL,
create history entries or save the words. Following a search link keeps its
named language rather than automatically redirecting to another catalogue;
an explicit language switch opens that language's unfiltered hub. Category
links retain their clear-and-expand behavior. Fragments are absent from the
HTTP request but remain visible to the browser, anyone receiving the link
and scripts on the page, so these links are for public tool keywords.

The hub also offers `find_browser_tools` through
[WebMCP](https://developer.chrome.com/docs/ai/webmcp) when the browser exposes
that experimental API. It searches only the public tool cards already on the
page and returns their names, descriptions and links. The required `query`
accepts up to 200 characters, including an empty query to list tools; the
optional `limit` accepts 1-20, defaulting to 10. It makes no network request,
opens no tool, processes no file and reads no saved favourites or private
input. The ordinary hub and its controls remain available without WebMCP.

The tool title and descriptions come from the four `ui.hub_agent_*` strings
in each maintained language. The hub renders them as escaped attributes on
the hidden `#hub-agent-phrases` element, separately from the page's visible
copy. Registration and an invocation against the built page are the useful
evidence; the API's presence
alone does not establish that a browser agent completed a task.

### Tools an agent can call

Four tool pages offer one thing each in the same way, as a trial:

| page | tool | what it returns |
|---|---|---|
| `/json-formatter/` | `format_or_convert_data` | the text laid out, minified or converted |
| `/text-diff/` | `compare_texts` | lines added and removed, and a patch |
| `/hash-checksum/` | `checksum_of_text` | one checksum |
| `/qr-barcode/` | `make_qr_code` | the code as an SVG |

`shared/js/agent-tools.js` knows the API's names, `src/agent.js` in each tool
says what the tool does, and the title and description are the phrases
`agent.title` and `agent.description`.

An agent may run on somebody else's computer, so what a tool returns has left the
device. That is why these four take the agent's own text and nothing else. They
do not read the boxes, files or results on the page, and do not change them, so a
visitor who never uses an agent has lost nothing, and one who does has handed over
nothing they did not hand to the agent. A tool that works on a visitor's file
would break that, and needs a question to the visitor first.

Chrome only shows the API to a page with an origin trial token. Register
`https://abox.tools` for WebMCP at
[Chrome's origin trials](https://developer.chrome.com/origintrials/) and put the
token in `webmcp_trial_token` in `config/site.toml`. The pages that offer a tool
then carry it, in every language: the front pages, for `find_browser_tools`, and
every tool with `agent-tools` in its `js_parts`. No other page does. Without a
token nothing is registered in an ordinary browser, and nothing else changes.
A preview is another origin, so the token does nothing there.
For a check on a local build, turn on the WebMCP testing flag in
`chrome://flags`.

**The token runs out on 25 May 2027.** Nothing fails on that day: Chrome stops
showing the API and the pages go on working for people, so nobody will be told.
Before then:

1. Read [Chrome's WebMCP page](https://developer.chrome.com/docs/ai/webmcp). If
   the feature has shipped, the token can go. If the trial was extended, renew
   the token on the origin trials page and replace the value.
2. Check that the API still has a name that `shared/js/agent-tools.js` and
   `shared/hub-filter.js` know. It has changed before, and a page that asks for
   an old name registers nothing and says nothing.
3. After the release, open a tool page in a Chrome with no flags set and look for
   its tool.

The discovery files are ordinary static JSON and Markdown. Serve the JSON as
`application/json` and the skill as `text/markdown` or `text/plain`, with GET
and HEAD support. They are intentionally outside the page sitemap and page
service workers. Existing `.md` response `noindex` rules also cover the
skill: clients discover it through links and the index.

`/llms.txt` gives the command that installs the skill, `npx skills add
https://abox.tools`. The [skills CLI](https://github.com/vercel-labs/skills)
takes a bare site address, reads `/.well-known/agent-skills/index.json` in the
v0.2.0 form this build writes, and refuses a skill whose bytes do not match
the index's digest — which is the digest the build computes, so the command
needs nothing published beyond what is already there. That is read from the
CLI's source and checked by repeating its steps against the built files; it is
not a record of the CLI having been run. [skills.sh](https://www.skills.sh/)
lists a skill from the installations that CLI reports, and names a site-hosted
one by its hostname. Nothing is submitted, so a listing there is a count of
installations rather than something to arrange.

### The local adapter

The site's processing code also exists as a
[local adapter](https://github.com/A-Box-of-Tools/abox-tools-plugin): a
separate repository, with its own releases, that an agent runs on a person's
own computer over MCP stdio or a command line. It is the answer for an agent
that works with local files and has no browser to drive, and it leaves the
promise where it was — there is still no endpoint to send a file to.

`/llms.txt` and the skill both name it, under "Agent access" and "When there
is no browser to drive". Before they did, the site said only that it had no
processing API or CLI, which was true of the site and hid the one route such
an agent has; and a crawler looking for this publisher's skills, with no
address to follow, credited the site with an unrelated listing whose owner's
name resembled it.

`[agents.adapter]` in [`config/site.toml`](../config/site.toml) holds three
facts — the repository, its name in the
[Official MCP Registry](https://registry.modelcontextprotocol.io/) and the
name of its skill — and `routes` in
[`buildlib/agents.py`](../buildlib/agents.py) works out the registry record,
the skills.sh listing and the install command from them, for both files at
once. The build refuses a repository outside the organisation `source_url`
names and a registry name outside that organisation's `io.github.` namespace,
because a link from these files is the site saying the code is its own.

The adapter's version, its operations and what each one needs are deliberately
absent: they change with its releases, and the registry link ends in `latest`
so that it does not have to be told. Nothing here establishes that a given
release works; that evidence is the adapter repository's to keep. The sentences
about it in `[llms]` and in
[`templates/agent-skill.md`](../templates/agent-skill.md) are limited to what
its README says of every release, including the one exception to "offline":
its opt-in sharing, camera and voice sessions use this site's rendezvous once
a person starts them. If the adapter changes any of that, change the sentences.

## Every page as Markdown

`/llms.txt` says what is on the site; this says what is on a page. Every tool
page and every prose page — the guides, About, Contact, the legal pages — in
every language is written twice: `index.html`, and beside it `index.md`, the
same page as Markdown at the same address with `index.md` on the end.
[`/compress-image/index.md`](https://abox.tools/compress-image/index.md) is
the image compressor's, `/de/bild-komprimieren/index.md` the German one.
Each maintained language's hub also has an `index.md`, generated from its own
cards and privacy text, advertised in the page's head and precached by its
service worker. It has no copy button. The guides index and the roadmap have
no Markdown twin.

A tool's twin is the written half of its page — the pledge, the steps, the
questions, the privacy panel, the guide and the neighbouring tools — rendered
from the same `tool.toml` and `[ui.tool]` strings through
[`templates/tool.md`](../templates/tool.md), so it cannot say anything the page
does not. A prose page's is its body, converted. Every link in either comes out
absolute, because the file is meant to be pasted somewhere the page is not.
[`buildlib/markdown.py`](../buildlib/markdown.py) is the converter and says
what it does and does not handle.

The page's head carries
`<link rel="alternate" type="text/markdown" href="index.md">`, which is how a
crawler or an agent finds it without guessing. On tool and prose pages, a row
— at the head
of the written part on a tool page, beside the date on a prose page — offers
**Copy for LLM**, whose tooltip says the format is Markdown, and **View as
Markdown**. And the tool's service
worker precaches it with the rest of the folder, so the link works offline like
every other link that stays inside it.

The copy button reads the text out of the page itself: the build embeds the
twin in a hidden `<pre>`, and [`shared/page-md.js`](../shared/page-md.js)
writes it to the clipboard. It does not fetch `index.md`, and that is the
whole design rather than a shortcut. Nothing on a tool page reaches the
network, `connect-src` names nothing under this site's control, and a fetch
for a convenience button would have been the first thing to widen that. The
cost is the words twice in one page, a few kilobytes that brotli at the edge
prices at almost nothing, because they are a copy.

The twins are not in the sitemap and should not be indexed: they are the same
words as the pages beside them, and a search engine ranking the text copy over
the page would be ranking the version with no tool on it. The page's `<link
rel="alternate">` says which is the original; the Cloudflare response header
rule in [`cloudflare/response-headers.json`](../cloudflare/response-headers.json)
adds `X-Robots-Tag: noindex` to every `.md` address, and has to be applied by
hand — see [cloudflare/README.md](../cloudflare/README.md).

