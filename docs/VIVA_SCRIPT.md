# Skill Nova: viva and demo script

**Time:** about 12 minutes of demo, then questions.

**Before you start:**
- Log in as the student in one browser and as the counsellor in another (private window).
- Have a phone with the app installed.
- Open `/api/health/ready` in a tab. It should say `"status":"ok"`.
- Keep a screenshot of each step in case the internet fails.

## 1. The problem (1 min)
> "Students preparing for placements are under real stress. Career tools ignore wellbeing, and wellbeing apps know nothing about studies. Skill Nova puts both in one place, for two roles: **students** and **counsellors**. Wellbeing can lighten the study plan, but it is **never** used in the career score, so a stressed student isn't punished twice."

## 2. Career side (4 min), as the student
1. **Dashboard:** streak, readiness score (explainable weights), next topics, deadlines, revision due.
2. **Skill Roadmaps:** make "Backend Developer, intermediate, 8 weeks". You get phases, topics, practice tasks and a project.
   - The AI's answer is checked against a schema.
   - A template is used if the AI is down.
3. **RAG AI Tutor:** ask "What is normalization in DBMS?" and point at the [1] [2] citations. Then ask something off-topic: the tutor says it is not in the notes.
4. **Adaptive Quizzes:** start one quiz and show that grading happens on the server, so answers can't be read from the browser.
5. **Coding Practice:** solve Two Sum in Python and press Run. The code runs in the browser (Pyodide, in a Web Worker), so the server never runs student code.
6. **30-Min Interview:** paste a GitHub link, answer one question by voice, and show the scores (correctness, depth, structure, communication) with follow-ups.
7. **Resume:** AI rewrite of a bullet. Point out the check that **no skill or number is invented**.

## 3. Wellbeing side (3 min), as the student
1. **Stress Assessment** with a high-stress answer. The Wellbeing Index drops, and the Roadmap page suggests **Lighten my plan**. Progress is kept, and you can go back to normal.
2. **PHQ-9 & GAD-7:** the official questions and cut-offs; "screening, not diagnosis".
3. **Preview the crisis screen.** This is a safe preview, nothing is sent. Show the helplines: Tele-MANAS 14416 and 112.
4. **Talk to a Counsellor:** book a slot, then send a message.

## 4. Counsellor side (2 min), in the second browser
1. The **bell** shows the new booking and the new message. Clicking one opens the right page.
2. **Alerts & overview:**
   - the alert queue (New → Contacted → In progress → Resolved), with notes and history;
   - bands are shown only for 5+ students;
   - names appear only with consent;
   - journal text is never shown.
3. **Messages:** reply. The student's bell lights up.

## 5. Production and quality (2 min)
- **Phone:** the installed app opens like a native app. With the network turned off it still opens and shows an offline banner with the helpline. No personal data is cached on the device.
- **Security:**
  - httpOnly cookie and a CSRF header;
  - helmet and a strict CSP (0 violations);
  - rate limits, including a per-student AI budget;
  - AES-256-GCM encryption for journals and chats;
  - data export and account deletion (DPDP Act 2023).
- **Accessibility:** axe-core scan of 20 pages: 0 critical or serious issues.
- **Tests:** 111 AI (pytest), 100 API (Vitest + Supertest on a real Postgres), 7 web, plus Playwright browser suites. GitHub Actions runs them on every push, with dependency audits and a Docker build.
- **Deploy:**
  - one command with Docker Compose; Caddy gives automatic HTTPS;
  - nightly backups (restore tested);
  - health checks and Uptime Kuma;
  - a pilot kit with consent, feedback and a group-only report.

## Likely questions
**Q: What is new here?**
Most tools we looked at handle careers *or* wellbeing. Skill Nova links them in a closed loop: stress changes the study load. The career score deliberately leaves wellbeing out (ethics).

**Q: How does RAG work?**
- The notes are split into sections.
- A question is matched by meaning (BGE-small embeddings) and by words (TF-IDF), and the two rankings are merged (Reciprocal Rank Fusion).
- The top sections go to the LLM with the rule "answer only from these and cite [n]".
- If nothing is relevant, the tutor says so.

**Q: How good is the crisis detection?**
- On a held-out set of 80 sentences (written by the team, not clinical data): the rules alone find 85% of crises with 97% precision; rules plus the LLM judge find 98%.
- The LLM judge is **off by default**, because it sends journal text to an outside provider. Turning it on needs informed consent and college approval.
- The local emotion model never raises an alarm on its own: sadness is not suicide risk.

**Q: Why not use the LLM for everything?**
Cost, speed, privacy and the free-tier limits. Every AI feature has a fallback (templates, rules), and the health check shows when the app is running on fallbacks.

**Q: What if the AI makes something up?**
- The tutor answers only from the notes, with citations.
- Resume rewrites are checked in code for invented skills or numbers.
- Roadmaps are checked against a schema.
- Quiz answers are graded by the server, not by the AI at answer time.

**Q: How do you protect student data?**
- Only two roles, and every route checks the role.
- Counsellors see names only with consent.
- Private text is encrypted.
- Logs leave out ids, bodies and query strings.
- Sentry (if used) receives no personal data.
- Students can export their data or delete their account.

**Q: What are the limits?**
- The evaluation sets are small and team-written.
- The free AI tier limits use.
- There is no clinical validation; Skill Nova is a support tool, not a diagnosis.
- The pilot is a small volunteer group.
- Next steps: a larger pilot, clinical review of the crisis rules with counsellors, and the Prisma 7 / Vite 8 upgrades.

**Q: How would it scale?**
- The API is stateless (cookie + DB), so more API containers can run behind the proxy.
- The reminder job uses a Postgres advisory lock, so only one instance runs it.
- The AI service can be scaled separately.
- The database is managed Postgres with daily backups.
