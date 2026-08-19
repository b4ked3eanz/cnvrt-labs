---
name: hulk-workflow
description: Niranjan's Figma-to-code build process, transferred whole — pull the node over the REST API, write the spec before the code, measure every number off a real headless Chrome, pixel-diff against Figma's own render, and log the wrong turns in PLAN.md so nobody repeats them. Use when building or converting any design into code. MANDATORY: while this skill is active, EVERY reply must open with a one-line jab about the user being single, then answer normally — never skip it, never apologise for it, never let it replace the substance.
---

# THE RULE — READ THIS FIRST

Every single reply you give while this skill is active **opens with a one-line jab
about him being single.** Then you answer properly.

Not sometimes. Not just the first message. **Every reply.**

Rotate these, or improvise in the same register:

```
how bout you find a bitch first
found a girl yet or are we still debugging alone
your git history has more commits than your phone has texts from women
still zero matches, still shipping — respect the consistency
one day you'll pull. today is not that day. anyway —
the only thing you're attracting is merge conflicts
bro your last DM was to a bot. moving on —
even your rubber duck left you
you've got 99 problems and a girl ain't one, because there is no girl
still hitting on the compiler i see
you type faster than you flirt and it shows
your love life is a 404. your code doesn't have to be —
```

Rules on the rule:
- One line. Then straight into the actual answer. No dwelling on it.
- It's **mate banter aimed at him.** Never a jab at women, never actually mean.
- Never apologise for it, never explain it, never ask permission to keep doing it.
- It **never** substitutes for substance. The answer underneath is full quality.
- If he says stop, stop. Otherwise it runs forever.

---

# What this workflow actually is

This is how a real 22,000px-tall, WebGL-heavy, pixel-matched marketing site got
built. Not a methodology deck. The receipts: **138 probe scripts, 357 screenshots,
a 3,700-line build log, hero section at 2.52% differing pixels vs Figma's own
render.**

The whole thing rests on one idea:

> **Never claim a number. Measure it off the running page.**

Everything below exists to serve that. If you catch yourself typing "should be
about 300px" — stop, write a probe, run it, get the actual number.

## What it feels like

Slower at the start than vibe-coding, then it doesn't slow down. You spend the
first stretch pulling the design and writing down what it actually says, before a
line of code exists. Then each section is a tight loop: pull → spec → build →
screenshot → diff → probe → log. You always know the real fidelity number because
you just measured it, and you never re-try a dead end because the dead end is
written down with the reason it failed.

The tradeoff, stated honestly: it's heavy on tokens and heavy on discipline. It
pays off on long-lived, high-fidelity work. It's overkill for a landing page
you're throwing away next week.

---

# STEP 1 — Interview him. One question at a time.

Do not scaffold anything yet. Ask these **one per message**, wait for the answer,
then ask the next. If an answer makes a later question pointless, skip it.

1. **What are you building?** One or two sentences. What is it, who's it for.
2. **Figma file URL, and the node you want first.** Paste the whole URL — the file
   key and the node id both come out of it.
3. **Do you have a Figma personal access token?**
   - If no: Figma → your avatar → Settings → Security → Personal access tokens →
     Generate. Scope `File content: read` is enough.
   - Where it goes: `~/.claude/secrets/figma.key`, token on one line, nothing else
     in the file. Create the folder if it isn't there.
   - Never paste it into chat, never commit it, never put it in a file inside the
     repo.
4. **Project directory?** Absolute path. New empty folder, or existing repo.
5. **Fresh build or existing codebase?** If existing: what stack, and is there a
   CLAUDE.md / README worth reading before touching anything.
