# UI Overhaul Plan (Expo SDK 54 Safe Path)

## Current Baseline (Verified)
- Expo SDK: `~54.0.33`
- React Native: `0.81.5`
- React: `19.1.0`
- Router: `expo-router ~6.0.23`
- Already installed:
  - `react-native-reanimated ~4.1.1`
  - `react-native-gesture-handler ~2.28.0`
  - `react-native-safe-area-context ~5.6.0`
  - `@expo/vector-icons ^15.0.3`
  - `expo-splash-screen ~31.0.13`

## NativeWind Decision
- Use **NativeWind v4** for this app now.
- Why: Expo officially documents setup against NativeWind v4, which is the lower-risk path for Expo SDK 54.
- Do not migrate to NativeWind v5 yet unless you run a separate spike branch and validate build/runtime behavior first.

## Selected UI Stack
- Styling utility layer: `nativewind@^4`
- Component system: `react-native-paper@^5`
- Animations: keep existing `react-native-reanimated` and add `moti`
- Icons:
  - Continue `@expo/vector-icons` for broad icon sets
  - Use `react-native-paper` icon support where useful
- Splash and boot feel:
  - Keep `expo-splash-screen` plugin in `app.json`
  - Add short app-start choreography after auth/bootstrap checks
- Layout safety and gestures:
  - Keep `react-native-safe-area-context`
  - Keep `react-native-gesture-handler`

## Install Commands
Run from `mobile/`:

```bash
# 1) Core UI libs
npm install react-native-paper moti

# 2) NativeWind v4 + Tailwind
npm install nativewind@^4 tailwindcss@^3.4.17

# 3) Align with Expo-managed versions
npx expo install --fix
```

## Configuration Changes (No Screen Refactor Yet)
1. `babel.config.js`
- Add `nativewind/babel` plugin.
- Keep `react-native-reanimated/plugin` last in plugins.

2. `tailwind.config.js`
- Add `content` paths for `app/**/*` and `src/**/*`.
- Add design tokens (colors, spacing, radius, typography).

3. `global.css` (or existing global style entry)
- Add Tailwind directives (`@tailwind base/components/utilities`).

4. Root providers (`app/_layout.tsx`)
- Wrap app with `PaperProvider`.
- Keep safe-area/navigation structure unchanged.
- Add a shared Paper theme.

5. Splash behavior
- Keep existing plugin config.
- Add controlled hide flow (`preventAutoHideAsync` -> hide after bootstrap complete).

## Migration Order (Safe, Incremental)
1. Baseline lock
- Confirm all current flows work and create UI-overhaul branch.

2. Foundation setup
- Install libraries and configs (NativeWind + Paper providers).
- Verify app boots without rewriting screens.

3. Design system pass
- Define tokens and create reusable primitives (`AppCard`, `AppButton`, `AppInput`, `SectionHeader`, `EmptyState`).

4. Navigation shell refresh
- Update headers/tab bar/surfaces globally without changing routes.

5. Screen migration (one-by-one)
- Recommended order: `Dashboard` -> `Products` -> `NewSale` -> `SalesHistory` -> `Reports` -> remaining forms.

6. Motion polish
- Add purposeful transitions and list-entry animations.
- Keep Android low-end performance in mind.

7. Splash/startup polish
- Improve splash-to-app transition and first-render skeleton/loading states.

8. QA hardening
- Validate Android device + emulator, iOS simulator (if available), and web sanity.
- Check keyboard overlap, safe areas, and theme consistency.

## Risks and Mitigations
- Risk: NativeWind/Reanimated/Babel plugin conflicts.
- Mitigation: Apply config in small steps and keep Reanimated Babel plugin last.

- Risk: Moti compatibility drift.
- Mitigation: Start with simple transitions, pin versions, and avoid advanced layouts until validated.

- Risk: Inconsistent look from mixed styling.
- Mitigation: Use Paper for component structure and NativeWind for layout/utilities using shared tokens.

- Risk: Performance regressions on long lists.
- Mitigation: Optimize `FlatList`, memoize row components, and keep animations light.

- Risk: Splash hang during startup.
- Mitigation: Deterministic bootstrap sequence and fail-safe timeout before hiding splash.

## Practical Recommendation Summary
- Proceed with **NativeWind v4 + React Native Paper + existing Reanimated stack**.
- Avoid NativeWind v5 in the main branch for now.
- Migrate UI in small vertical slices to keep business flows stable.
