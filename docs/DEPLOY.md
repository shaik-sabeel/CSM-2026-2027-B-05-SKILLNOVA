# Deploying Skill Nova (HTTPS, backups)

This guide puts Skill Nova on one Linux server with a real web address and HTTPS.
It takes about 30 minutes.

## 1. What you need
| Item | Minimum | Notes |
|---|---|---|
| Server | 2 vCPU, 4 GB RAM, 25 GB disk, Ubuntu 22.04/24.04 | College server, or a cloud VM (e.g. a small VPS). 4 GB matters: the AI models need about 1.5 GB. |
| Domain name | e.g. `skillnova.yourcollege.edu` | Ask the college IT team for a sub-domain. |
| DNS | An **A record** for the domain pointing at the server's public IP | Set this first. It can take some minutes to work. |
| Open ports | 22 (SSH), 80 and 443 | 80 is needed for the certificate check. |
| Email (optional) | SMTP login, e.g. Brevo free tier | Needed for password reset, confirm-email and reminder emails. |
| Groq key (optional) | From console.groq.com | Without it, AI features use the simpler built-in versions. |

## 2. Install Docker
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER      # then log out and in again
docker compose version             # must be 2.24 or newer
sudo ufw allow 22,80,443/tcp && sudo ufw enable
```

## 3. Get the code and settings
```bash
sudo mkdir -p /opt/skillnova && sudo chown $USER /opt/skillnova
git clone https://github.com/shaik-sabeel/CSM-2026-2027-B-05-SKILLNOVA.git /opt/skillnova
cd /opt/skillnova
cp .env.example .env && chmod 600 .env
```
Edit `.env`. Make each secret with the command shown in the file:

- `JWT_SECRET`: 64 random hex characters.
- `DATA_ENCRYPTION_KEY`: 32 random bytes, base64. **Write a copy somewhere safe, away from the server.** If it is lost, journals and chats can never be read again.
- `POSTGRES_PASSWORD`: a long random password.
- `DOMAIN`, `ACME_EMAIL`.
- `SMTP_URL`, `MAIL_FROM`, `GROQ_API_KEY`: optional.
- Leave `SAFETY_LLM_JUDGE=off` unless the consent text tells students that journal text goes to Groq.

You don't need to set `APP_URL`, `CORS_ORIGINS`, `COOKIE_SECURE` or `TRUST_PROXY`. The production file sets them from `DOMAIN`.

## 4. Start
```bash
docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml ps
```
The first start takes a few minutes, because the AI service downloads its models. Then open `https://<DOMAIN>`. Caddy gets the certificate by itself.

Tip: `alias dc='docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml'`. The commands below use `dc`.

## 5. First accounts
- **Counsellors:** `dc exec api npm run create-counsellor -- counsellor@college.edu "Dr. Name"`. It prints a one-time password. Give it to the counsellor in person, and ask them to change it in Settings.
- **Students** sign up themselves. Don't run the demo seed on a real server.

## 6. Backups (do this on day one)
```bash
mkdir -p backups
./deploy/backup.sh                    # try it once
crontab -e                            # add the next line:
30 2 * * * cd /opt/skillnova && ./deploy/backup.sh >> backups/backup.log 2>&1
```
- The script keeps 14 days (`BACKUP_KEEP_DAYS`). Each dump is checked after it is made.
- **Copy backups off the server** at least weekly (college drive, `rclone` to cloud storage). A backup on the same disk does not survive a dead disk.
- Backups contain names and emails. Store them privately. Journals and chats inside them stay encrypted.

**Practise a restore** before the pilot. A backup you have never restored is only a hope.
```bash
./deploy/restore.sh backups/skillnova_<date>.dump     # asks you to type RESTORE
```

## 7. Updating
```bash
cd /opt/skillnova && ./deploy/backup.sh && git pull
dc up -d --build                 # database changes (migrations) run automatically when the API starts
```

## 8. Monitoring
See [MONITORING.md](MONITORING.md): the health check, logs, and the optional Uptime Kuma.

## 9. Go-live checklist
- [ ] `https://<DOMAIN>` loads with a padlock; `http://` redirects to `https://`.
- [ ] `https://<DOMAIN>/api/health` returns `{"status":"ok", ...}`.
- [ ] Sign up a test student, confirm the email, log out and back in.
- [ ] The counsellor logs in, adds free times, and the test student books one.
- [ ] Forgot-password email arrives (if SMTP is set).
- [ ] Phone: "Add to home screen" works.
- [ ] `./deploy/backup.sh` runs; the cron line is added; one restore has been practised.
- [ ] `DATA_ENCRYPTION_KEY` and `.env` copies are kept safe, off the server.
- [ ] The counsellor has checked the helpline numbers in the app (Tele-MANAS 14416, college contacts).
- [ ] Test accounts are deleted (Settings → Delete account).

## Troubleshooting
| Problem | Check |
|---|---|
| No certificate / browser warning | `dc logs caddy`. Is DNS pointing at the server? Is port 80 open? |
| "502 Bad Gateway" | `dc ps` and `dc logs api`. The API waits for the database on the first start. |
| AI answers feel basic | `GROQ_API_KEY` is missing, or the daily free limit is used up (`dc logs ai`). |
| No emails | `SMTP_URL` is empty or wrong. With it empty, emails only go to `dc logs api`. |