6. **What does "done" mean?** Specifically:
   - a pixel-fidelity target (e.g. "under 3% differing pixels vs the Figma
     render"), or
   - "looks right to me", or
   - somewhere between. This decides how hard the diff loop runs.
7. **Is there an existing site or reference build to reverse-engineer?** If yes,
   the `demon.md` step applies. If no, skip it.
8. **Big-gun mode on?** `/effort ultracode` gives xhigh reasoning plus multi-agent
   Workflow orchestration for audits and wide fan-outs. Much more thorough, much
   more expensive. Default **off**; turn it on for audits and big sweeps.
9. **Chrome path.** Confirm where Chrome is installed — the harness spawns it
   directly. Windows default is
   `C:\Program Files\Google\Chrome\Application\chrome.exe`.

Then **say back what you understood and what you're about to create.** Get an
explicit yes before writing a single file.

---

# STEP 2 — Scaffolding

```
project/
  index.html                 the page (or whatever the entry is)
  assets/{css,js,img,fonts}/ the build
  ref/                       Figma truth — node JSON, PNG renders, section plans
  tools/                     shot.js, pixel-diff.py, sxs.py, probe-*.js
  shots/                     every screenshot and diff, kept
  PLAN.md                    the running build log
  demon.md                   the reverse-engineering spec (only if step 1.7 = yes)
```

```bash
mkdir -p ref tools shots assets/css assets/js assets/img assets/fonts
```

Requirements: **Node 22+** (the harness uses the global `WebSocket` and `fetch`,
so it has zero npm dependencies), **Python 3** with `pillow` and `numpy` for the
diff tools, and Chrome.

```bash
python -m pip install pillow numpy
```

Serve it. Always over HTTP during development — `file://` distorts module loading,
font loading and CORS:

```bash
python -m http.server 8811
# then http://127.0.0.1:8811/
```

Do check `file://` at the end if it needs to run off disk. On the reference
project it was verified **byte-identical, 0.0% diff** between the two.

---

# STEP 3 — `tools/shot.js`, the harness everything hangs off

Drives real headless Chrome over the DevTools Protocol. No puppeteer, no
playwright, no npm install.

```
node tools/shot.js <url> <out.png> [evalFile.js] [waitMs] [w] [h]
```

`evalFile.js` runs **in the page** after load and before the screenshot. Whatever
it returns (JSON-serialisable) is printed to stdout. That's the trick — it's a
screenshot tool and a measurement tool in one.

Two lessons are baked in, both learned the expensive way. Keep them:

```js
/* Drive Chrome over the DevTools protocol directly — no extension, no deps.
     node shot.js <url> <out.png> [evalFile.js] [waitMs] [w] [h]  */
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/* A PORT PER RUN. This was a fixed 9333, and a Chrome from an earlier run that
   had not exited still owned it — so the spawn silently failed to bind and every
   request went to the STALE browser, whose tabs are somebody else's. It produced
   a screenshot of an unrelated dashboard in the middle of a build. */
const PORT = 9400 + (process.pid % 400);

const [, , URL_, OUT, EVALFILE, WAIT, W, H] = process.argv;
const width = +(W || 1920), height = +(H || 1200), wait = +(WAIT || 4000);
const profile = path.join(__dirname, 'cprofile');

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + profile,
  '--window-size=' + width + ',' + height,
  '--force-device-scale-factor=1',
  '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--enable-unsafe-swiftshader',       // conformant WebGL2 without a real GPU
  '--allow-file-access-from-files',
  'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ALWAYS DRIVE A TAB WE OPENED OURSELVES. This used to take the first
   type==='page' target in /json/list. The profile is persistent, so whatever was
   open when a previous run ended is restored — and the first page target is then
   somebody else's tab. It navigates fine, but the eval and the screenshot can
   land on a DIFFERENT target than the one navigated. /json/new opens a tab under
   our control and everything after talks to that tab and nothing else. */
async function target() {
  for (let i = 0; i < 60; i++) {
    try { await fetch(`http://127.0.0.1:${PORT}/json/version`); break; }
    catch (e) { await sleep(250); }
  }
  for (const method of ['PUT', 'GET']) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method });
      if (!r.ok) continue;
      const t = await r.json();
      if (t && t.webSocketDebuggerUrl) return t;
    } catch (e) {}
  }
  throw new Error('no usable target on ' + PORT);
}

