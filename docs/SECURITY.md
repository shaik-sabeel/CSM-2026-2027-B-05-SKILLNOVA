# Security in Skill Nova

This page lists what protects students' data, and the known risks we accept.

## Accounts and sessions
- Passwords: bcrypt hashes. Login is limited to 5 failed tries per minute (per IP and per email); successful logins don't count.
- Session: an `httpOnly`, `SameSite=Lax` cookie (`sn_session`), `Secure` in production. JavaScript on the page cannot read it.
- Cross-site requests: every request that changes data must send the `X-Requested-With` header, which other sites cannot add.
- "Log out everywhere" and password changes end all old sessions (`tokenVersion`).
- Two roles only: Student and Counsellor. Every route checks the role. A student can only see their own data.

## Private data
- Journal entries, chat messages, check-in notes and crisis-alert text are encrypted in the database (AES-256-GCM, `DATA_ENCRYPTION_KEY`). The API refuses to start in production without this key.
- Students can download all their data, or delete their account, from Settings & Privacy.
- The installable app (PWA) never stores `/api` answers on the phone. Only the app's own files are cached.
- Notification emails carry only a short title and a link. Crisis alert emails never name the student.

## Limits
| What | Limit | Setting |
|---|---|---|
| Whole API, per IP | 300 requests / minute | `API_RATE_LIMIT` |
| AI features (tutor, roadmap, quiz, interview, resume, Guru), per student | 60 / 10 minutes, shared | `AI_RATE_LIMIT` |
| Sign-up, password reset, resend email, per IP | 5 / minute | `AUTH_RATE_LIMIT` |
| Upload size | 10 MB audio, 5 MB resume PDF, 200 KB JSON | — |

## Security headers
- **API** (helmet): `Content-Security-Policy: default-src 'none'`, `nosniff`, no `X-Powered-By`, `frame-ancestors 'none'`, HSTS.
- **Web** (nginx, `apps/web/security-headers.conf`):
  - a strict CSP: scripts only from this site and `cdn.jsdelivr.net` (code editor and Python runner);
  - `X-Frame-Options: DENY`;
  - `Permissions-Policy`: camera and microphone for this site only;
  - `nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`.
- Student code runs only inside Web Workers. Only `/workers/` gets `'unsafe-eval'`, and a worker cannot touch the page or the login cookie.

Checked in Chromium: 0 CSP violations on every page, and the Python and JavaScript runners work.

## Dependency audit (12 Dec 2026)
CI runs `npm audit` (it fails on critical issues) and `pip-audit` on every push.

| Part | Result |
|---|---|
| AI service (Python) | No known vulnerabilities |
| Web (packages shipped to browsers) | Fixed: React Router v7.18.7 (open-redirect and ReDoS fixes), follow-redirects |
| API | Fixed: nodemailer 10.6.6, zod 4.6.7, body-parser, qs, follow-redirects |

### Accepted risks (reviewed)
- **`prisma` 6 CLI** (`@prisma/config`, `effect`, `deepmerge-ts`, all rated high). These are inside the migration tool, which runs only at deploy time on trusted input. User requests never reach them. The fix is Prisma 7, a large rewrite planned for after the pilot.
- **`dompurify` / `monaco-editor`** (installed as an add-on package of the editor). The code editor loads Monaco from the CDN, so this copy is not part of the built app.
- **`vite` 5 / `vitest` 2** (build and test tools). They are not shipped to users, and the dev server is never exposed. The fix is the Vite 8 major upgrade, planned for later.

## Secrets
- `.env` files are git-ignored. The API refuses to start in production without `JWT_SECRET` and `DATA_ENCRYPTION_KEY`.
- The Groq API key lives only in `apps/ai/.env`, on the server.
- If a key is ever shared (chat, screenshot, commit), **rotate it** in the provider console.

## Reporting a problem
Email the project team (see README). Don't open a public issue for a security bug.
