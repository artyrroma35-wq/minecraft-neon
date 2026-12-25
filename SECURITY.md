# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `0.3 pre-release` | Yes |
| `< 0.3 pre-release` | No (upgrade to latest release) |

## Reporting a Vulnerability

Please report security issues responsibly:

1. **Preferred:** Use GitHub **Security Advisories** ("Report a vulnerability") on
   `https://github.com/artyrroma35-wq/minecraft-neon/security/advisories/new`.
2. **Alternative:** Open a minimal GitHub Issue without posting exploit payloads,
   tokens, or private user data, and request a private channel with `@artyrroma35-wq`.

Include:
- Affected component (e.g. `database.rules.json`, `js/net.js`, `js/ui.js`, `sw.js`, `tools/dev.mjs`)
- Browser / OS version and reproduction steps
- Potential impact and any suggested remediation

We aim to acknowledge reports within **72 hours** and patch critical issues promptly.

## Firebase Web API Key & RTDB Security Model

- The Firebase Web API key inside `js/firebase-config.js` is **intentionally public**
  per [Firebase documentation](https://firebase.google.com/docs/projects/api-keys) —
  it identifies the Firebase project to client SDKs and does **not** grant admin access.
- Real access control and payload validation are enforced server-side by
  [`database.rules.json`](database.rules.json) (room schemas, player limits,
  field validation, and rate/size bounds).
- Administrative tokens, OAuth client secrets, private keys, and service account
  credentials are never stored in the repository.

## Automated Secret Scanning

`npm run audit` (`tools/audit.mjs`) scans all repository text files for common secret
patterns (GitHub PATs, PEM private keys, Google OAuth secrets, AWS access keys) on
every local preflight check.
