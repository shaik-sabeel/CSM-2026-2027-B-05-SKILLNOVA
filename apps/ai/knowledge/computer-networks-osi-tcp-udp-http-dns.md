---
title: Computer Networks: OSI & TCP/IP Layers, TCP vs UDP, HTTP & DNS
domain: Operating Systems & Computer Networks
source: MDN Web Docs (HTTP) & IETF RFCs
url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
keywords: osi model tcp ip layers tcp udp http https tls dns ip address port three way handshake
---

# Computer Networks: OSI & TCP/IP Layers, TCP vs UDP, HTTP & DNS

## Layers

| OSI layer | TCP/IP model | Examples |
|---|---|---|
| 7 Application, 6 Presentation, 5 Session | Application | HTTP, DNS, SMTP, TLS |
| 4 Transport | Transport | TCP, UDP (ports) |
| 3 Network | Internet | IP, ICMP, routers |
| 2 Data link, 1 Physical | Link | Ethernet, Wi-Fi, switches |

## TCP vs UDP

- **TCP**: connection-oriented (3-way handshake SYN → SYN-ACK → ACK), reliable, ordered, flow and congestion control. Used for web, email, file transfer.
- **UDP**: connectionless, no delivery guarantee, low overhead and latency. Used for video calls, games, DNS queries.

## What happens when you type a URL

1. **DNS** turns the name into an IP address (browser cache → OS → resolver → root → TLD → authoritative server).
2. **TCP** connection to the server (port 443), then a **TLS** handshake for HTTPS.
3. The browser sends an **HTTP request** (`GET /index.html`); the server replies with a status code, headers and body.
4. The browser parses HTML, loads CSS/JS/images (more requests) and renders the page.

## HTTP basics

HTTP is stateless; cookies or tokens carry login state. HTTPS = HTTP over TLS (encryption + server identity via certificates).

## Interview tip

The "type a URL" question is a favourite: walk through DNS → TCP → TLS → HTTP → rendering in order.
