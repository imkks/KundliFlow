# Astoraya SEO & AEO Launch, Submission & Rollout Guide

Complete checklist to push **Astoraya** (`https://astoraya.com`) live, get all pages indexed cleanly across **Google Search**, **Bing / ChatGPT / Copilot**, **Perplexity**, **Claude**, **Gemini AI Overviews**, and **Apple Intelligence**, and manage an organic publishing schedule without triggering Search Console bloat.

---

## 1. Deploy Live First (`build-andrioid` → `main`)

Nothing crawls until your latest changes are deployed via [`.github/workflows/build-and-deploy.yml`](../.github/workflows/build-and-deploy.yml). That workflow builds and deploys GitHub Pages **only on pushes to `main`** (or manual `workflow_dispatch`).

1. Merge/push your changes onto `main`:
   ```bash
   git checkout main
   git merge build-andrioid
   git push origin main
   ```
2. Wait for both **Build SEO Site (`@astro/site`)** and **Deploy to GitHub Pages** actions to turn green.
3. Confirm these core endpoints return **HTTP 200** in your browser or terminal:
   - `https://astoraya.com/` (`title`: `Astoraya – Free Kundli, AI Astrology & Horoscope`)
   - `https://astoraya.com/sitemap.xml` (lists 8 modular XML cluster sitemaps)
   - `https://astoraya.com/sitemap.xsl` (human-readable XML sitemap stylesheet)
   - `https://astoraya.com/robots.txt` (allows Google, Bing, OAI-SearchBot, PerplexityBot, ClaudeBot, Applebot, DuckAssistBot)
   - `https://astoraya.com/llms.txt` & `https://astoraya.com/llms-full.txt`
   - `https://astoraya.com/.well-known/ai-facts.json`
   - `https://astoraya.com/index.md` & `https://astoraya.com/blog/index.md`

> **Daily Auto-Refresh Tip:** Because `/horoscope/` and `/panchang/` calculate live sidereal transits at build time, adding a daily GitHub Actions `schedule` cron (`cron: '30 0 * * *'` = 06:00 AM IST) keeps your Daily Horoscope and City Panchang snapshots fresh automatically every morning without manual commits.

---

## 2. Search Engines (Submit Sitemaps & Request Indexing)

