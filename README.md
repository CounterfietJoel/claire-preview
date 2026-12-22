# KPRIET AI Integrated Campus site

A static site (HTML, CSS and plain JavaScript; no build step and no dependencies). The header, menus and footer mirror kpriet.ac.in so the page reads as part of the main site; `assets/ui.js` handles the menus, animations and hero canvas, and `assets/app.js` renders the data sections. Images are in `assets/img/` (campus and lab photos from the department page). that shows CLAIRE's Policy → Practice → Proof evidence. The content comes from a Google Sheet, so the AI Integration Council can update numbers, sessions, case studies and survey results without editing code.

## How the data works

- `data/*.csv` holds one file per section. These double as the **Sheet template** and as the **offline fallback**.
- If `SHEET_ID` is set in `config.js`, the page reads each tab of the Google Sheet live on every visit. If the Sheet can't be reached, it falls back to the CSV files in `data/`.
- Rows with `sample = yes` show a yellow **Sample** badge. Replace them with real entries and set `sample` to `no`, or delete the rows.

| Tab | What it drives |
|---|---|
| `meta` | Last-updated date, policy name/version/status, internal-access note (`policy_access`), contact email |
| `stats` | Headline counters |
| `events` | Capacity-building timeline (`status` = completed / planned) |
| `practice` | "AI in action" cards: one card per `area` (with `icon` and `group`), one bar per `item` and `pct` |
| `research` | Publications, patents, products, funded projects |
| `survey` | Survey charts. Each block groups rows by survey, group, n and date (`coverage` is shown beside N). Use `pct` for a single bar, or `agree_pct`/`neutral_pct`/`disagree_pct` for a split bar |
| `resources` | Resource cards |
| `roadmap` | Milestones (`status` = done / in progress / planned) |
| `highlights` | The "Why KPRIET is an AI Integrated Campus" evidence cards (`icon`, `stat`, `title`, `text`) |
| `team` | Our Team / AI Integration Council cards (`order`, `name`, `designation`, `department`, `role`, `photo`, `profile_url`, `email`). Leave `photo` empty to show initials; otherwise put a square photo in `assets/img/team/` and enter e.g. `assets/img/team/joel.webp`, or use the official staff photo `https://kpriet.ac.in/staff_photos/<staff ID>.jpg` (the ID is in the faculty-details link, e.g. AD014). Cards follow the style of the Core Members cards on kpriet.ac.in/coe, and fall back to initials if a photo cannot load. A role containing "Convener" gets the maroon badge. |
| `blog` | Blog posts: latest 3 on the home page, all on `blog.html` (`status` = published / draft). `author` can be one or more names from the `team` tab, separated by `;` (for example `Mr. E. Joel; Ms. N. Menaka`), or a group: "Institute AI Champions" (everyone whose role contains "Champion") or "AI Integration Council" (the whole team). Each post shows linked author names and "About the author" name cards, and `blog.html` lists everyone who has written a post. |

## Writing a blog post

Add a row to the `blog` tab (or `data/blog.csv`):

| Column | What to enter |
|---|---|
| `slug` | Short web name, lowercase with hyphens, e.g. `prompting-for-teaching`. The post's address becomes `blog.html?post=<slug>` |
| `date` | `YYYY-MM-DD`. Posts sort newest first |
| `title`, `author`, `category` | `category` also drives the filter buttons on the blog page |
| `image` | Optional: `assets/img/<file>` or an https link. Leave blank for a gradient tile |
| `summary` | One or two sentences for the card |
| `body` | The post in simple Markdown: `## Heading`, `- bullet`, `1. step`, `> quote`, `**bold**`, `*italic*`, `[text](https://link)`. Leave a blank line between paragraphs |
| `status` | `published` to show it, `draft` to hide it |
| `sample` | `yes` shows the Sample badge until the post is approved |

The content calendar lists one post a month.

## Connect the Google Sheet (one-time, about 10 minutes)

1. Create a new Google Sheet, for example "AI Integrated Campus Tracker".
2. For each CSV in `data/`, add a tab with **exactly the same name** (`meta`, `stats`, ...), then use **File → Import → Upload → Replace current sheet** to load it.
3. Select all cells in every tab and set **Format → Number → Plain text**. Google's CSV export guesses column types, and plain text stops it from blanking mixed values.
4. Click **Share → General access → Anyone with the link → Viewer**. Keep editing rights limited to the council.
5. Copy the Sheet ID from the URL (`https://docs.google.com/spreadsheets/d/<THIS PART>/edit`) into `SHEET_ID` in `config.js`, then commit.

Only aggregate, publishable data belongs in this Sheet, because anyone with the link can read it. Never put raw survey responses, names of students without consent, or marks in it.

## Preview offline

Double-click `index.html`. It opens from disk with the bundled data (`data/data.js`). After editing any CSV in `data/`, run `python tools/build-data.py` to refresh the bundle.

## Hosting options

Any static host works: copy the whole folder as-is. No server-side code, database or build step is needed.

- **College server:** IT copies the folder to a web root and points `ai.kpriet.ac.in` (or a path) at it.
- **Cloudflare Pages (free, private repo OK):** connect the private repo, set the build command to none and the output directory to `/`, and add the custom domain. Cloudflare Access can restrict the preview URL to approved emails.
- **GitHub Pages:** needs a public repo on a free account. Steps below.

### GitHub Pages

1. Push this folder to a public GitHub repository.
2. Go to **Settings → Pages → Build and deployment → Deploy from a branch**, and choose `main` and `/ (root)`.
3. The site goes live at `https://<user>.github.io/<repo>/`.

### Custom domain: ai.kpriet.ac.in

1. Ask KPRIET IT to add a DNS record: `CNAME  ai  →  <user>.github.io`.
2. In **Settings → Pages → Custom domain**, enter `ai.kpriet.ac.in` and tick **Enforce HTTPS** once it is offered.
3. Optionally, ask the web team to redirect `kpriet.ac.in/ai-campus` to it and link it from the homepage.

For a long-term institutional site, consider moving the repository to a KPRIET GitHub organization so it doesn't depend on one person's account.

## Brand (KPRIET Brand Guidelines v1.0, November 2026)

Colours and type follow https://kpriet.ac.in/brand-guidelines: Navy #1E2843 (primary), Deep Teal #07697F (accent), Mint #89BB93, Sage Teal #75A8A6, KPR Maroon #7B2D3C, Mist grey #F2F4F4, Slate #5A6275, Cream Sand #F6E6CC. Web type is Barlow (DIN substitute), with Barlow Semi Condensed for headings. All tokens sit at the top of `assets/style.css`.
The header and footer logos load from kpriet.ac.in itself, so they change when the main site changes; the files in `assets/img/` are only a fallback. The header menu and footer links mirror kpriet.ac.in as of 9 Dec 2026.

## Before launch

- [x] CLAIRE v2.0 approved (Dec 2026) and `policy_status` in `meta` updated
- [ ] Effective date notified: update `policy_status` again (policy files stay internal on CAP; do not add public PDF links)
- [ ] All `sample = yes` rows replaced, then `SHOW_SAMPLE_BADGES` set to false in `config.js`
- [ ] Survey rows include real N and dates
- [ ] Consent on file for any names, photos or quotes
- [ ] Approval from the Principal / IQAC to publish
