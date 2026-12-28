# Support & Troubleshooting

Need help running, playing, or contributing to **Minecraft Neon Edition**?

## Quick Checks

- **WebGL2 unavailable or black screen:** Ensure hardware acceleration is enabled in your browser and WebGL2 is supported (`webglreport.com`). Mobile Chrome and modern desktop browsers work out of the box.
- **Old version still loads after an update (PWA cache):** Open DevTools -> Application -> Storage -> Clear site data (or hard-refresh). Current cache keys are `mc-neon-shell-v11` and `mc-neon-media-v3`.
- **Audio silent on mobile:** Mobile browsers require one user gesture (tap) before unlocking Web Audio API playback. Tap the canvas or a button once after entering a world.
- **Multiplayer connection stalls on strict NAT:** The game tries WebRTC P2P DataChannels first and automatically falls back to Firebase RTDB relay. Check firewall rules and verify both players are on `0.4.5 pre-release`.
- **Local dev server returns 404 on `/docs`:** Use `npm run dev` (`tools/dev.mjs`), which redirects `/docs` -> `/docs/` cleanly and exposes `/__dev/health`.

## Where to Ask

| Topic | Channel |
| --- | --- |
| Questions, ideas, showcase screenshots | [GitHub Discussions](https://github.com/artyrroma35-wq/minecraft-neon/discussions) |
| Gameplay or rendering bugs | [Bug Report Issue Form](https://github.com/artyrroma35-wq/minecraft-neon/issues/new?template=bug_report.yml) |
| FPS drops, GC stalls, meshing perf | [Performance Report Issue Form](https://github.com/artyrroma35-wq/minecraft-neon/issues/new?template=performance_report.yml) |
| New feature requests | [Feature Request Issue Form](https://github.com/artyrroma35-wq/minecraft-neon/issues/new?template=feature_request.yml) |
| Security vulnerabilities | Follow [`SECURITY.md`](../SECURITY.md) (do not open public issues) |