### A. Google Search Console *(Google Search + Gemini + AI Overviews)*
1. Open [Google Search Console](https://search.google.com/search-console) for your verified `astoraya.com` property.
2. Go to **Indexing → Sitemaps**, remove any old redundant entries, and submit **only the root index**:
   ```text
   https://astoraya.com/sitemap.xml
   ```
   Googlebot automatically discovers all 8 cluster XMLs inside it (`sitemap-tools.xml`, `sitemap-editorial.xml`, `sitemap-panchang.xml`, `sitemap-jyotish.xml`, `sitemap-planets.xml`, `sitemap-lords.xml`, `sitemap-dasha.xml`, `sitemap-compatibility.xml`).
3. Use **URL Inspection → Request Indexing** on your primary money & hub pages:
   - `https://astoraya.com/`
   - `https://astoraya.com/tools/free-kundli/`
   - `https://astoraya.com/tools/kundli-milan/`
   - `https://astoraya.com/tools/sade-sati/`
   - `https://astoraya.com/tools/numerology-calculator/`
   - `https://astoraya.com/ai-astrology/`
   - `https://astoraya.com/horoscope/`
   - `https://astoraya.com/zodiac-signs/`
   - `https://astoraya.com/zodiac-compatibility/`
   - `https://astoraya.com/compare/`
4. **Re-inspect Old Search Console Notices:**
   - Re-inspect `/dasha/ketu-mahadasha-venus-antardasha/` and `/kundli-matching/purva-bhadrapada-and-bharani/` and click **Request Indexing** so Google recrawls the consolidated canonical versions.
   - Ignore **“Page with redirect”** notices on `http://astoraya.com/`, `http://www.astoraya.com/`, and `https://www.astoraya.com/`—that is healthy HTTPS canonical consolidation.

### B. Bing Webmaster Tools *(Powers ChatGPT Search, Copilot, DuckDuckGo & Yahoo)*
This is **one of the highest-leverage AEO steps**: OpenAI’s search grounding and Microsoft Copilot lean heavily on the Bing index.
1. Open [Bing Webmaster Tools](https://www.bing.com/webmasters) → click **Import from Google Search Console** (verifies automatically in ~30 seconds).
2. Under **Sitemaps**, submit:
   ```text
   https://astoraya.com/sitemap.xml
   ```
3. Under **URL Submission / IndexNow**, generate an IndexNow key when you want instant notifications on future blog/tool launches.

### C. Yandex Webmaster *(Optional secondary IndexNow engine)*
- Add `https://astoraya.com` in [Yandex Webmaster](https://webmaster.yandex.com/) and submit `https://astoraya.com/sitemap.xml`.

---

## 3. AI Answer Engines (ChatGPT, Perplexity, Claude, Siri/Apple)

AI assistants do not offer single upload portals like Google; they pull from **Web Search Indexes + `robots.txt` Crawlers + `llms.txt` / Clean Markdown + External Citations**:

| AI Engine | Primary Signal Sources | Concrete Action Checklist |
| :--- | :--- | :--- |
| **ChatGPT Search** (`OAI-SearchBot`) | **Bing Index** + direct `robots.txt` + `llms.txt` | Submit `sitemap.xml` in **Bing Webmaster Tools**. Confirm Cloudflare/CDN WAF rules never block `OAI-SearchBot` or `ChatGPT-User`. |
| **Perplexity** (`PerplexityBot`) | Web index + clean HTML/`quickAnswer` + `.md` mirrors | Ensure Search Console & Bing index `/compare/`, `/ai-astrology/`, and `/blog/*/index.md`. Apply to **Perplexity Publishers** (`perplexity.ai/hub`) once organic volume grows. |
| **Claude** (`ClaudeBot` / `Claude-SearchBot`) | Web search + `robots.txt` + **`llms.txt`** ecosystem | Submit `https://astoraya.com/llms.txt` to open `llmstxt` directories (`directory.llmstxt.cloud`, `llmstxt.site`). Ensure `/.well-known/ai-facts.json` is live. |
| **Gemini / Google AI Overviews** | **Google Search Console** + `FAQPage` & `SpeakableSpecification` | Validate JSON-LD on `/`, `/ai-astrology/`, `/horoscope/`, and `/compare/` in Google Rich Results Test. |
| **Apple Intelligence / Siri** (`Applebot`) | `Applebot` / `Applebot-Extended` + `apple-touch-icon.png` + Schema | Automatically enabled via `robots.txt` and `apps/site/public/apple-touch-icon.png`. |

---

## 4. Schema Validators, Social Cache Warmup & Backlinks

Run these immediately after `main` deploys to pre-warm rich previews (`og-cover.png`) and structured data:

1. **Google Rich Results Test:** `https://search.google.com/test/rich-results` (check `/`, `/tools/free-kundli/`, `/horoscope/`, `/compare/`)
2. **Meta Sharing Debugger:** `https://developers.facebook.com/tools/debug/` (scrapes fresh `1200×630` `og-cover.png`)
3. **LinkedIn Post Inspector:** `https://www.linkedin.com/post-inspector/`
4. **External Authority / Backlink Seeds:**
   - Update your GitHub repo (`github.com/imkks/KundliFlow`) description & README with clickable links to `https://astoraya.com/`, `/ai-astrology/`, `/llms.txt`, and `/.well-known/ai-facts.json`.
   - Submit Astoraya to **Product Hunt**, **There’s An AI For That**, **AlternativeTo** (Vedic Astrology software), and **`llmstxt.site`**.
   - Publish helpful, non-spammy breakdowns on **Reddit** (`r/vedicastrology`, `r/astrology`), **X/Twitter**, and **Quora** linking cleanly to tools (`/tools/sade-sati/`, `/tools/kundli-milan/`, `/tools/numerology-calculator/`).
   - Share `/embed/` with wedding bloggers and Indian community newsletters so partner embeds link back cleanly.

---

## 5. Should You Start With Fewer Blogs & Gradually Enable More?

### The Honest Search Console Answer
1. **Will Google penalize you just for having "AI-style" or multiple articles at launch?**
   - Google does **not** ban sites simply because content was assisted in drafting or because many pages exist. Google’s spam policies target **Scaled Content Abuse** (near-identical shallow pages created purely to manipulate search without genuine utility).
   - However, **launching hundreds of new pages all at once on a low-authority domain DOES hurt discovery** in practice: it causes Google Search Console to put deep URLs into **`Crawled - currently not indexed`** (which already happened on Dec 16 with `/kundli-matching/*` and `/dasha/*`) because Googlebot allocates limited initial crawl budget to a newer domain.

2. **Two Crucial Rules for Staged ("Drip") Rollouts:**
   - **Rule A — NEVER disable URLs Google has ALREADY crawled!**
     Google already crawled `/`, `/tools/*`, `/kundli-matching/*`, `/dasha/*`, and early cornerstone guides (`01`–`11`) on Dec 4–16. Turning those off now returns `404` errors in Search Console and hurts trust. Keep all `18` tools, `/horoscope/`, `/zodiac-signs/`, `/kundli-matching/`, `/dasha/`, `/panchang/`, and early guides (`01`–`11`) permanently live.
   - **Rule B — Safe Organic Drip Works Best on NEW / Un-Crawled Blogs (`12`–`19` and future `20+`):**
     Dripping **1 new blog post every 1–2 days** avoids sudden date clustering, sends Google & Bing steady **daily/weekly freshness pings**, and lets each post earn internal clicks cleanly.

### How Built-In Blog Drip / Draft Mode Works (`apps/site`)

[`apps/site/src/lib/markdown.ts`](../apps/site/src/lib/markdown.ts) now supports **both**:
1. **`draft: true`** in any blog post’s YAML frontmatter — hides that post cleanly from `/blog/`, `sitemap.xml`, `llms.txt`, and `ai-facts.json`.
2. **Future `publishedAt: "YYYY-MM-DD"` dates** — during build ([`build.ts`](../apps/site/src/ssg/build.ts)), `loadBlogPosts` checks `asOfDate: todayIst` (IST calendar date) and automatically holds back any article whose `publishedAt` is still in the future!

#### Safe Example Drip Schedule (If You Prefer Gradual Blog Rollout)
Before changing a post to `draft: true` or future-dating it, check whether any permanent tool widget links to that blog slug:
- **Keep ALWAYS enabled (linked directly from live tools/pages):**
  - Blogs `01` through `12`, plus `13-sade-sati-2026-2027-dates-aquarius-pisces-aries-dhaiya.md` *(linked inside `SadeSatiTool.tsx` and Blog `04`!)* and `17-hanuman-chalisa...md` *(linked inside Blog `13`)*.
- **Completely safe to drip 1 every 2 days (zero inbound dependencies if held back cleanly, while remembering to only link them in Homepage/social shares once live):**
  - `14-moolank-bhagyank-numerology-2027-personal-year-guide.md` → e.g. Day +1 (`2026-12-19`)
  - `15-vedic-big-3-vs-western-sun-moon-rising-signs.md` → e.g. Day +3 (`2026-12-21`)
  - `16-7th-house-spouse-prediction-harsh-truths-vs-navamsha-d9.md` → e.g. Day +5 (`2026-12-23`)
  - `18-aaj-ka-rashifal-daily-horoscope-2026-moon-transit-guide.md` → e.g. Day +7 (`2026-12-25`)
  - `19-best-free-kundli-and-ai-astrology-app-comparison-2026.md` → e.g. Day +9 (`2026-12-27`)

*(Note: Currently all 19 posts have `publishedAt <= 2026-12-18` and `draft: false` so every route is live. Whenever you want to stage posts out gradually before merging to `main`, change those `publishedAt` dates to future dates or add `draft: true`, run `vite build`, and redeploy—and after each post unlocks, request indexing in Search Console once every 2–3 days!)*
