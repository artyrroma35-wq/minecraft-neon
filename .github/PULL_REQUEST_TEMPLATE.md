## Summary

Describe the change, motivation, and affected subsystems.

## Type of Change

- [ ] Bug fix
- [ ] New feature / Minecraft parity
- [ ] Performance optimization (0% quality degradation)
- [ ] Documentation / tooling / repository hygiene

## Verification Checklist

- [ ] `npm run preflight` passes (`tools/doctor.mjs` + `tools/audit.mjs`)
- [ ] `npm test` passes (`core`, `multiplayer`, `models`)
- [ ] Pure-JS modules remain free of `from 'three'` imports
- [ ] Verified desktop (`1280×720`) and mobile touch (`412×915`) HUD if UI/rendering changed
- [ ] `SHELL_CACHE` in `sw.js` bumped if app-shell behavior changed for players
- [ ] No `archives-vault/`, temporary artifacts, or secrets included
