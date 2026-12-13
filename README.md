# Enterprise Data Reconciliation Grid

A zoneless **Angular 20** proof-of-work feature slice demonstrating modern reactive state management, Signals–RxJS interoperability, custom `ControlValueAccessor` form controls, `@defer` incremental loading, and zoneless unit testing.

## Core Concepts Demonstrated

1. **Zoneless Change Detection (`provideZonelessChangeDetection`)**
   - Bootstraps without `zone.js` (`polyfills: []` in `angular.json`, `zone.js` removed from `package.json`).
   - All components use `ChangeDetectionStrategy.OnPush` and update directly via Signals and DOM events.
2. **Signal Store (`ReconciliationStoreService`)**
   - `filteredRecords = computed(...)` filters source ledger rows by search query, match status, and minimum variance threshold.
   - `totalVarianceAmount = computed(...)` sums absolute source-vs-target differences across `filteredRecords()`.
   - `selectedRecordId = linkedSignal(...)` preserves the currently inspected row if it remains in `filteredRecords()`, or automatically falls back to the first `'MISMATCH'` row (or `null` when empty).
3. **Typed Reactive Form + RxJS → Signal Bridge (`ReconciliationWorkspaceComponent`)**
   - Uses `NonNullableFormBuilder` (`searchQuery`, `status`, `minVariance`).
   - Pipes `filterForm.valueChanges` through `map`, `startWith`, `debounceTime(250)`, and `distinctUntilChanged` into `toSignal(...)`, then syncs criteria to the store via `effect(...)`.
4. **Custom `ControlValueAccessor` (`StatusFilterPillsComponent`)**
   - Implements `ControlValueAccessor` for `'ALL' | 'MATCHED' | 'MISMATCH' | 'MISSING'` using internal `signal()` state (`selectedValue`, `isDisabled`) with zero `ChangeDetectorRef.markForCheck()` calls.
5. **Deferred Analytics (`@defer (on interaction)`)**
   - Wraps `<app-variance-summary-panel>` in `@defer (on interaction)` with `@placeholder` and `@loading` blocks so the analytics chunk is fetched and rendered only when the user interacts with it.
6. **Zoneless Unit Testing (`reconciliation-store.service.spec.ts`)**
   - Configures `TestBed` with `provideZonelessChangeDetection()`, uses `await fixture.whenStable()`, and verifies `globalThis.Zone === undefined`.

---

## Key Files & Project Structure

```text
enterprise-data-reconciliation-grid/
├── angular.json                                        # Build & test config (polyfills: [] for zoneless)
├── package.json                                        # Angular 20 + RxJS 7.8 (no zone.js dependency)
├── ARCHITECTURE_AND_CONCEPT_GUIDE.md                   # Layer-by-layer deep dive (UI, HTML, SCSS, Angular, TS, RxJS)
└── src/
    ├── main.ts                                         # Standalone bootstrapApplication() entry point
    ├── styles.scss                                     # Global reset, typography, shared .status-pill styles
    └── app/
        ├── app.config.ts                               # Registers provideZonelessChangeDetection() and router
        ├── app.routes.ts                               # Lazy-loads ReconciliationWorkspaceComponent at ''
        ├── app.ts / app.html / app.spec.ts             # OnPush root shell (<router-outlet />) and zoneless spec
        └── features/reconciliation/
            ├── models/reconciliation.model.ts          # Domain types & computeAbsoluteVariance() helper
            ├── services/
            │   ├── reconciliation-store.service.ts     # Signal store (computed & linkedSignal state)
            │   └── reconciliation-store.service.spec.ts# Zoneless unit tests for store, CVA, and workspace
            ├── components/
            │   ├── status-filter-pills/
            │   │   └── status-filter-pills.component.ts# Signal-backed ControlValueAccessor pill selector
            │   └── variance-summary-panel/
            │       └── variance-summary-panel.component.ts # @defer-loaded variance & category breakdown
            └── reconciliation-workspace.component.ts   # Typed form, RxJS->Signal bridge, grid & diff inspector
```

---

## Prerequisites

- **Node.js**: `v20.19+` or `v22.12+` (verified with Node `v22.23.5`)
- **npm**: `10.x`

---

## Getting Started & Starting the Server

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the local development server**
   ```bash
   npm start
   ```
   *(Equivalent to `npx ng serve`.)*

3. **Open the app in your browser**
   Navigate to:
   ```text
   http://localhost:4200/
   ```

---

## How to Check & Verify Features in the Browser

Once `http://localhost:4200/` is open:

1. **Verify Zoneless Mode**
   - Open Browser DevTools → **Console** and run `window.Zone`. It evaluates to `undefined` because `zone.js` is completely excluded.
2. **Test RxJS Debounced Filtering → Signals**
   - Type a reference or entity (e.g., `Apex`, `Freight`, `INV-2026`) in **Search Reference / Entity** or increase **Min Variance (USD)**.
   - After the `250ms` debounce, **Filtered Rows**, **Total Variance**, **Mismatches in View**, and the comparison table update automatically.
3. **Test `ControlValueAccessor` Status Pills**
   - Click `All`, `Matched`, `Mismatch`, and `Missing` pills to filter the grid via the reactive form control.
4. **Test `linkedSignal` Selection Preservation & Fallback**
   - On initial load, **Active Inspection** automatically defaults to the first `MISMATCH` row (`REC-1002`).
   - Click a `MATCHED` row (such as `REC-1001`), then search for `Freight` or `Northstar`: `REC-1001` stays selected because it still matches the filter.
   - Click the `Mismatch` pill so `REC-1001` is filtered out: selection automatically resets to the first matching `MISMATCH` row (or `None` if no matches exist).
5. **Test `@defer (on interaction)` Lazy Analytics**
   - Open DevTools → **Network** tab (`JS` filter).
   - Click **Load Variance Summary Analytics** at the bottom of the workspace and verify that the `variance-summary-panel-component` chunk downloads on demand and renders the status distribution, category exposure, and highest-variance exceptions.

---

## Running Unit Tests & Production Build

- **Run unit tests (Karma + Jasmine in headless Chrome)**
  ```bash
  npx ng test --watch=false --browsers=ChromeHeadless
  ```
  *(Or run `npm test` for interactive watch mode.)*

- **Build production bundle**
  ```bash
  npm run build
  ```
  Outputs optimized bundles into `dist/enterprise-data-reconciliation-grid` with separate lazy chunks for `reconciliation-workspace-component` and `variance-summary-panel-component`.

---

## Further Reading

See [ARCHITECTURE_AND_CONCEPT_GUIDE.md](ARCHITECTURE_AND_CONCEPT_GUIDE.md) for a detailed top-to-bottom walkthrough across UI, HTML, SCSS, Angular, TypeScript, JavaScript, and RxJS layers.