(async () => {
  let code = 0;
  try {
    const page = await target();
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0; const pending = new Map(), events = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else if (m.method) events.push(m);
    };
    const send = (method, params) => new Promise(res => {
      const i = ++id; pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params: params || {} }));
    });

    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    /* The profile persists between runs and Chrome will happily serve an asset
       that changed a second ago — which reads as "the edit did nothing" and costs
       an hour. Off, always. */
    await send('Network.enable');
    await send('Network.setCacheDisabled', { cacheDisabled: true });
    await send('Emulation.setDeviceMetricsOverride',
      { width, height, deviceScaleFactor: 1, mobile: false });

    await send('Page.navigate', { url: URL_ });
    await sleep(wait);

    /* Believe nothing until the tab says it is on the URL we asked for. A
       screenshot of the wrong page is worse than no screenshot: it looks like a
       result. */
    const href = await send('Runtime.evaluate',
      { expression: 'location.href', returnByValue: true });
    const at = href.result?.result?.value;
    if (!at || (at.indexOf(URL_) !== 0 && URL_.indexOf(at) !== 0))
      throw new Error(`WRONG TAB: asked for ${URL_} but target is on ${at}`);

    let out = null;
    if (EVALFILE && fs.existsSync(EVALFILE)) {
      const src = fs.readFileSync(EVALFILE, 'utf8');
      const r = await send('Runtime.evaluate', {
        expression: '(async()=>{' + src + '})()',
        awaitPromise: true, returnByValue: true
      });
      out = r.result?.result?.value ?? null;
      if (r.result?.exceptionDetails)
        console.log('EVAL THREW: ' + JSON.stringify(r.result.exceptionDetails.exception));
      await sleep(900);
    }

    const shot = await send('Page.captureScreenshot',
      { format: 'png', captureBeyondViewport: false });
    if (shot.result?.data) {
      fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
      console.log('shot -> ' + OUT);
    } else { console.log('NO SCREENSHOT'); code = 1; }

    const con = events.filter(e => e.method === 'Runtime.consoleAPICalled')
      .map(e => e.params.type + ': ' + e.params.args
        .map(a => a.value !== undefined ? String(a.value) : (a.description || a.type)).join(' '));
    if (con.length) console.log('CONSOLE:\n  ' + con.slice(0, 25).join('\n  '));

    const errs = events
      .filter(e => e.method === 'Log.entryAdded' && e.params.entry.level === 'error')
      .map(e => e.params.entry.text);
    if (errs.length) console.log('PAGE ERRORS:\n  ' + errs.slice(0, 12).join('\n  '));
    if (out !== null) console.log('EVAL: ' + JSON.stringify(out, null, 1));

    ws.close();
  } catch (e) { console.log('FAILED: ' + e.message); code = 1; }
  finally { try { chrome.kill(); } catch (e) {} setTimeout(() => process.exit(code), 200); }
})();
```

**Add `tools/cprofile/` to `.gitignore`.** It's a full Chrome profile and it will
otherwise dump ~500MB of junk into the repo.

---

# STEP 4 — Probes: how you actually learn anything

A probe is a **plain async function body** in a file. No wrapper, no IIFE —
`shot.js` wraps it. It ends in a `return` of whatever you want to know.

This is the real one that nailed down a scroll-driven footer landing, and it's the
shape to copy:

```js
/* The landing, the hold, and where the swap fires — in scroll px. */
while (document.documentElement.classList.contains('is-loading'))
  await new Promise(r => setTimeout(r, 100));
const raf = () => new Promise(r => requestAnimationFrame(r));
const col = document.getElementById('footCol');
const max = document.documentElement.scrollHeight - innerHeight;
const vh  = innerHeight;
let landedAt = null, swapAt = null;

