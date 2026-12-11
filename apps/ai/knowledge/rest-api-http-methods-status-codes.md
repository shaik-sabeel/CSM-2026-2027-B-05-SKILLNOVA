---
title: REST API Design: HTTP Methods, Status Codes & Authentication
domain: Backend & Node.js Architecture
source: MDN Web Docs (HTTP) & RFC 9110
url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods
keywords: rest api http methods get post put patch delete idempotent status codes 200 201 400 401 403 404 500 jwt cookie authentication
---

# REST API Design: HTTP Methods, Status Codes & Authentication

## Resources and methods

REST models data as **resources** with URLs (`/students/42/roadmaps`).

| Method | Use | Idempotent |
|---|---|---|
| GET | read | yes |
| POST | create / action | no |
| PUT | replace whole resource | yes |
| PATCH | change part of a resource | not necessarily |
| DELETE | remove | yes |

Idempotent: doing it twice has the same effect as once.

## Status codes

- **2xx success**: 200 OK, 201 Created, 204 No Content.
- **4xx client error**: 400 Bad Request (invalid input), 401 Unauthorized (not logged in), 403 Forbidden (logged in, not allowed), 404 Not Found, 409 Conflict, 429 Too Many Requests.
- **5xx server error**: 500 Internal Server Error, 502 Bad Gateway, 503 Service Unavailable.

## Authentication

- **Session cookie** (httpOnly, Secure, SameSite): the browser sends it automatically; JavaScript cannot read it.
- **JWT**: signed token with claims (user id, expiry); verify the signature on every request; keep it short-lived.
- Always validate input on the server, rate-limit login, and never put secrets in URLs.

## Interview tip

Know the difference between 401 and 403, and between PUT and PATCH; they are asked often.
