# Ambient TypeScript Declarations (`types/`)

## Overview

IDE-only ambient TypeScript declarations consumed by `jsconfig.json` to provide autocomplete and documentation hints for the zero-build ES module workspace without TypeScript compilation.

## Interface

- **`env.d.ts`**: `MCWorldCoord`, `MCBlockDef`, `MCItemDef`, `MCPerfStats`, `MCGameState`, `MCDebugAPI` (QA/debug hooks grouped across Telemetry, World/Camera, Gameplay/Mobs, Modals/Multiplayer), global `Window.__MC_GAME__?: MCDebugAPI` augmentation.
- **`vendor.d.ts`**: Ambient module shims for `'three'` (default + named exports), `'three/addons/*'` (`GLTFLoader`, `OrbitControls`), and `'simplex-noise'` (`createNoise2D`, `createNoise3D`, `createNoise4D`).

## Invariants

- Zero runtime effect; declarations are excluded from Firebase Hosting deploys (`firebase.json` ignores `types/**`).
- `MCDebugAPI` types only `hostOnline`, `joinOnline`, and `listServers` as `Promise<unknown>`; all other methods are typed synchronous.
- **Duplicate declaration noted**: `types/vendor.d.ts` declares `export const CanvasTexture: any;` twice (lines 36 and 91); all `'three'` and `'three/addons/*'` symbols are typed `any`.
- Note: `MCBlockDef.lightRgb` (camelCase) differs from `js/blocks.js` runtime property `lightRGB` (uppercase `RGB`).

## Side Effects

- None.

## Verification

- Run: `npm run doctor`
