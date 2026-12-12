# Skill Nova API reference

**Base URL:** `/api`, served by the web container, which proxies to the Node API.

**Format:** JSON in, JSON out. Errors look like `{ "error": "message", "details"?: [...] }`.

**Login:**
- `POST /api/auth/login` sets the httpOnly cookie `sn_session`. The browser sends it automatically.
- Tests and scripts may use `Authorization: Bearer <token>` instead.
- Every request that changes data (POST/PATCH/PUT/DELETE) must send `X-Requested-With: XMLHttpRequest`.

**Roles:**
- 🎓 student only
- 🩺 counsellor only
- 👤 any logged-in user
- 🌐 public

**Limits:** see [SECURITY.md](SECURITY.md). A blocked request gets `429` with an `error` message.

## Health
| Method | Path | Who | What |
|---|---|---|---|
| GET | `/health` | 🌐 | `{status:"ok"}` when the API process is up |
| GET | `/health/ready` | 🌐 | Database / AI / reminder checks: `ok`, `degraded` or `down` (503) |

## Accounts (`/auth`, `/users`)
| Method | Path | Who | What |
|---|---|---|---|
| POST | `/auth/register` | 🌐 | Student sign-up (name, email, password). Sends a confirm-email link |
| POST | `/auth/login` | 🌐 | Log in. Sets the cookie. Limited to 5 failed tries per minute |
| POST | `/auth/logout` | 👤 | Log out on this device |
| POST | `/auth/logout-all` | 👤 | Log out on every device |
| GET | `/auth/me` | 👤 | The current user |
| GET | `/auth/session` | 🌐 | `{user}` or `{user:null}`; the app calls it on start-up |
| POST | `/auth/forgot-password` | 🌐 | Emails a reset link. The answer is the same whether or not the email exists |
| POST | `/auth/reset-password` | 🌐 | Token + new password |
| POST | `/auth/verify-email` | 🌐 | Token from the email |
| POST | `/auth/resend-verification` | 👤 | Sends the confirm link again |
| PATCH | `/users/profile` | 👤 | Name, target role, level, weekly hours; `consent{...}`, `notifications{...}`, `pilotConsent` |
| POST | `/users/password` | 👤 | Change password. Other devices are logged out |
| GET | `/users/me/export` | 👤 | Download all my data (JSON) |
| DELETE | `/users/me` | 👤 | Delete my account. Needs `{password, confirm:"DELETE"}` |

## Career (🎓)
| Method | Path | What |
|---|---|---|
| GET / POST | `/roadmaps` | List, or make a roadmap (AI; counts toward the AI budget) |
| PATCH | `/roadmaps/:id/topics/:tid` | Mark a topic done / not done |
| PATCH | `/roadmaps/:id/phases/:pnum/select-project` | Choose the phase project |
| GET | `/roadmaps/:id/load` | Suggested study load from the latest check-in |
| POST | `/planner/replan` | Lighten a plan, or set it back to normal (progress is kept) |
| POST | `/tutor/chat` | AI tutor answer with [n] citations from the notes |
| POST | `/quizzes/start` | New quiz (topic, difficulty or `auto`) |
| POST | `/quizzes/:attemptId/submit` | Grade answers on the server |
| GET | `/quizzes/review`, `/quizzes/attempts` | Topics due for revision; past attempts |
| GET | `/coding/problems`, `/coding/problems/:id` | Problem list, and one problem with its example tests |
| POST | `/coding/submissions` | Save a run result |
| GET | `/coding/progress` | Solved / attempted per problem |
| POST | `/interview/questions` | Questions from resume + job description |
| POST | `/repo/analyze` | Questions about a public GitHub repo |
| POST | `/interview/transcribe` | Speech to text (audio body, 10 MB max) |
| POST | `/interview/evaluate` | Score one answer, with follow-ups |
| POST | `/resume/parse-pdf` | PDF text (5 MB max) |
| POST | `/resume/analyze` | ATS checks, job-description match, safe rewrites |
| GET / PUT | `/resume/profile` | Resume builder data |
| GET / POST | `/applications` | Job tracker list / add |
| PATCH / DELETE | `/applications/:id` | Update / remove |
| GET | `/applications/summary` | Counts per status |
| POST | `/resources/resolve` | Learning links for a topic |
| GET | `/dashboard/summary` | Dashboard cards |
| POST | `/readiness/predict`, `/burnout/predict`, `/jobpulse/analyze` | Readiness score, burnout trend, job-market skills |
| POST | `/gamification/use-freeze` | Use a streak freeze |

## Wellbeing and support (🎓)
| Method | Path | What |
|---|---|---|
| GET | `/wellbeing/schema` | Stress check questions |
| POST | `/wellbeing/analyze` | Score a check-in, PHQ-9 / GAD-7 and journal. Runs the crisis check. Saved only if the student agreed |
| GET / POST | `/checkins` | Check-in history / save |
| POST | `/mental-guru/chat` | Guru reply. The crisis check runs first; AI replies only with consent |
| GET | `/support/appointments/slots` | Free counsellor times |
| GET / POST | `/support/appointments` | My bookings / book |
| DELETE | `/support/appointments/:id` | Cancel |
| GET / POST | `/support/chat` | Messages with counsellors (encrypted; crisis-checked) |

## Counsellor (🩺, all under `/counsellor`)
| Method | Path | What |
|---|---|---|
| GET | `/cohort` | Group numbers (bands only from 5+ students) |
| GET | `/alerts`, `/alerts/:id` | Alert queue / one alert with history |
| PATCH | `/alerts/:id` | Status (New → Contacted → In progress → Resolved), follow-up date |
| POST | `/alerts/:id/notes` | Add a note |
| GET / POST | `/slots` | My free times / add |
| DELETE | `/slots/:id` | Remove a free time |
| PATCH / DELETE | `/appointments/:id` | Mark completed or no-show / cancel |
| GET | `/conversations`, `/conversations/:id` | Student chats (opening one marks it read) |
| POST | `/conversations/:id/messages` | Reply |

## Notifications and feedback (👤)
| Method | Path | What |
|---|---|---|
| GET | `/notifications` | `{unread, items[30]}` |
| POST | `/notifications/read` | `{ids:[...]}` or `{all:true}` |
| POST | `/feedback` | `{kind, rating?, message, page?, contactOk}`. Anonymous unless `contactOk` |

The AI service (FastAPI, port 8000) is internal only: the API calls it, and the browser never does.
