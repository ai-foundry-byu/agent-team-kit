# The collapsible sidebar, a build spec

A stack-agnostic specification for a **collapsible left navigation rail** in the Claude-web model: an expanded panel that collapses to an icon-only rail (and optionally a thin closed strip), where **every icon holds its exact vertical position across the collapse**. That pinning is the signature of the pattern and the thing most implementations get subtly wrong.

**Adding this to an existing app?** People have habits. Move things once, behind a flag, and keep old links working. See [`NEW-OR-EXISTING.md`](./NEW-OR-EXISTING.md).

The rail is for computers. [On a phone](#on-a-phone-the-rail-becomes-tabs) the same list becomes bottom tabs and a More sheet.

Like the [feedback-loop spec](./FEEDBACK-LOOP-SPEC.md), this is a spec, not code, so a coding agent can build it in any stack (SvelteKit, Next/React, Remix, anything). It is grounded in a real, shipped implementation. It also specifies the **version chip + release-notes** plumbing in the header, which couples directly to the bundled [`release`](../skills/release/SKILL.md) skill (covered in section 8).

---

## Why this pattern

A left rail is the spine of an app's navigation, and the collapse is what makes it respectful of screen space. Done well, collapsing feels like the panel simply *narrows*: the icons you navigate by stay exactly where your muscle memory expects them, and only the words fall away. Done badly, the icons jump, re-center, or reflow, and every collapse is a tiny re-orientation tax. The whole spec is organized around making the good version the easy version.

It also carries one piece of product surface that punches above its weight: a **version chip** next to the wordmark that opens release notes. It's a small thing that makes shipping visible to users and gives a natural home for the changelog your release process already produces.

---

## The model: width is the source of truth

The cleanest mental model is **not** a boolean "open/closed." It is a single **width** value that drives everything, with derived zones at breakpoints:

| Zone | Width | What shows |
|---|---|---|
| **Panel** (expanded) | ~240px (default), up to ~360px | wordmark + version chip, icons **and** labels, section headers, trailing affordances |
| **Rail** (collapsed) | ~40px | icons only, section headers become hairline dividers, footer avatar only |
| **Strip** (closed) | ~6px | just a draggable seam; everything hidden |

Reference breakpoints from the real implementation: show the wordmark at width ≥ 240; drop to the icon rail below ~132; snap to the closed strip below ~28. The **toggle** button flips between panel and rail; the edge is also **drag-resizable** to any width (optional polish, but it's where the "width is truth" model pays off).

You can ship a simpler **binary** version first (a boolean `collapsed`, panel vs rail) and add drag later. The layout rules below are identical either way; only the state source differs.

---

## The two states, drawn

**Expanded panel:**

```
+--------------------------------------+
|  Wordmark        v0.2.28        [▣]   |   header: wordmark + version pill + toggle
+--------------------------------------+
|  (◇) Home                            |   primary item (active = tinted bg)
|                                      |
|  CLASS                               |   section header (uppercase, muted)
|  (◇) LAW 550                  (⇅)    |   item + trailing switcher caret
|                                      |
|  ● ASSIGNMENT                        |   stepper: status node + header
|  │ (◇) Legal Memo             (⇅)    |
|  ● RUBRIC                            |
|  │ (◇) Open Memo Assignment   (⇅)    |
|  ● SUBMISSIONS                       |
|  │ (◇) 15 Law Clerk...  1 of 2 (⇅)   |   count badge + caret
|  ○ REPORT                            |
|    (◇) 15 Law Clerk Open Memo        |
|                                      |
|  TOOLS                         (⌄)   |   collapsible section
|  (◇) Admin                           |
|  (◇) Connect LMS                     |
+--------------------------------------+
|  (avatar) Scott Murff         (⇅)    |   footer: account popover
+--------------------------------------+
```

**Collapsed rail**, note every `(◇)` sits at the **same vertical position** as above:

```
+------+
| [▣]  |   toggle fills the header
+------+
| (◇)  |   Home   (active = tinted bg)
| ──── |   divider  (was "CLASS")
| (◇)  |   class
| ──── |   divider  (was "ASSIGNMENT")
| (◇)  |   assignment
| (◇)  |   rubric
| (◇)  |   submissions
| (◇)  |   report
| ──── |   divider  (was "TOOLS")
| (◇)  |   admin
| (◇)  |   connect lms
+------+
| (av) |   avatar only
+------+
```

---

## The pinning invariant (the crux)

Every nav row keeps its icon at the exact same vertical pixel position whether expanded, collapsed, or mid-drag. This is achieved with **plain layout, no absolute-positioning tricks**, via three rules:

1. **A frozen icon column.** Every row begins with a fixed-width, non-shrinking icon box at x=0:
   - width = the rail width (e.g. **40px**), `flex: none` (never grows or shrinks), icon centered both axes (e.g. a 16px glyph in the 40px box).
   - The nav body has **no left padding**, the icon column *is* the left edge. So when collapsed, that column fills the rail exactly; when expanded, it's the anchor and the label sits to its right.

2. **Fixed row heights.** Every row is a fixed height so nothing reflows when text disappears:
   - item rows: **32px**; section-header rows: **28px** (with a small top margin for grouping); footer row: **32px**.

3. **Collapse hides text, not structure.** On collapse, only the label and trailing affordances (caret, count, badge) are conditionally removed. The row, its height, and the icon box are untouched. Critically, **section headers collapse to a hairline divider that occupies the same 28px box**:

   ```
   Expanded:   [  CLASS                    ]   28px box, label at left padding
   Collapsed:  [  ────────────────────     ]   28px box, a 1px rule with side margins
   ```

   Because the header's box height is preserved, the icon row *below* it never shifts. This is the single most important detail: a header that would otherwise collapse to zero height is the classic cause of icons "jumping" on collapse.

**The mantra:** the sidebar shrinks *to the right*. The icon column never moves; labels and affordances simply stop rendering. If you ever reach for absolute positioning or per-state re-centering to make the icons line up, step back, the fixed-column + fixed-row-height approach makes it fall out for free.

---

## Anatomy

### Header

- **Wordmark** (full brand text) when the panel is wide enough (≥ ~240px); a compact **lettermark** when narrower; nothing in the rail except the toggle.
- **Version chip**, a small rounded pill immediately right of the wordmark showing `v{version}`, linking to the release-notes surface (section 8). Hidden when the wordmark is hidden.
- **What's-new dot**, on the chip when a release has notes this person has not opened. A first visit starts with nothing marked new, because everything is.
- **Collapse toggle**, a split-pane glyph. Right-aligned in the panel header; fills the header in the rail. Bound to a keyboard shortcut (e.g. `Cmd/Ctrl + \`).

**The "Viewing as" bar sits above the rail**, not in it. While an admin is viewing as someone, a bar spans the full width of the app ([`IMPERSONATION-SPEC.md`](./IMPERSONATION-SPEC.md), R34), and the rail starts below it: offset the fixed rail by the shell's `--impersonation-bar` height. The rail itself shows only what the impersonated person would see.

### Body (scrollable)

The body scrolls independently between the fixed header and footer (hide the scrollbar chrome for a clean look). It is a sequence of **sections**, each a header row plus item rows.

- **Item row:** icon (in the frozen column) + label + optional trailing affordance, with an active state (tinted background + medium-weight tinted text + `aria-current="page"`).
- **Trailing affordances:**
  - **Switcher caret** (an up/down chevron) on items that represent a *selection* (the active class, assignment, rubric). Clicking opens a popover to switch or create. Shown only when expanded.
  - **Count badge** (e.g. "1 of 2") on items with a position within a set. Shown only when expanded. When the count means work is waiting, leave a dot on the icon in the rail.
  - **Section collapse chevron** on optional groups (e.g. a "TOOLS" group that the user can fold).

### The optional stepper

One section can be a **progress stepper** (in the source app: Assignment → Rubric → Submissions → Report). Each step header carries a status node on a vertical spine:

- **Done**, filled accent circle with a white check.
- **Current**, filled accent circle with the step number, ringed.
- **To-do**, hollow circle with a muted number.
- **Connectors**, a short vertical hairline between consecutive nodes (not after the last).

The current step is computed from gates (e.g. `current = !defined ? 'assignment' : !rubricDecided ? 'rubric' : !allConfirmed ? 'submissions' : 'report'`), and each step's state is `done / current / todo` by comparing to the current step. When collapsed, the stepper drops its indent and spine so the icons return to the rail column, and the step headers collapse to the same hairline dividers as any other header.

### Footer

An account row pinned at the bottom (outside the scroll area): the avatar in the frozen icon column, then the user's name and a chevron when expanded. It's the trigger for an account popover (account, feedback, sign out, etc.). It is also the account switcher: the demo people are listed under the person's own account, and the row carries a **Demo** tag while one is active ([`DEMO-MODE-SPEC.md`](./DEMO-MODE-SPEC.md)); in the rail it is an icon with a tooltip. On collapse, only the avatar remains, same fixed 32px row, so it stays put.

---

## The data / section model

The source app hardcodes the section structure in markup and streams *data* (classes, assignments, submissions) in via props. For a clean rebuild, model it as data:

```ts
type NavItem = {
  icon: IconRef;              // an icon component / name
  label: string;
  href: string;
  active?: boolean;           // usually derived from the current route
  trailing?:                  // optional right-edge affordance
    | { kind: 'switcher'; onOpen: () => void }
    | { kind: 'count'; text: string }       // e.g. "1 of 2"
    | { kind: 'badge'; text: string };
};

type NavSection = {
  header?: string;            // uppercase label; becomes a hairline divider when collapsed
  collapsible?: boolean;      // a foldable group (e.g. "TOOLS")
  items: NavItem[];
  stepper?: boolean;          // render items as a progress stepper with status nodes
};

type SidebarModel = {                 // sections[] in order of use: the first four items are the phone's tabs
  brand: { wordmark: IconRef; lettermark: IconRef; homeHref: string };
  sections: NavSection[];
  footer: { avatar: string | null; name: string; menu: NavItem[] };
};
```

Active state is best **derived from the current route** rather than stored, so navigation keeps it correct automatically.

---

## Behaviors

- **Persistence.** Persist the width (or the boolean) in `localStorage`. For SSR frameworks, also mirror it into a **cookie** so the server renders the correct width on first paint and avoids a flash. Hydrate from storage on mount.
- **Transition.** Animate `width` / `transform` at ~150ms ease-out. **Suppress** the transition during drag and during route-driven snaps (so a forced collapse is instant, not a laggy slide), then re-enable it for manual toggles.
- **Drag-to-resize** (optional). A thin `role="separator"` handle on the right edge: pointer-down starts a drag, pointer-move updates a transient width (no persist), pointer-up commits and persists. Snap to the closed strip below the strip breakpoint.
- **Route-scoped auto-collapse.** Focus surfaces (a full-screen editor, a grading view) can collapse the sidebar **transiently, never persisted**, and restore the user's saved width on exit. This keeps the nav from getting "stuck" closed after an unexpected navigation.
- **Collapsed tooltips.** In the rail, hovering a row shows its label as a tooltip. **Render the tooltip outside the sidebar** (a fixed-position node) so it escapes the sidebar's stacking context, positioned just right of the rail and vertically centered on the hovered row.
- **Keyboard + a11y.** Toggle shortcut (`Cmd/Ctrl + \`); `aria-current="page"` on the active item; `aria-label`s on icon-only controls; the resize handle is a labelled separator; focus-visible rings on rows.

---

## On a phone: the rail becomes tabs

The rail is a computer pattern. A phone gets the same places in the same order, in a form a thumb can reach: **the first four places become a tab bar along the bottom, and everything else goes behind a fifth tab named More.**

There is no hamburger and no slide-in drawer in the usual case. More is the hamburger, moved to the bottom, given a name, and left with only the places people open less often.

```
Computer                             Phone
+----------------------+             +----------------------+
| Wordmark  v0.5.0 [▣] |             | Activities     Maren |   page name, who you are
+----------------------+             +----------------------+
| (◇) Activities       |  tab 1      |                      |
| (◇) Age groups     3 |  tab 2      |   the page           |
| (◇) Requests      12 |  tab 3      |                      |
| (◇) Alerts           |  tab 4      |                      |
|                      |             +----------------------+
| Camp life            |  heading    | (◇) (◇) (◇) (◇)  ☰•  |
| (◇) Find a guest     |  in More    | Act Age Req Alrt More|
| (◇) Tournaments      |  in More    +----------------------+
| Office               |  heading
| (◇) Report           |  in More    More opens a sheet with the same
+----------------------+             headings, then This app: Improve this
| (◇) Improve this app |  in More    app, What's new. Then the account.
| (av) Maren           |  in More
+----------------------+
```

### Where each part goes

| On the rail | On a phone |
|---|---|
| First four places a person can open | Tabs 1 to 4, icon with its name under it |
| Every other place, with its section heading | Rows in More, under the same heading |
| Wordmark | Nothing on an inner page. The header shows the page name |
| Version chip | A "What's new" row in More, with the version |
| Improve this app (the [feedback loop](./FEEDBACK-LOOP-SPEC.md)) | A row in More |
| Account row in the footer | The end of More, or an avatar at the top right that opens the same sheet |
| Count on a row | The same count on the tab. If the row is inside More, a dot on More and the count on the row |
| Unread dot on the version chip | A dot on More and on the row |
| Fold button, drag edge, tooltips, `Cmd/Ctrl + \` | Nothing |
| Switcher caret on a row | A select or a sheet at the top of that page |

### The rules

1. **One list.** The rail, the tabs and More read the same `NavSection[]`. The tabs are the first four items; More is the rest. Nobody keeps a second list, so a new page cannot be missing from one of them.
2. **Order the list by use.** Put what people open every day first, because that order decides the tabs. A page someone needs in an emergency earns a tab or a button on the first screen.
3. **Filter by role first, then count to four.** Someone who can open eleven pages gets four tabs and More. Someone who can open two gets both, and More. A tab never appears disabled.
4. **With one place, drop the bar.** A person who has a single screen gets a menu button at the top right that opens the same More sheet.
5. **Tabs are places.** An action (new, scan, improve this app) is a button on a page or a row in More, never a tab.
6. **Names stay visible under the icons**, one or two short words. If a name does not fit at 320px, shorten it in the list so both forms change.
7. **One breakpoint, in one place.** The rail and the tabs switch at the same width, from the same constant, and only one of them is mounted. A shipped app hid its tabs at 640px and showed its sidebar at 768px, so in between there was no menu at all.
8. **Publish the sizes.** Set `--rail-w` and `--tabs-h` on the root (0 when that form is absent). Page padding, toasts, docked panels and sticky footers read them instead of guessing.
9. **Respect the phone's edges.** The bar adds `env(safe-area-inset-bottom)` under its row and the header adds `env(safe-area-inset-top)`. Targets are at least 44px. The bar stays put while the page scrolls, and a sheet covers it.

### Between a phone and a computer

- **900px and up gets the rail**, folded or open. Lower the number only if the page still works beside a 240px panel.
- **Under about 1180px** the panel can crowd a page with a table and a details column. Start folded there, and remember that width separately, so a menu dragged wide on a big screen does not squeeze a small window.
- **A touch screen wide enough for the rail** (a tablet on its side) keeps the rail with 44px rows: `@media (pointer: coarse)`. There is no hover, so there are no tooltips. If the people using it are new to the app, start with the panel open.
- **A tablet held upright** gets the phone form.

### When a drawer is right

Use the off-canvas drawer (a 240px panel over a backdrop, opened from the top left) only when the menu is a long list of **equal** things that change, such as conversations, projects or documents, and no four of them stand out. A chat app is the usual case. Then the drawer holds the list, and closing it returns to the item on screen. If four places do stand out, use tabs, even with a drawer for the list.

### Why

- **Nielsen Norman Group** tested 179 people on six live sites. On phones, hidden menus were used in 57% of cases and a visible bar with the rest behind a menu in 86%. On desktop, hidden menus were used in 27% of cases and visible ones in 48%. Their advice for phones: show four or fewer top links; with more, hiding some is reasonable. ([Hamburger Menus and Hidden Navigation Hurt UX Metrics](https://www.nngroup.com/articles/hamburger-menus/))
- **Apple** says to use a tab bar for navigation and not for actions, to keep tabs visible and never disable them, and warns that a More tab makes what is behind it harder to reach and notice. That is the reason for rule 2. On iPad the same tabs can turn into a sidebar, which is this pattern from the other direction. ([Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars))
- **Android** gives a bottom bar three to five places and switches to a rail in larger windows. ([Layout and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns))

### Check it is done

Automate these; they are quick and they catch the usual breaks.

- At 390px and at 1366px, read every name in the rail and confirm each one is a tab or a row in More, once per role.
- At 320, 390, 768, 1024 and 1366px, and one pixel either side of the breakpoint: exactly one menu, and nothing runs off the side.
- Fold the rail and compare every icon's position before and after. They are equal.
- Open a page from More: the page name changes and More is the marked tab.
- Put a count on a page inside More: More shows a dot.

---

## The version chip + release notes (and the `release` skill)

This is the header's product surface, and it's the consumer side of your release process. Three small pieces of plumbing make it work, and the bundled `release` skill is what keeps them current.

### 1. A single version source

Keep one canonical version. In the source app it's derived from the release data and mirrored into `package.json`:

```ts
export const CURRENT_VERSION = releases[0]?.version ?? '0.0.0';
```

The chip reads it; the release process bumps it (and `package.json`) together so they never drift.

### 2. The release-notes data model

Release notes are typed data, not prose buried in commits:

```ts
type ReleaseSection = {
  heading: string;            // e.g. "Grading with AI", "Fixes and polish"
  items: string[];            // plain, customer-facing bullet strings
};

type Release = {
  version: string;            // semver, e.g. "0.2.28"
  date: string;               // "YYYY-MM-DD"
  summary: string;            // one or two customer-facing sentences
  sections: ReleaseSection[]; // ordered top to bottom
};

export const releases: Release[] = [ /* newest first */ ];
```

### 3. The release-notes surface

A `/releases` page (or a "What's new" modal) that renders `releases` newest-first: each entry shows its version, formatted date, summary, and sections. The version chip links to it with a `return` param so the user can get back:

```
href = "/releases?return=" + encodeURIComponent(currentPath)
```

### 4. The Tours tab (admins only)

A [tour](../skills/tour/SKILL.md) is a short list made for one person after shipping: what's new, try it, see it. The file goes out by email, and the app keeps a permanent copy here, so "what did we show them, and when" has an answer.

**The page.** For an admin, `/releases` has a two-way toggle at the top: **Release notes** (the default) and **Tours**. Everyone else sees the page exactly as before, with no toggle and no hint that tours exist. The Tours tab has its own address, `/releases?tab=tours`, and keeps the `return` param.

- **The video leads.** The newest release's video plays at the top, when there is one, with its version and date. The index of tours is under it.
- **The list:** newest first, one row per tour: its title, who it was for, the date, the versions it covers, and the number of stops. Search by title and reader once there are more than about twenty.
- **One tour**, at `/releases/tours/<id>`: the same page as the file: its video, then the three columns, with thumbnails that open in place and "Watch at 0:12" on each stop, and links to download the HTML and PDF that were sent. Show "Made for v1.4.2 on December 29" at the top, because its links open the app as it is **today**, and a screen may have moved since.
- **Release notes link across:** an admin sees "Toured for Dana" on a release that a tour covers.

**Who counts as an admin.** The people who run the product. In an app that customers use, a customer's own administrator is **not** one: tours name stakeholders and can mention unfinished work. Use the existing capability for your own staff, or add one (`can.seeTours`).

**The data.** Release notes are bundled into the app because everyone may read them. **Tours must not be bundled**: anything in the client code can be read by any user, whether or not the page shows it. Keep them in the database, with files in private storage. This also means saving a tour needs no deploy.

```ts
type Tour = {
  id: string;
  title: string;
  reader: string;             // "Dana", or "sprint demo"
  line: string;               // the line under the title
  from_commit: string;        // the period it covers
  to_commit: string;
  versions: string[];         // releases in that period, oldest first
  stops: { new: string; do: string; url: string; who?: string; at?: number; shots: { path: string; alt: string }[] }[];
  extra: { also?: string[]; goal?: string; missed?: string[]; decide?: string[] };
  video?: { path?: string; poster: string; url?: string };  // at on a stop is its second in this video
  html_path: string;          // the file as sent
  pdf_path: string | null;
  created_by: string;
  created_at: string;
  sent_at: string | null;     // null until someone marks it sent
};
```

**Rules.**

- **Check access on the server, twice.** The page's loader returns no tours to anyone else, and the database and the storage bucket each refuse them on their own (row-level security, a private bucket). `/releases/tours/<id>` returns 404 to everyone else. Hiding the toggle is not protection.
- **Pictures load through signed links** that expire, made after the access check.
- **The toggle follows the person being viewed.** When an admin is impersonating a customer, it disappears ([`IMPERSONATION-SPEC.md`](./IMPERSONATION-SPEC.md)).
- **A sent tour does not change.** Before it is sent it can be saved again under the same id. Afterward a correction is a new tour, so the record matches what the person received.
- **Keep them.** No expiry and no automatic cleanup. An admin can delete one made by mistake, after confirming.
- **Pictures show synthetic data only**, as in the file.

**The save command.** One script, `tour:save <folder>`, reads `tour.json`, uploads the video, pictures, HTML and PDF, and writes the row with the service key. It prints the tour's address. `tour:save --sent <id>` stamps `sent_at`, and `tour:last <reader>` prints that reader's last sent tour, which is where the next one starts. The page itself never writes tours, except for an admin's **Mark as sent** and **Delete**.

**Check it is done.** Signed in as an ordinary user, as a customer's administrator, and signed out: `/releases` shows no toggle, `/releases?tab=tours` shows the release notes, a tour's address gives 404, a direct database read returns nothing, and a picture's storage path is refused. The page source holds no tour text in any of the three.

### How `release` drives it

The bundled [`release`](../skills/release/SKILL.md) skill is the producer for this consumer. On a release it:

1. reads the commits since the last release,
2. writes a new `Release` (version, today's date, a customer-facing summary, themed sections) and **prepends** it to the `releases` array,
3. bumps the version in `releases.ts` and `package.json` together,
4. commits as a release and pushes.

So the sidebar spec and the skill interlock: **build the three pieces above** (version source, `releases` data, `/releases` surface), and `release` keeps them current every time you ship. The Tours tab is filled by [`tour`](../skills/tour/SKILL.md), which you run after a release when someone in particular should see it. The skill as bundled references these by the source app's names (`src/lib/content/releases.ts`, `CURRENT_VERSION`, `/releases`), adapt those paths to where you put them. (See `docs/SKILLS.md` for why `release` is shaped the way it is.)

---

## Building it in your stack

### Framework-specific vs generic

| Piece | Source-app form | Generic equivalent |
|---|---|---|
| Reactivity | Svelte 5 runes + a class store | Any state container (React context/store, signals) |
| Styling | Tailwind utility classes | Any CSS; the *values* (40px column, 32/28px rows) are the spec |
| Active route | SvelteKit `page` route id | Your router's current-path |
| SSR no-flash | cookie read in the layout load | Any SSR cookie/Server Component read |
| Icons | Lucide components | Any icon set |
| Persistence | `localStorage` + cookie mirror | Same |

The behavior and the **measurements** (frozen 40px icon column at x=0, fixed 32px/28px rows, headers-become-dividers, 150ms ease-out, the width breakpoints) are the spec; the framework is pluggable.

### Build checklist

1. **State**, a `width` (or boolean `collapsed`) as the source of truth; derive panel/rail/strip; persist to `localStorage` + a cookie for SSR.
2. **Shell**, fixed-position `aside` with a fixed header, a scrollable body (scrollbar hidden), and a fixed footer.
3. **The frozen column**, a 40px, `flex:none`, centered icon box starting every row at x=0; nav body with no left padding.
4. **Fixed rows**, 32px items, 28px headers; on collapse hide labels + trailing affordances; render section headers as a hairline divider that keeps the 28px box.
5. **Items + affordances**, active state from the route; switcher carets, count badges, and (optionally) the progress stepper with done/current/todo nodes and connectors.
6. **Toggle + drag**, the split-pane toggle (with a keyboard shortcut) flipping panel↔rail; optionally a draggable edge handle writing the transient width.
7. **Transitions**, ~150ms ease-out on width/transform, suppressed during drag and route-snaps.
8. **Collapsed tooltips**, rendered outside the sidebar, fixed, centered on the hovered row.
9. **Footer**, the account row collapsing to just the avatar (same fixed row height).
10. **Phone**, the first four places as bottom tabs and the rest under More, from the same list and one breakpoint; publish `--rail-w` and `--tabs-h`; run the checks in "On a phone".
11. **Version chip + release notes**, the three pieces above, wired to the bundled `release` skill.
12. **Tours tab**, admins only: the toggle on `/releases`, the `tours` table and private bucket, the `tour:save` command, and the access checks in section 4, wired to the bundled `tour` skill.
