# Smoke GPT — Architecture Brief

Status: implementation specification only  
Target branch: `feature/smoke-gpt-lab`  
Base: `main` at `2b64a30bb571935a6f0aac9eaafd8eb498c3ae0c`

## Product goal

Add a selectable experimental smoke renderer called **Smoke GPT** to Breath AR. Keep the current renderer available as **Smoke Original** so the user can switch between them and compare the visual result in the same app.

The smoke effect remains the product's central visual identity. Do not turn this work into a medical measurement or diagnostic feature.

## Repository findings

- The current smoke engine is `src/breathSmoke.ts`, exporting `BreathSmoke`.
- It uses a 2D canvas, generated sprite canvases, and a particle simulation.
- It receives `BreathInput` containing the breathing phase, phase duration, face anchor points, mouth-open state, and exit mode.
- `src/useFaceTracking.ts` owns a `BreathSmoke` instance in `smokeRef`, creates it through `getSmoke()`, updates it in the animation loop, and draws it to the same canvas.
- The current renderer also supports the existing smoke theme and the Awan mode. Preserve these behaviors.
- `src/App.tsx` owns the main UI state and calls `useFaceTracking`.

## Non-negotiable safety rules

1. Do not edit or replace `src/breathSmoke.ts` as part of the first implementation.
2. Do not change the existing Smoke Original visual behavior.
3. Implement the experimental renderer in new file(s), initially `src/breathSmokeGPT.ts`.
4. Keep both renderers behind a small renderer-selection abstraction. Do not duplicate camera, MediaPipe, timer, or breathing-phase logic.
5. The same `BreathInput`, canvas dimensions, theme colors, and breathing phases must feed both renderers.
6. Switching renderer must clear/reset the inactive renderer safely and must not restart the camera or breathing timer.
7. Preserve the current Awan mode behavior. If Smoke GPT cannot support Awan without risk, keep Awan on Original and document that limitation rather than breaking it.
8. Do not add packages or large assets unless explicitly justified.
9. Do not merge this branch into `main` automatically.

## User experience

Add a compact selector in the session UI:
- Smoke Original (default)
- Smoke GPT (experimental)

Persist the selected renderer in localStorage with a new key, separate from existing technique/style preferences. If the saved value is invalid, fall back to Original.

The selector should:
- Be usable on mobile.
- Clearly label Smoke GPT as experimental.
- Change only the smoke renderer, not the breathing technique, camera, theme, or timer.
- Keep the current renderer selected if the user leaves and returns, if that matches the app's existing preference patterns.

## Rendering requirements for Smoke GPT

Aim for softer and more natural smoke than the existing sprite treatment, while keeping performance practical:
- layered wispy forms with varied scale and opacity;
- smooth, non-uniform drift and gentle turbulence;
- natural fade-in, dispersion, and fade-out;
- avoid obvious repeated identical particle motion;
- avoid excessive brightness, density, or visual clutter;
- stable behavior across inhale, hold, and exhale phases;
- deterministic timing based on `dt`, not frame-rate-dependent movement.

Do not claim the renderer measures actual airflow. It is a visual response synchronized to the guided breathing phases.

## Suggested implementation approach

1. Inspect all call sites and current lifecycle before coding.
2. Introduce a renderer type such as `SmokeRendererId = 'original' | 'gpt'`.
3. Keep a single input/update/draw loop in `useFaceTracking.ts`.
4. Instantiate and retain separate renderer instances in refs, or use a small adapter with the same `setTheme`, `clear`, `update`, and `draw` surface.
5. On selection change, clear both renderers and ensure only the selected renderer receives updates/draw calls.
6. Preserve existing theme changes and style changes for Original. Add equivalent theme handling to GPT only if it can be done without changing Original.
7. Add the selector to the appropriate existing session controls in `src/App.tsx`; avoid redesigning unrelated UI.

## Acceptance criteria

- Original is selected by default on a fresh install.
- Original output remains unchanged when Original is selected.
- GPT can be selected and rendered on the same camera canvas.
- Switching Original <-> GPT works during an active session without restarting camera/timer.
- Breathing phase synchronization remains correct.
- Existing Awan mode, themes, techniques, and camera lifecycle continue to work.
- `npm run lint` and `npm run build` pass.
- No unrelated files or product features are changed.
- Provide a concise report listing changed files, design choices, test results, and any known limitations.

## Workflow

Work only on `feature/smoke-gpt-lab`. Do not commit directly to `main`. Prefer small commits. Before any merge, request review of the diff against `main`.
