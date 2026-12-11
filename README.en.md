# apps-script-github-front

[한국어](README.md) · **English**

**A Claude Code skill that fixes Google Apps Script web apps that fail to open on phones signed in to more than one Google account**

> © 2026 티쳐무 (Teachermoo) · All rights reserved · Free to use for school teaching and school work ([LICENSE](LICENSE), summary [below](#license))

---

## The problem

You share an Apps Script web app (a worksheet, a survey, a seat picker, a score checker, …) with your class through a QR code,
and a few students tell you:

> "It doesn't open for me. It says *Sorry, unable to open the file at this time.*"

Look at the address bar on their phone and you will see that the URL has changed:

```
https://script.google.com/macros/s/AKfy…/exec          ← the URL you shared
https://script.google.com/macros/u/4/s/AKfy…/exec      ← what the student's phone opened
```

This is a long-standing bug on Google's side. It happens **when Chrome or the Google app on the phone is signed in to two or more Google accounts**.
Changing the deployment to "Anyone" does not help, and neither does changing your app's code.
Students often have a personal account, a school account and a parent's account signed in together, so several people in every class get stuck.

## How this skill fixes it

```
 Student's phone ──(1) opens the page──▶  GitHub Pages  (https://<user>.github.io/…)
        │                                 the same page as your Apps Script app
        │
        └──(2) POST without Google cookies──▶  doPost of your Apps Script web app
                                                 (Sheets reads and writes still happen in Apps Script)
```

1. The same page is served from **GitHub Pages**. A GitHub URL has nothing to do with Google accounts, so it opens on every phone.
2. When the page calls the server, it calls your web app's `doPost` **without sending Google cookies** (`credentials: 'omit'`).
   With no cookies, Google has no reason to rewrite the URL to `/u/4/`.
   Google answers the POST with a 302 redirect, and the result comes from `script.googleusercontent.com` with `Access-Control-Allow-Origin: *`, so the browser does not block it.
3. Your front-end code — `google.script.run.withSuccessHandler(…).myFunction(…)` — **does not change by a single line.**
   A small stand-in (`gas-front.js`) bundled into the GitHub page looks exactly like `google.script.run`, so your code keeps working.

This skill is the step-by-step recipe Claude Code follows to do all of that.
A check tool lists the server functions your page calls, and a build tool produces the single HTML file for GitHub Pages.

It has been used on real school apps (a seat-booking app and a score-checking app), and was confirmed to open on real phones signed in to several accounts.

## First: is your app a good fit?

| Check | Required |
|---|---|
| Web app deployment | **Execute as: Me · Who has access: Anyone** ("Anyone with a Google account" will not work) |
| Deployed from a school (Workspace) account | Your admin policy must allow "Anyone" (anonymous) access |
| How users are identified | The app must have **its own sign-in** (e.g. student ID + password). Apps that identify users by their Google account (`Session.getActiveUser()`) will not work |
| Client-side APIs used | `google.script.run` and `google.script.url.getLocation` only. Passing a whole `<form>` element (including file uploads), `google.script.host` and `google.script.history` are not supported |
| Templates | `<?!= include('x') ?>`, `<?!= name ?>` and `<?= name ?>` only. Code scriptlets such as `<? if … ?>` are not supported |

## What you need

- [Claude Code](https://claude.com/claude-code) — the desktop app or the terminal, either is fine
- [Node.js](https://nodejs.org/) 18 or later
- A GitHub account (the page is hosted on GitHub Pages)
- Your Apps Script files in a local folder — `Code.gs`, `index.html` and the rest in one folder (usually `src/`).
  If they only live in the online editor, pull them with [clasp](https://github.com/google/clasp) or copy each file into a folder.

## Installation

Claude Code loads personal skills from `~/.claude/skills/<skill-name>/SKILL.md`
(on Windows: `%USERPROFILE%\.claude\skills\…` — the `.claude` folder inside your user folder).

**Option 1 — clone with git** (simplest)

```bash
git clone https://github.com/trmoo/apps-script-github-front.git ~/.claude/skills/apps-script-github-front
```

On Windows PowerShell:

```powershell
git clone https://github.com/trmoo/apps-script-github-front.git "$HOME\.claude\skills\apps-script-github-front"
```

To update later, run `git pull` in that folder.

**Option 2 — download the ZIP**

1. Click the green **Code → Download ZIP** button at the top of this page and unzip it anywhere.
2. Run the installer from the unzipped folder:
   ```bash
   node tools/install.mjs
   ```
   It copies everything to `~/.claude/skills/apps-script-github-front`. The folder name must be exactly `apps-script-github-front`.

**Check the installation** — open a new Claude Code conversation; `apps-script-github-front` should appear in the skill list.
To test that the tools themselves work:

```bash
node ~/.claude/skills/apps-script-github-front/test/selftest.mjs
```

The last line should read `✓ apps-script-github-front 자체 시험 23/23` ("self-test 23/23").

### A note on language

The skill was written for Korean teachers, so `SKILL.md`, the code comments and the tools' console messages are in Korean.
**You do not need to read them** — Claude reads the instructions and will talk to you in your own language.
Only the tools' printed messages (✓ / ✗ lines) stay in Korean; ask Claude to explain them if needed.

## Usage

Open your app folder in Claude Code and say something like:

> My Apps Script web app doesn't open on students' phones — the URL changes to /u/4/. Please move the front end to GitHub Pages.

or "It fails on phones with several Google accounts", or "Use the apps-script-github-front skill".
Claude Code then follows the steps in [SKILL.md](SKILL.md):

1. Check that the app is a good fit (the table above)
2. Add `GasFront.gs` to your app — the door (`doPost`) the GitHub page knocks on
3. Run the check tool to list **the server functions your page calls**, and fill in the allow-list (anything not on it is refused)
4. Build the single HTML page for GitHub
5. Run the whole thing locally against a fake web app
6. **You** paste the new file into Apps Script and redeploy → check with curl → push to GitHub
7. Replace the URL and QR code you give students with the GitHub URL

### ⚠ Deployment order — please follow it

1. **Apps Script first:** paste `GasFront.gs` in the editor, then **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
   "New deployment" gives you a different URL, so always **edit** the existing deployment.
2. **Then GitHub:** if the GitHub page goes live before Apps Script has `doPost`, the page cannot reach the server.
3. QR codes pointing at the old `/exec` URL will keep failing, so **print new QR codes** with the GitHub URL.

### Using the tools without Claude Code

The tools run on their own as well.

```bash
# List the server functions your page calls and check the deployment settings
node <skill>/tools/check-gas-front.mjs --src <app>/src

# Build the single page for GitHub
node <skill>/tools/build-gas-front.mjs --src <app>/src --page index \
  --exec https://script.google.com/macros/s/<deployment-id>/exec \
  --out <app>/dist/site/app/index.html --title "App title" --noindex

# Test in a browser against a fake web app that answers with a 302, like Google (http://127.0.0.1:5540/)
node <skill>/test/serve-sample.mjs --src <app>/src
```

## Limitations and things to know

- **Each call takes 1–3 seconds** (Google answers through a 302 redirect) — about the same as `google.script.run`.
- The web app URL is visible in the GitHub page's source. That means anyone can call your `doPost` — but the original web app URL was public too.
  That is why **only functions on the allow-list** can be called. Never put setup or reset functions on that list.
- Sign-in state saved under the old URL (browser storage) does not carry over to the GitHub URL. Students sign in once more.
- If Google ever fixes the bug, you will not need this skill any more — but the GitHub page keeps working.
- Do not turn an app folder that contains student data into a public repository. SKILL.md ("함정", pitfalls) describes how to publish only a separate `pages/` folder holding the single page.

## Files

| File | Purpose |
|---|---|
| `SKILL.md` | Steps and pitfalls that Claude Code reads |
| `files/GasFront.gs` | Server snippet you add to your app (`doPost`, allow-list, template values) |
| `files/gas-front.js` | `google.script.run` stand-in bundled into the GitHub page |
| `tools/check-gas-front.mjs` | Checks the allow-list, template values and deployment settings |
| `tools/build-gas-front.mjs` | Template → single HTML page for GitHub |
| `tools/install.mjs` | Installs or updates the skill folder |
| `test/selftest.mjs` | Self-test |
| `test/serve-sample.mjs` · `test/sample/` | Local browser test bench and a sample app |

**Keep your own notes** — create a `LOCAL.md` in the installed skill folder and write down which of your apps use this approach and their quirks.
Claude Code reads it first and uses those apps as examples next time. `git pull` and the installer never touch this file.

## License

The binding text is the Korean [LICENSE](LICENSE). In short:

© 2026 티쳐무 (Teachermoo) · All rights reserved. No open-source license is attached.

- **Free, without asking, for school teaching and school work:**
  installing and using the skill, adapting it to your school or class, and adding `files/GasFront.gs` and `files/gas-front.js` to your own Apps Script apps
  (including publishing those apps in a public GitHub repository or on GitHub Pages).
- Please keep the copyright line (© 2026 티쳐무) and the original URL in the header comments of those files.
- **Ask first** before re-publishing the skill itself elsewhere, distributing a modified version as your own, or using it commercially (paid courses, sales, for-profit services).
- Provided "as is". When you apply it to an app that handles student data, check the deployment settings and the allow-list yourself. The author is not liable for problems arising from its use.

Google, Google Apps Script, GitHub, Claude and Claude Code are trademarks of their respective owners. This repository is not affiliated with them.

Questions and bug reports: [Issues](https://github.com/trmoo/apps-script-github-front/issues) (English is welcome).
