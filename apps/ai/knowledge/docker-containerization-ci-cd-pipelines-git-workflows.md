---
title: Docker Containerization, CI/CD Pipelines & Git Workflows
domain: DevOps, Git & Cloud
source: Git Official Reference Manual & Docker Engine Docs
url: https://git-scm.com/doc
keywords: docker container dockerfile kubernetes git gitflow rebase merge ci cd github actions deployment linux
---

# Docker Containerization, CI/CD Pipelines & Git Workflows

## Explanation

Docker enables lightweight OS-level virtualization by packaging an application and all its system dependencies into portable, immutable Container Images using Linux Namespaces and Cgroups. Unlike Virtual Machines which require a guest OS hypervisor, containers share the host kernel. In Git version control, Git Rebase rewrites commit history onto a new base branch to create a clean, linear commit log, whereas Git Merge creates a merge commit preserving historical branches. CI/CD pipelines automate testing, linting, building, and deployment upon every pull request.

## Complexity

Docker startup time: Milliseconds compared to minutes for standard Virtual Machines.

## Example

```bash
# Multi-Stage Production Dockerfile for Node.js / React Web App
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Minimalist Lightweight Production Image
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package*.json ./
RUN npm ci --only=production

EXPOSE 3000
CMD ["node", "server.js"]
```

## Interview tip

When asked: 'Git Merge vs Git Rebase?': Use Rebase to keep your feature branch up-to-date with main cleanly before creating a PR. Never rebase shared public branches, as rewriting commit hashes causes conflicts for collaborating team members.