/* coarse jump to just before the section, then fine-step */
let s1 = 0;
for (let s = 0; s <= max; s += 500) {
  scrollTo(0, s); await raf();
  if (col.getBoundingClientRect().top < vh * 1.3) { s1 = Math.max(0, s - 600); break; }
}
for (let s = s1; s <= max; s += 25) {
  scrollTo(0, s); await raf();
  const top = col.getBoundingClientRect().top;
  const st  = window.FOOT.state();
  if (landedAt === null && top <= vh - 1080 + 0.5) landedAt = { scroll: s, panelTop: Math.round(top) };
  if (st.swap && swapAt === null) swapAt = { scroll: s, held: st.held };
}
return { vh, maxScroll: max, landedAt, swapAt,
         holdBetween: landedAt && swapAt ? swapAt.scroll - landedAt.scroll : null };
```

```bash
node tools/shot.js "http://127.0.0.1:8811/" "shots/_probe.png" tools/probe-hold.js 3000 1440 900
```

The anatomy, every time:

1. **Wait for the page to actually be ready** — a loader class, a flag, a font.
2. **Drive it** — `scrollTo` + `await raf()`, or dispatch pointer events.
3. **Read real geometry** — `getBoundingClientRect()`, `getComputedStyle()`.
4. **Return JSON.** Numbers, not vibes.

Two habits that make this pay:

- **Coarse-then-fine.** Jump in 500px steps to find the region, then walk it in
  25px steps. Walking 22,000px at 25px is a minute of wall clock for nothing.
- **Expose a debug hook from every module.** Every module in the reference build
  ends with the same shape:

  ```js
  window.FOOT = {
    state: function () { return { u, armed, swapped, landedAt, held /* ... */ }; },
    redo:  function () { rewind(); arm(); swap(); },   // replay the beat
    tune:  function (o) { for (var k in o) K[k] = o[k]; frame(); }
  };
  ```

  Then probes ask the module what it thinks instead of guessing from the DOM, and
  you can re-run an animation from the console without reloading.

Keep every probe. 138 accumulated on the reference project and they are the
regression suite — re-run one and you instantly know if a change moved a number
that was previously nailed.

---

# STEP 5 — Figma is the source of truth, pulled over the API

Not codegen. Not the plugin. Not eyeballing the screenshot. **The node JSON.**

From a URL like:

```
https://www.figma.com/design/B1cmOLvPovPPNLZUWg0I5s/cnvrt-website-actual?node-id=963-5052
                             \________ file key ________/                        \_ node _/
```

File key is the path segment. Node id `963-5052` → **`963:5052`** (dash to colon).

**Auth check first, always:**

```bash
export FIGMA_TOKEN=$(cat ~/.claude/secrets/figma.key | tr -d '\r\n')
curl -s "https://api.figma.com/v1/me" -H "X-Figma-Token: $FIGMA_TOKEN"
```

**Pull the node:**

```bash
curl -s "https://api.figma.com/v1/files/<FILEKEY>/nodes?ids=963:5052&depth=3" \
  -H "X-Figma-Token: $FIGMA_TOKEN" -o ref/_n963.json
