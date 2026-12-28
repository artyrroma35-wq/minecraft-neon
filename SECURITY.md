# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `0.4.5 pre-release` | Yes |
| `< 0.4.5 pre-release` | No (upgrade to latest release) |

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
- Real schema validation is enforced server-side by
  [`database.rules.json`](database.rules.json) (room schemas, player limits,
  allowed `worldType` presets, and field length bounds).
- **Current limitation:** multiplayer demo rooms do **not** yet require Firebase
  Authentication, so room `meta` (including salted/hashed room passcodes) is
  client-readable and peer IDs are ephemeral. Do not reuse personal passwords
  for room codes.
- Administrative tokens, OAuth client secrets, private keys, and service account
  credentials are never stored in the repository.

## Automated Secret Scanning

`npm run audit` (`tools/audit.mjs`) scans tracked/deployable text files (excluding
`archives-vault/`, `node_modules/`, and binary assets) for common secret patterns
(GitHub PATs, PEM private keys, Google OAuth secrets, AWS access keys) on every
local preflight check.
