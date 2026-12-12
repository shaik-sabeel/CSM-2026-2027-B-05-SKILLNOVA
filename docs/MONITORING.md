# Monitoring Skill Nova

In this guide, `dc` means `docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml`.

## 1. Health checks
| URL | Use | Answer |
|---|---|---|
| `/api/health` | "Is the API running?" (Docker uses this) | `{"status":"ok"}` |
| `/api/health/ready` | "Is everything working?" (use this in the uptime monitor) | see below |

Example answer from `/api/health/ready`:
```json
{"status":"ok","db":true,"ai":{"ok":true,"llm":true,"knowledge_base":true},
 "reminders":{"on":true,"last_run":"2026-12-12T09:45:00.000Z","last_error":false},"uptime_s":5400}
```

`status` has three values:

- **`ok`**: everything works.
- **`degraded`**: the AI service is down, or reminders have not run for 45 minutes. The app still works; AI features give simpler built-in answers.
- **`down`**: the database cannot be reached. The answer comes with HTTP **503**.

`ai.llm: false` means there is no Groq key. The answer shows only yes/no values: no keys, versions or user data.

Docker also checks the `ai` and `api` containers itself (`dc ps` shows `healthy`), and restarts crashed containers.

## 2. Uptime Kuma (free alerts when the site is down)
```bash
dc --profile monitoring up -d uptime-kuma
ssh -L 3001:127.0.0.1:3001 you@server     # from your laptop, then open http://localhost:3001
```
Uptime Kuma is open only on the server itself (127.0.0.1). Reach it through the SSH tunnel above.

Add these monitors:

1. **HTTP(s) – Keyword**: `https://<DOMAIN>/api/health/ready`, keyword `"status":"ok"`, every 60 s.
   - It alerts on `degraded` and `down`.
2. **HTTP(s)**: `https://<DOMAIN>/`, every 5 min.
   - Under the monitor's **Advanced** settings, turn on **Certificate Expiry Notification** to get a warning before the HTTPS certificate expires.

Then add a notification (email/SMTP, Telegram or Discord) and attach it to both monitors.

## 3. Logs
In production the API writes one JSON line per request. Each line has the method, the route **with ids removed**, the status and the time in ms. Logs never contain request bodies, query strings, cookies, names or journal text.

```bash
dc logs -f api                                     # live
dc logs --since 1h api | grep '"level":"error"'    # errors in the last hour
dc logs --since 1h api | grep '"level":"warn"'     # 4xx and slow requests (> 5 s)
dc logs ai | tail -50                              # AI service (Groq limits show up here)
dc logs caddy | tail -50                           # HTTPS / certificates
```
Settings:

- `LOG_FORMAT=json|text`: by default JSON in production, text in development.
- `LOG_REQUESTS=off`: turns off the per-request lines.

Docker keeps logs on disk. To stop them filling the disk, add this to `/etc/docker/daemon.json`, then restart Docker:
```json
{ "log-driver": "json-file", "log-opts": { "max-size": "20m", "max-file": "5" } }
```

## 4. Error reports with Sentry (optional)
1. Make a free project at sentry.io (platform: Node.js) and copy its DSN.
2. Put `SENTRY_DSN=...` in `.env`, then run `dc up -d api`.

Only server errors (HTTP 500) are sent. Before anything leaves the server, the request is cut down to its method and route shape. No body, cookies, headers, user, names or journal text is sent. With `SENTRY_DSN` empty, nothing is sent at all.

## 5. Weekly checks (5 minutes)
- [ ] `tail backups/backup.log`: a backup every night, with no `FAILED` lines.
- [ ] `df -h`: disk under 80 % full.
- [ ] Uptime Kuma: no unexpected downtime.
- [ ] `dc logs --since 7d api | grep -c '"level":"error"'`: about 0. If not, look at the errors.
- [ ] Groq console: daily limits not used up (otherwise AI answers fall back to the simpler versions).
- [ ] Counsellor dashboard: no crisis alerts left "New" (the system also reminds counsellors after 24 hours).