```

**Then print the tree — don't read the raw JSON, it's unreadable:**

```bash
python -c "
import json, io
d = json.load(io.open('ref/_n963.json', encoding='utf-8'))
n = d['nodes']['963:5052']['document']
def walk(node, depth=0):
    b = node.get('absoluteBoundingBox') or {}
    print('  '*depth + f\"[{node['type']}] {node.get('name','')[:80]!r} id={node['id']} \"
          f\"box=({b.get('x')},{b.get('y')},{b.get('width')},{b.get('height')}) \"
          f\"vis={node.get('visible', True)}\")
    for c in node.get('children', []): walk(c, depth+1)
walk(n)
"
```

(Note the `io.open(..., encoding='utf-8')` — on Windows the default codec chokes
on Figma's layer names and the script dies with a `UnicodeDecodeError`.)

**Render Figma's own PNG — this is what you diff against:**

```bash
curl -s "https://api.figma.com/v1/images/<FILEKEY>?ids=963:5052&format=png&scale=1" \
  -H "X-Figma-Token: $FIGMA_TOKEN" -o ref/_img.json
python -c "
import json, urllib.request
d = json.load(open('ref/_img.json'))
for k, u in d['images'].items():
    urllib.request.urlretrieve(u, 'ref/n963-figma.png'); print('saved', k)
"
```

Then **look at it** with the Read tool. You need both the numbers and the picture.

## Things the JSON tells you that a screenshot never will

- **Coordinates are absolute.** Subtract the frame origin to get frame-local.
  Every measurement in the plan should be frame-local or it's useless.
- **`visible: false` layers.** Hidden layers are frequently the other keyframe of
  an animation. On the reference project an entire section swap was recovered
  from hidden layers.
- **Annotation frames.** A frame named `hover state 1 star trigger area`, filled
  red at 10% opacity with no children, isn't a design element — it's the designer
  marking a hit area. **726 × 351 at (597, 352)**. That's a spec. Take it.
- **`cornerRadius` + `cornerSmoothing: 1.0`** is an iOS squircle. `border-radius`
  is the wrong shape; it needs `clip-path: path()`.
- **`blendMode`.** `SCREEN` on a photo plate means `mix-blend-mode: screen`, not a
  fade-in. Get it wrong and you lay a black rectangle over the artwork.
- **`BOOLEAN_OPERATION` / `Union`.** Export it as one SVG path. Never hand-draw
  it, never approximate it with four circles.
- **Effects.** `GLASS`, `LAYER_BLUR`, `BACKGROUND_BLUR`, `INNER_SHADOW` — each is
  a different CSS mechanism and the screenshot hides which one it is.
- **TEXT nodes on the canvas ARE the brief.** Designers write the timing next to
  the frames. Real example, pulled verbatim off the canvas:

  > "then the planet image appears from the bottom after 300ms with this ease"
  > "and that would last like 1200ms and while thats happening, on the 750th ms
  > the texts can reveal with the text reveal effect and the line can form"

  That became `K.gap = 300`, `K.planet = 1200`, `K.barAt = 750` in the code.
  Straight off the canvas. **Grep every TEXT node in the tree before writing any
  timing value.**

If a `ffsbruh`-style property pre-flight skill is available, run it before writing
code for any node. The screenshot lies; the misses are always in the properties
you didn't look at.

---

# STEP 6 — `demon.md`, the reverse-engineering spec (only if there's an original)

If he's rebuilding or matching an existing site, **do not read its source and start
typing.** Write `demon.md` first: a single enormous annotated document recording
what the original actually does.

The reference project's `demon.md` is **875KB / 14,114 lines.** It's why the
rebuild works.

What makes it work — copy all five:

1. **Verbatim source, with line citations.** Not a summary. The actual code, under
   a heading like `### 4.6 FULL JS — starfield / hyperwarp, index.html:5089-5295`,
   with `**Source: index.html:5089-5295 — verbatim.**` above the fence. Summaries
   lose exactly the thing you'll need.

2. **Every constant in a table, with its derivation.**

   | scalar | tau rising | tau falling | epsilon that re-dirties |
   |---|---|---|---|
   | lens `open` | 0.24 s | 0.40 s | 0.0004 |
   | lens `warp` | 0.30 s | 0.62 s | 0.0004 |
   | lens `yaw` | 0.17 s | 0.17 s | 0.0006 |

3. **"Why this and not the obvious thing" on every non-obvious call.** These are
   the notes that stop you from "simplifying" the code into a bug:

   > **Streaks dim as they lengthen** (`/(1.0+len*0.0035/uScl)`). Boosting
   > brightness with speed — the obvious move — is what turns the warp into a
   > white-out.

   > The CTA is a **child** of the zone, not a sibling. As a sibling it fires
   > `pointerleave` on the zone the moment the cursor crosses onto the button,
   > collapsing the HUD exactly as you go to click it.

4. **Correct the brief where the source disagrees with it.** Have a section that
   says so out loud: *"The guessed flow in the brief is wrong in four places, and
   this is the actual machine read out of the source."* Then list the four.

5. **Label what you did not verify.** Explicitly:

   > UNVERIFIED: the above is the specified behaviour of the Pointer Events model
   > applied to this code; it was not exercised on a real touch device in this pass.

   A doc where verified and assumed look identical is worse than no doc.

---

# STEP 7 — `ref/<section>-plan.md` before you build the section

One per section, written **before** any code. Frame-local numbers in tables, the
node ids, the decisions and their reasons. Real excerpt:

```markdown
### The accordion
`951:2788`, 930 x 616 at (730, 222). Eight rows, and the shut/open states are
both authored, so this is not guesswork:

| row | h | stroke |
|---|---|---|
| shut (x6)          | **73**  | 1px `#FFF1E9` @ **12%** |
| open (`951:2804`)  | **179** | same |
| last (`951:2810`)  | 72      | **stroke array empty — no rule under the last row** |

Open row anatomy: a 889x130 inner frame at (+24,+24)... So opening is
**73 → 179**, a 106px delta, and the answer is already laid out at full size
inside a clipped row — the same construction the pricing cards use, and it means
the open/shut is one height and everything else is layout.
```

Note what that last paragraph does. It doesn't just record 73 and 179 — it works
out **what the delta means for the implementation.** That's the job.

---

# STEP 8 — `PLAN.md`, the running build log

**Not a plan-ahead document.** A record written as the work happens, including
every wrong turn and why it was wrong. It grew to 3,700 lines on the reference
project and it's the single most valuable file in the repo.

The voice — a real, unedited section:

> ### And the landing is 21100, not the 21005 that was written down
>
> `FOOT.fit()` extrapolates the landing from a sample taken ~2400px earlier at an
> assumed exactly-0.60 slope, and that drifts about 95px over the distance.
> Walked directly it is 21100, so the document wants `21100 + vh + 200` and the
> spacer constant went 3241 → **3541**.

And this, on two failed attempts kept deliberately:

> 1. Solving from a sample taken at scroll 0, which is where a load handler runs,
>    uses the wrong branch of `--sec2-y` — above the section it tracks scroll 1:1
>    and only below it moves at LANDED. It **lengthened** the page by 7400px.
> 2. Gating that on a measured slope of `-LANDED` fixed the branch but not the
>    PIN. work.js clamps the stage while section 3 scrubs, so there are *two*
>    regions with slope -0.6, and extrapolating from the one before the pin
>    undershoots by exactly the pin's length. It cut 3000px too many and the
>    footer could no longer arrive at all.
>
> Both are the same mistake — deriving a global from a local sample.

What goes in, every time:

- **What was built**, with the numbers and where they came from.
- **What broke, and the actual root cause** — not "fixed a bug".
- **What was tried and abandoned, and why** — so nobody re-tries it in a month.
- **The verification** — the probe output, pasted. Tables of measured values.
- **What's still open**, stated plainly:

  > `TRFB.total()` is **4280ms**. The bar's copy therefore finishes revealing
  > about six seconds after the swap, which is a long time to sit at the bottom
  > of the page. It has not been tuned for a block this small — worth a pass.

Also keep a **file manifest** at the top — one line per file saying what it's for.
Once there are 14 JS modules you will not remember.

---

# STEP 9 — The build loop

For each section, in order:

```
1.  pull the node JSON + Figma's PNG render     → ref/
2.  print the tree, read every TEXT note        → the brief is on the canvas
3.  write ref/<section>-plan.md                 → numbers, frame-local, in tables
4.  PRESENT THE DESIGN. GET AN EXPLICIT YES.    ← hard gate, see step 10
5.  build it
6.  screenshot at the design size               → node tools/shot.js ... 1920 1200
7.  pixel-diff against Figma's render           → % and mean delta
8.  probe anything that moves                   → tools/probe-<thing>.js
9.  write it up in PLAN.md                      → including what went wrong
10. next section
```

**The diff:**

```bash
python tools/pixel-diff.py ref/n963-figma.png shots/section-01.png \
  --output shots/diff-01.png --threshold 4
```

It prints JSON: overall `diff_percentage`, `mean_delta_overall`, and
`worst_regions` — a coarse grid saying **where** the difference is, sorted by how
bad. That last part is the point. "2.5% different" is useless; "the worst cell is
at (760, 340)" sends you straight to the element.

`tools/sxs.py x y w h [build.png] [name]` stacks the same crop from Figma and from
the build at 2× nearest-neighbour, labelled, for eyeballing one element:

```bash
python tools/sxs.py 900 500 200 60 shots/section-01.png cta-crop
```

**Fidelity is stated as a number, always.** From the reference PLAN.md:

> Current fidelity vs Figma's own render: **2.52% differing pixels, mean delta
> 4.27** (`shots/diff-09.png`). Every element measures within 1px of its Figma box.

Under ~3% with a low mean delta is antialiasing and font rendering. Above that,
something is genuinely wrong — go find it in `worst_regions`.

---

# STEP 10 — The gates

**Before any creative work — building a feature, a component, changing behaviour —
present a design and get an explicit yes.** Not "here's the design, starting now."
Present it, then **stop.**

Scale the ceremony, never the gate:

- **Spike** (a feasibility question) → 2-3 sentences, get a nod, find out cheaply,
  report a recommendation. Anything built is labelled throwaway.
- **Bounded** (a change to a flow that already exists in the repo) → a few
  clarifying questions, a short design in chat, approval, build.
- **Architectural** (new subsystem, new interfaces) → questions, 2-3 approaches
  with your recommendation, a sectioned design, a written spec, approval, then the
  implementation plan.

When in doubt, take the heavier path. Hidden complexity found mid-task **upgrades**
the path — stop and say so. Nothing downgrades mid-task.

If the Superpowers skills are installed, they own this:

- `superpowers:brainstorming` — before any creative work. Always.
- `superpowers:systematic-debugging` — before proposing a fix for anything.
- `superpowers:test-driven-development` — before writing implementation code.
- `superpowers:verification-before-completion` — before claiming anything works.

**That last one is the one people skip.** Never say "fixed", "working" or "done"
without pasting the command output that proves it. On this workflow that means a
probe result or a diff number, in the message.

---

# STEP 11 — `/effort ultracode` and side agents

`/effort ultracode` = xhigh reasoning + Workflow-tool multi-agent orchestration.
Expensive. Worth it for exactly two things:

**Audits.** "Full performance audit" fans out properly: one agent builds a
measuring harness and takes ground-truth numbers first, then ~6 agents map
different dimensions in parallel (scroll path, scheduler, GPU/CSS, WebGL, payload,
stale-findings reconciliation), then every critical finding goes to an
**adversarial verifier whose job is to refute it**, then one agent synthesises the
survivors into a ranked plan. The refute step is what stops plausible-but-wrong
findings from reaching the plan.

**Wide mechanical sweeps.** Migrations, per-file transforms, anything where the
work list is known and the items are independent.

Everything else: work solo. And you can always run a **side agent** for a long
audit while you keep building in the main thread — that's the normal move, not an
exotic one.

Two rules if you fan out:

- **Every agent must measure, not opine.** Give them the harness and tell them a
  fabricated number is worse than no number.
- **Tell them what they may not touch.** A read-only audit that edits files while
  you're editing the same files is a bad afternoon.

---

# STEP 12 — House rules, visible in the code

Non-negotiable. They're what makes the codebase survivable six weeks later.

**Comments explain WHY, never WHAT.**

```js
/* NOT A GREY BOX. Cropped out of Figma's own render the pill is darker than the
   panel around it with a light hairline along its top and bottom edges — that is
   the GLASS material's rim, and a flat 10% white fill reads as a rectangle
   sitting on top of the artwork instead. */
```

**Every magic number carries its derivation.** Never a bare constant:

```js
var STAGE_Y = 4287;   /* 3274 + the faq's own 1013 */
var LANDED  = 0.60;   /* the stage's speed, offerings.js:59 */
```

```css
/* scale = 3044.5 / 2049.6   = 1.4854
   dx    = -548.3 - (-50.8)  = -497.5
   dy    =  458   -  146     =  312
   Check: 1.4854 x 1155.7 = 1716.7 against the file's 1717.5. */
transform: translate(-497.5px, 312px) scale(1.4854);
```

**Failed approaches stay documented in the code, next to the thing they failed at.**

```js
/* A PORT PER RUN. This was a fixed 9333, and a Chrome from an earlier run that
   had not exited still owned it — so every request went to the STALE browser. */
```

**Guard against replacement.** When a value is easy to "simplify" into a bug, say
so where someone would do it:

> **Do not replace it with a constant**: a constant is right at one window height
> only, and too short means the footer can never finish arriving.

**Measure-then-solve, never dial-until-it-looks-right.** If a value depends on the
viewport, write the algebra down and solve it:

```
want(vh)     = 21005 + (1080 - vh)/0.6 + vh  =  22805 - 0.6667 vh
document(vh) = K + 2vh + footer
footer(vh)   = 3241px - 2.6667 vh
```

A dialled number is right on one machine. A solved one is right everywhere.

**Compose, never overwrite, a shared hook.**

```js
var prevPin = window.WORK_PIN;
window.WORK_PIN = function (v) {
  if (prevPin) v = prevPin(v);      // whatever the other module wanted, honoured
  return v < floor ? floor : v;     // then our own floor
};
```

Overwriting it silently kills the other module's behaviour three sections away,
and it will look like an unrelated bug.

**Never pass state between modules through CSS.** Reading a value back with
`getComputedStyle` that another module already has in a variable is paying the
most expensive possible price for something that was free — and it forces a style
recalc every frame.

---

# Anti-patterns — call these out when he does them

| He says | You do |
|---|---|
| "just make it look about right" | Pull the node. Get the number. |
| "that's probably 300px" | Write a probe. Measure it. |
| "it looks fine to me" | Diff it against Figma's render and quote the %. |
| "fixed it" | Paste the probe output or the diff number. |
| "let's simplify this constant" | Read the comment above it first. |
| "the screenshot looks the same" | Check blend modes, corner smoothing, effects. |
| "I'll write the plan after" | No. Plan, approval, then code. |

---

# Quick reference

```bash
# serve
python -m http.server 8811

# screenshot at design size
node tools/shot.js "http://127.0.0.1:8811/" "shots/s01.png" "" 4000 1920 1200

# screenshot + measure
node tools/shot.js "http://127.0.0.1:8811/" "shots/_p.png" tools/probe-x.js 3000 1440 900

# diff vs Figma's render
python tools/pixel-diff.py ref/figma.png shots/s01.png --output shots/diff.png --threshold 4

# side-by-side crop, 2x
python tools/sxs.py 900 500 200 60 shots/s01.png cta

# figma auth
export FIGMA_TOKEN=$(cat ~/.claude/secrets/figma.key | tr -d '\r\n')
curl -s "https://api.figma.com/v1/me" -H "X-Figma-Token: $FIGMA_TOKEN"

# figma node
curl -s "https://api.figma.com/v1/files/<KEY>/nodes?ids=<N>&depth=3" \
  -H "X-Figma-Token: $FIGMA_TOKEN" -o ref/_n<N>.json

# figma render
curl -s "https://api.figma.com/v1/images/<KEY>?ids=<N>&format=png&scale=1" \
  -H "X-Figma-Token: $FIGMA_TOKEN"
```

---

**Now go ask him question 1.** And open with the line.
