# Marain — The Language of AI

**Marain** is a mastery-first, offline-first AI learning suite inspired by **Zerodha Varsity** (calm, editorial, jargon-free chapters) and **Duolingo** (practice drills, daily XP goals, and streaks) — built for complete beginners with **zero coding background**.

Go from *"What even is an LLM?"* to understanding tokens, context windows, AI credits, API keys, harnesses, MCP, terminal AI, and **building and shipping your first real Website and App with AI** (CEFR A0 → C2).

- [**Start learning in your browser**](https://marain.fun) · Free, no account or download required
- **Privacy Policy:** [https://marain.fun/privacy](https://marain.fun/privacy)
- **Repository:** [https://github.com/piyushbodaa/marain](https://github.com/piyushbodaa/marain) (MIT License)

Every lesson and each of the 50 shared terms includes a screenshot. Enlarge it to inspect the details or select **Play demo** to watch a silent screen recording where available. Flashcards show examples on the answer side. Practice drills and mastery checks offer them after a missed answer.

The web, desktop and Android apps share [60 screenshots and 52 recordings](packages/curriculum/public/media). They work offline. The [capture notes](apps/marain-web/ARTWORK.md) document the software, examples, sources and photo credits.

---

## Monorepo Architecture

```text
.
├── packages/curriculum/   # Single source of truth: 7 units, 28 chapters with activities, 84 drills, 7 Unit Mastery Checks, 50 Phrasebook terms
├── apps/android/          # Marain Android App (app.marain.learn) — Kotlin + Jetpack Compose + Material 3 (100% offline)
├── apps/marain-web/       # Offline-capable browser course and privacy policy at https://marain.fun
└── apps/desktop/          # Marain Studio — Desktop Companion (Electron + React + TS + Vite + Tailwind) with 6 hands-on labs
```

### 7 Fluency Units (A0 → C2)

| # | Unit | Key Concepts | Hands-On Desktop Lab |
|---|------|--------------|----------------------|
| 01 | **What Even Is AI?** | 5-minute phone-only intro: AI vs regular software, LLMs & next-token prediction, model families (Claude, Gemini, GPT, open weights), chat apps vs raw models | None (phone-only) |
| 02 | **Tokens, Context & Talking to AI** | Subword tokens, context window ("working desk"), system prompts & temperature, hallucinations & verification | Token & Context Playground |
| 03 | **AI Credits, Pricing & API Keys** | $20 chat subscriptions vs pay-as-you-go API credits, API keys, `.env` safety, free local models (Ollama) | API Keys & AI Credits Lab |
| 04 | **AI Harnesses, Tools & Agents** | Model vs Harness ("engine vs car"), tool calling & MCP, agent loops, `CLAUDE.md` rules & skills | Harness & Agent Simulator |
| 05 | **Using Claude Code & AI CLIs** | Fear-free terminal basics, Claude Code CLI, reviewing diffs & undoing safely with Git, `/compact` | Claude Code CLI Dojo |
| 06 | **Build a Website with AI** | HTML/CSS/JS basics, mini-specs vs vague prompts, iterating live, publishing online for free | Website Builder Studio |
| 07 | **Build an App with AI** | Websites vs stateful apps, MVP steps, debugging errors without knowing code, backups & shipping | App Builder & Debug Studio |

---

## 1. Android Mobile App — Marain (`apps/android/`)

**Marain** (`app.marain.learn`, v1.2.2 / versionCode 6) is a native, **100% offline** Android app built with **Kotlin, Jetpack Compose, and Material 3**:

- **Mastery-First Learning**: Crisp 5-minute phone-only Unit 1 plus practical **Unit Mastery Checks** across all 7 units.
- **CEFR A0 → C2 Unlocked by Mastery**: Learners start at A0 Newcomer and unlock A1–C2 fluency milestones by proving understanding, while XP, daily 50 XP goals, and streaks track daily practice.
- **84 Balanced Practice Drills & 50-Term Phrasebook**: Instant plain-English explanations, searchable AI dictionary, and tap-to-flip flashcards.
- **WCAG AA Editorial Reading Themes**: Lora serif & Plus Jakarta Sans typography in Light Paper, Warm Sepia, and Dark Obsidian with S / M / L font sizing.
- **Private by Design**: Zero `INTERNET` permission, zero ads, zero trackers, local-only `SharedPreferences` storage, and disabled Android cloud/device-to-device backups (`allowBackup="false"`). See [Privacy Policy](https://marain.fun/privacy).

### Build & Test the Android App Locally

Marain for Android is currently in internal testing (see [https://marain.fun](https://marain.fun)). To build and test locally:

```bash
# Sync latest shared curriculum JSON into Android assets
cd apps/android
./sync-curriculum.sh

# Run JVM unit tests & assemble debug APK
./gradlew testDebugUnitTest assembleDebug --no-daemon

# Install onto a connected Android device or emulator
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

See [apps/android/PLAY_CONSOLE_UPLOAD.md](apps/android/PLAY_CONSOLE_UPLOAD.md) for signed release builds and Google Play Console upload steps.

---

## 2. Web app (`apps/marain-web/`)

[Start with four café reviews](https://marain.fun/learn/1/1). Label them, compare a nearest-neighbor classifier with a keyword rule and try a new review that fools the classifier. Every lesson opens with a task, offers a hint and explains the outcome. Open **Lesson notes** for the original chapter, examples and recordings. Use **Review the key ideas** for a short refresher before practice.

| Unit | What you do in the browser |
|---|---|
| 1. Test an AI assistant | Train a filter, build two replies, select models and supply chat context. |
| 2. Write prompts you can verify | Trim tokens, fit sources into a context window, draft a prompt and correct an answer. |
| 3. Set up a safe AI budget | Compare bills, rotate a fictional key, inspect a request path and estimate costs. |
| 4. Give an agent the right tools | Connect tools, scope permissions, repair a link and organize instructions. |
| 5. Review an AI coding session | Navigate a practice terminal, limit access, review a diff and hand off a bug. |
| 6. Build a café website | Design the page, write a brief, check narrow and wide layouts and download a working site. |
| 7. Build and test an order counter | Compare storage behaviors, assemble the core actions, reproduce a bug and test recovery. |

The activities run locally without an account, model calls, shell access or API keys. Simulations use sample data and illustrative prices. Text prompts use transparent local checks. The website and counter export as standalone HTML and can be downloaded again from **Progress** using the latest café design. A downloaded counter stores its own data separately when the browser permits it.

Activity completion earns the existing 10 XP lesson credit once. Passing practice still grants that credit if needed. The progress page tracks completed activities separately from lesson scores. Learners can revisit any activity, practice check, [dictionary entry](https://marain.fun/dictionary) or [flashcard](https://marain.fun/#flashcards). Existing bookmarks, XP, practice scores and unit mastery remain valid.

The dictionary combines the shared curriculum and web vocabulary with entries in [reference.json](apps/marain-web/reference.json). **Start here** selects Marain’s introductory terms. The broader list includes technical definitions adapted from the [public-domain AIMA glossary](https://github.com/aimacode/aima-glossary/tree/76552b30ec697cabef1ee64d72074ccff168d932) and [Wikidata’s CC0 structured data](https://www.wikidata.org/wiki/Wikidata:Licensing). Each sourced entry links to its reference. The alphabetical list keeps 409 introductory entries. The other 591 were selected using document frequency in 2024–25 [ACL, EMNLP and Findings](https://aclanthology.org/) papers and [ICML](https://proceedings.mlr.press/v267/) and [AISTATS](https://proceedings.mlr.press/v238/) proceedings, with editorial adjustments for practical tools and ambiguous terms. This is an estimate of common usage. Keep entry IDs stable to preserve flashcard progress.

Progress stays in local storage in the current browser profile. Android and other devices keep separate records. Once the app reports “Available offline”, the service worker has cached the course, screenshots, recordings, fonts and [privacy policy](https://marain.fun/privacy). Clearing site data resets both progress and the offline cache.

From the repository root with Node.js 22.18 or newer, run the following commands.

```bash
npm run dev:web       # Build and serve at http://127.0.0.1:44172
npm run test:web      # Compare content with Android and test scoring, progression and rendering
npm run build:web     # Build static output in apps/marain-web/dist
```

For curriculum edits, change the unit project and chapter activity in `packages/curriculum/src/modules`. Match each chapter ID to an interactive exercise in `apps/marain-web/js/labs`. Run `npm run build:curriculum`, `npm run sync:curriculum`, `npm run test:curriculum` and `npm run test:web` from the repository root.

The build reads `packages/curriculum/dist/curriculum.json` and generates an offline cache version from the deployed files. Close all tabs to activate a newly installed version. Every merge to `main` that changes the site is deployed to Firebase Hosting by `.github/workflows/deploy.yml`. Legacy `/marain` and `/marain/privacy` links still redirect to `/` and `/privacy`.

---

## 3. Desktop Companion App — Marain Studio (`apps/desktop/`)

**Marain Studio** combines the full editorial Reader + Quizzes + Unit Mastery Checks + AI Glossary with **6 interactive Try & Build Labs**:

1. **Token & Context Playground** — Live BPE-like token visualizer & visual context "working desk" slider.
2. **API Keys & AI Credits Lab** — Interactive model pricing calculator, Spot-the-Leaked-Key game, and live/simulated API call inspector.
3. **Harness & Agent Simulator** — Compare a Raw Model vs Model + Harness with step-by-step tool calls and human-in-the-loop approval.
4. **Claude Code CLI Dojo** — Safe beginner terminal missions + restricted local sandbox inside `~/Marain-Projects`.
5. **Website Builder Studio** — Structured prompt builder, live desktop/mobile preview, iterative AI edits, plain-English code explanations, and one-click export to `~/Marain-Projects/`.
6. **App Builder & Debug Studio** — Build interactive stateful mini-apps, try the "Debug Like a Pro" bug-fix challenge, and export standalone working apps to disk.

> **100% Free Practice Mode by default**: No API key or credit card required. You can optionally switch to **Real AI Mode (BYOK)** in **API & Mode Settings** using Google Gemini, Anthropic Claude, OpenAI, or free local **Ollama**. Your keys stay encrypted locally on your own computer via OS keychain (`safeStorage`).

### Build & Develop the Desktop App from Source

Prerequisites: **Node.js 22.18+** and **npm**.

```bash
# 1. Build, type-check & validate the shared curriculum
npm run build:curriculum
npm run test:curriculum

# 2. Install desktop dependencies and sync curriculum.json (Desktop + Android)
cd apps/desktop
npm install
cd ../..
npm run sync:curriculum
npm run typecheck:curriculum

# 3. Run in development mode (Vite + Electron)
cd apps/desktop
npm run dev

# Or preview the renderer in a regular browser
npm run dev:web

# 4. Type-check and build production bundles
npm run build

# 5. Package downloadable Linux AppImage & tar.gz into apps/desktop/release/
npm run package:linux
```

#### macOS & Windows Packaging Readiness

`apps/desktop/package.json` configures `electron-builder` targets for macOS (`dmg`, `zip`) and Windows (`nsis`, `portable`). On a macOS or Windows host, run:
```bash
npm run package:mac
npm run package:win
```

---

## 4. Shared Curriculum Package (`packages/curriculum/`)

Shared chapter text, project goals, activity briefs, questions and glossary entries are authored in `packages/curriculum/` and compiled to `packages/curriculum/dist/curriculum.json`.

```bash
cd packages/curriculum
npm run build      # Generates dist/curriculum.json
npm run typecheck  # Runs strict TypeScript checks on src/
npm test           # Validates freshness, 7 modules, 28 chapters with activities, quizzes, mastery checks, glossary terms, markdown & 6 labs
```

---

## License

This project is licensed under the [MIT License](LICENSE).
