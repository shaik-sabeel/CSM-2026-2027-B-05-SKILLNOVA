# Skill Nova pilot plan

**Goal:** a small, safe trial with real students and one or more counsellors. It should answer three questions:
1. Do students use it more than once? (retention)
2. Is it easy to use? (SUS score)
3. What breaks or confuses people? (feedback and bug list)

## Who
- 20–40 students from one or two classes (volunteers).
- At least one real counsellor, who agrees to watch crisis alerts during the pilot (working hours, and what happens outside them, written down in advance).
- The faculty guide, who approves the plan and the consent text.

## Before the pilot (week 0)
- [ ] Faculty guide (and ethics committee, if your college needs one) approves `CONSENT_FORM.md` and this plan.
- [ ] Counsellor checks the in-app helplines (Tele-MANAS 14416, 112, college counsellor contacts) and the crisis alert flow.
- [ ] Counsellor agrees on response times for crisis alerts. There is a back-up person for leave days.
- [ ] Deployed with HTTPS (`docs/DEPLOY.md`). Backups run nightly, and one restore has been practised.
- [ ] Uptime monitor and alerts set up (`docs/MONITORING.md`).
- [ ] `.env`: `PILOT_MODE=on`, a fresh `GROQ_API_KEY` (rotated), `DATA_ENCRYPTION_KEY` saved off the server, and SMTP working so password reset emails arrive.
- [ ] Counsellor accounts made with `npm run create-counsellor`. Demo data is **not** seeded.
- [ ] Dry run: 2–3 team members sign up on phones, use every feature once, send feedback, and run `npm run pilot:report`.
- [ ] Groq free limits checked against the expected use. With 30 students, the AI budget (60 calls per 10 min per student) is fine, but the daily total per model can run out. Watch it in week 1.

## Launch (day 1)
- A 15-minute intro in class: what Skill Nova is, the consent screen, "Send feedback", and "not an emergency service".
- Show "Add to home screen" on Android and iPhone.
- Share the link (a QR code on a slide).

## During the pilot (weeks 1–3)
| When | Who | What |
|---|---|---|
| Daily | Team | Uptime Kuma green? `dc logs --since 24h api \| grep '"level":"error"'` is about 0? |
| Daily | Counsellor | No crisis alert left "New". (The system also reminds counsellors after 24 h.) |
| 2× a week | Team | Read feedback (`npm run pilot:report -- --feedback`), fix urgent bugs, and deploy (backup first). |
| Weekly | Team | Save `npm run pilot:report` output for the report (`reports/week-N.md`). |

**Stop rules:** pause the pilot and tell the faculty guide at once if:
- a crisis alert was missed;
- private data was shown to the wrong person;
- the site is down for more than a day.

## End of the pilot (week 4)
1. Students fill in the **System Usability Scale (SUS)** on Google Forms. Each item is answered from 1 (strongly disagree) to 5 (strongly agree):
   1. I think that I would like to use this system frequently.
   2. I found the system unnecessarily complex.
   3. I thought the system was easy to use.
   4. I think that I would need the support of a technical person to be able to use this system.
   5. I found the various functions in this system were well integrated.
   6. I thought there was too much inconsistency in this system.
   7. I would imagine that most people would learn to use this system very quickly.
   8. I found the system very cumbersome to use.
   9. I felt very confident using the system.
   10. I needed to learn a lot of things before I could get going with this system.

   **Scoring:**
   - Odd items: answer − 1.
   - Even items: 5 − answer.
   - Add these up and multiply by 2.5. The result is 0–100.
   - **68 is average; above 80 is very good.**

   Add two open questions: "What was most useful?" and "What should we change first?"
2. Run the final `npm run pilot:report -- --since <start date>`.
3. Set `PILOT_MODE=off`.
4. Write up the results:
   - participants;
   - weekly active students (retention);
   - feature use;
   - the SUS score, as an average with its range;
   - feedback themes;
   - bugs found and fixed;
   - limits of the study (small group, short time, volunteers).

## What we must not do
- Read individual students' journals, chats or screening answers for the study.
- Put names, emails or quotes that identify someone into the report.
- Present Skill Nova as a diagnosis or treatment tool.
