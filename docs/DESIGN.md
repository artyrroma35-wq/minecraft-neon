# Design & UI Conventions

Source of truth for visual tokens, typography, surfaces, and interaction rules across the game shell (`index.html`, `css/style.css`) and technical documentation (`docs/`).

## 1. Game Shell (`index.html` + `css/style.css`)

- **Palette & Materials:** Grounded Minecraft stone and dark-slate HUD tokens (`#121417` backdrop, `#6d6f74` beveled stone controls, `#c6c6c6` classic inventory panels, `rgba(15, 17, 21, 0.78)` translucent HUD bars). Reserve `#3d8b37` emerald green for the single primary action per screen (`Play Survival`, `Create & Play`, `Back to Game`, active tabs). Avoid outer neon glow halos, rounded SaaS pill containers (`border-radius: 999px`), and one-sided accent borders.
- **Typography:** System UI sans (`--font-ui`) for crisp English and Cyrillic labels without network blocking in offline PWA / Android APK builds; tabular monospace (`--font-mono`, `font-variant-numeric: tabular-nums`) for F3 debug, coordinates, room codes, settings readouts, and splash text.
- **Layout & Viewport:** Canvas uses `100dvh`; touch HUD respects `env(safe-area-inset-*)` and compact landscape `@media (max-height: 520px)` rules. Every `<img>` declares explicit `width` and `height`.
- **Accessibility & Motion:** Visible `:focus-visible` outlines (`2px solid #f4d35e`) on all interactive controls, `0ms` state switching on inventory/hotbar slots, tactile `80–110ms` button feedback, and `@media (prefers-reduced-motion: reduce)` disabling splash bounce and enchant glint animations.

## 2. Technical Reference (`docs/index.html` + `docs/hub.css`)

- **Palette:** Dark charcoal ground (`#111315`, `#171a1d` elevated, `#1e2226` raised) and warm stone-paper light mode (`#f4f3ef`, `#ffffff` elevated), paired with moss-emerald primary accent (`#3d9a4a` dark / `#287a35` light) and muted iron-blue / copper semantic tags.
- **Structure:** Compact `<dl class="spec-bar">` header metrics, hairline-separated tables (`data-table`, `parity-table`, benchmark table), sharp `4px–6px` corners, and `0ms` tab transitions synchronized to `?tab=...` query parameters.
- **Mobile Hygiene:** Every topbar action button includes an SVG icon so icon-only compact mode (`<= 520px`) never renders blank buttons.
