# Enterprise Data Reconciliation Grid — Top-to-Bottom Architecture & Concept Guide

This guide explains every file, layer, and technology used inside `enterprise-data-reconciliation-grid` (Angular 20, Standalone, Zoneless).

---

## 1. Top-to-Bottom Execution & Data Flow

1. **HTML Entry (`src/index.html`)** loads `<app-root></app-root>`.
2. **Bootstrap (`src/main.ts`)** calls `bootstrapApplication(App, appConfig)`.
3. **App Config (`src/app/app.config.ts`)** enables:
   - `provideZonelessChangeDetection()` (no `zone.js` monkey-patching of browser APIs)
   - `provideBrowserGlobalErrorListeners()`
   - `provideRouter(routes)`
4. **Routing (`src/app/app.routes.ts`)** lazy-loads `ReconciliationWorkspaceComponent` on path `''` using dynamic `import(...)`.
5. **Root Shell (`src/app/app.ts` & `src/app/app.html`)** renders `<main class="app-shell"><router-outlet /></main>` with `ChangeDetectionStrategy.OnPush`.
6. **Smart Workspace (`reconciliation-workspace.component.ts`)**:
   - Builds a typed reactive form (`NonNullableFormBuilder`) with `searchQuery`, `status`, and `minVariance`.
   - Bridges `filterForm.valueChanges` (RxJS Observable) into a Signal via `toSignal(...)` after `map`, `startWith`, `debounceTime(250)`, and `distinctUntilChanged`.
   - Uses `effect(...)` to push debounced filter criteria into `ReconciliationStoreService`.
7. **Signal Store (`reconciliation-store.service.ts`)**:
   - Computes `filteredRecords`, `totalVarianceAmount`, `statusCounts`, `selectedRecordId` (`linkedSignal`), and `selectedRecord`.
8. **Custom Form Control (`status-filter-pills.component.ts`)**:
   - Connects the pill buttons to `formControlName="status"` via `ControlValueAccessor` backed by internal Signals (`selectedValue`, `isDisabled`).
9. **Deferred Analytics (`variance-summary-panel.component.ts`)**:
   - Split into its own lazy bundle chunk via `@defer (on interaction)` and loaded only when the user clicks or focuses the placeholder button.

---

## 2. File-by-File Purpose & Importance

### Root Configuration Files
| File | Why It Exists |
| --- | --- |
| `package.json` | Declares Angular 20 (`^20.3.0`), RxJS (`~7.8.0`), TypeScript (`~5.9.2`), Karma/Jasmine dev tools, and npm scripts (`start`, `build`, `test`). `zone.js` is intentionally omitted. |
| `angular.json` | Configures `@angular/build:application` (esbuild bundler) and `@angular/build:karma`, sets component SCSS size budgets (`4 kB` warning), and leaves `polyfills: []` empty for true zoneless execution. |
| `tsconfig.json` | Enables strict TypeScript (`strict`, `noImplicitOverride`, `noImplicitReturns`, `noPropertyAccessFromIndexSignature`) and strict Angular template type checking (`strictTemplates`). |
| `tsconfig.app.json` | Extends `tsconfig.json` for application compilation (`src/main.ts`). |
| `tsconfig.spec.json` | Extends `tsconfig.json` for Jasmine unit test compilation (`*.spec.ts` + `"types": ["jasmine"]`). |

### Application Shell (`src/app/`)
| File | Why It Exists |
| --- | --- |
| `src/index.html` | Single-page application host HTML document containing `<app-root></app-root>`. |
| `src/main.ts` | Standalone bootstrap entrypoint calling `bootstrapApplication(App, appConfig)`. |
| `src/styles.scss` | Global reset (`box-sizing: border-box`), typography, page background, and shared `.status-pill` badge styles (also keeps component styles under the 4 kB budget). |
| `src/app/app.config.ts` | Registers root providers: `provideZonelessChangeDetection()`, `provideRouter(routes)`, and global error listeners. |
| `src/app/app.routes.ts` | Maps the root route `''` to lazy-load `ReconciliationWorkspaceComponent` (`loadComponent`). |
| `src/app/app.ts` / `app.html` | Minimal `OnPush` root component wrapping `<router-outlet />` in semantic `<main>`. |
| `src/app/app.spec.ts` | Verifies `App` bootstraps cleanly in zoneless mode and `globalThis.Zone` is `undefined`. |

### Reconciliation Feature Slice (`src/app/features/reconciliation/`)
| File | Why It Exists |
| --- | --- |
| `models/reconciliation.model.ts` | Domain types (`MatchStatus`, `RecordMatchStatus`, `ReconciliationRecord`, `ReconciliationFieldDiff`, `ReconciliationFilterCriteria`), `MATCH_STATUS_OPTIONS` constant, and shared `computeAbsoluteVariance()` helper. |
| `services/reconciliation-store.service.ts` | Signal-based feature state store holding source records, filter criteria, `computed()` projections (`filteredRecords`, `totalVarianceAmount`, `statusCounts`, `selectedRecord`), and `linkedSignal` (`selectedRecordId`). |
| `components/status-filter-pills/status-filter-pills.component.ts` | Reusable `ControlValueAccessor` pill selector using internal `signal()` state so Reactive Forms updates render in zoneless `OnPush` mode without `cdr.markForCheck()`. |
| `components/variance-summary-panel/variance-summary-panel.component.ts` | Presentational analytics component computing status breakdown, ledger category exposure, average variance, and top discrepancies from signal `input()` properties. |
| `reconciliation-workspace.component.ts` | Feature container coordinating the typed Reactive Form, RxJS-to-Signal bridge, KPI strip, comparison table, side-by-side field diff inspector, and `@defer (on interaction)` analytics slot. |
| `services/reconciliation-store.service.spec.ts` | Zoneless unit tests verifying filter recalculation, `linkedSignal` selection preservation/reset, `StatusFilterPillsComponent` CVA DOM/event propagation, and `@defer` placeholder rendering. |

---

## 3. Concepts Used Across Every Layer

### UI / UX & Accessibility Layer
- **Master–Detail Split Workspace**: Comparison ledger table on the left/top paired with a field-level diff inspector on the right/bottom.
- **KPI Strip**: High-visibility cards for Filtered Rows, Total Variance, Mismatches in View, and Active Inspection ID.
- **Accessible Controls**:
  - `role="radiogroup"`, `role="radio"`, and `[attr.aria-checked]` on `StatusFilterPillsComponent`.
  - `[attr.aria-selected]`, `tabindex="0"`, `(keydown.enter)`, and `(keydown.space)` on table rows for full keyboard navigation.
  - `role="status"` and `aria-live="polite"` on the `@defer` `@loading` indicator.
  - `tabular-nums` alignment so currency columns line up cleanly.

### HTML & Angular Template Layer
- **Semantic HTML5**: `<main>`, `<header>`, `<section>`, `<aside>`, `<table>`, `<thead>`, `<tbody>`, `<th scope="col">`, `<form>`, `<label for=...>`.
- **Modern Angular Control Flow**:
  - `@for (record of store.filteredRecords(); track record.id)` for keyed DOM reconciliation.
  - `@if (...) { ... } @else { ... }` for conditional empty/inspector states.
  - `@let isSelected = ...;` and `@let variance = ...;` for template-local derived values.
- **Incremental Hydration / Lazy Template Loading (`@defer`)**:
  - `@defer (on interaction)` defers downloading and instantiating `VarianceSummaryPanelComponent` until the user clicks or focuses the `@placeholder` button, showing `@loading (minimum 150ms)` in between.
- **Built-in Pipes**: `CurrencyPipe` and `DecimalPipe` imported directly into standalone components.
- **HTML Entity Escaping**: `&#64;defer` in template prose so the Angular template parser does not treat `@` as a control-flow block.

### SCSS / Styling Layer
- **Component-Scoped Styles + Global Utility Styles**: Keeps layout rules encapsulated per component while sharing `.status-pill` in `src/styles.scss` to stay within the `4 kB` per-component style budget.
- **CSS Grid & Flexbox**: Responsive two-column split (`grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr)`) collapsing to single column at `@media (max-width: 980px)`.
- **CSS Custom Properties**: Fallback-enabled tokens (`var(--border-subtle, #cbd5e1)`, `var(--surface-card, #ffffff)`).
- **Fluid Typography & Attribute Selectors**: `clamp(1.35rem, 2.2vw, 1.85rem)` and `[data-status='MISMATCH']` attribute-driven status coloring.

### Angular 20 Layer
- **Zoneless Change Detection**: `provideZonelessChangeDetection()` schedules view updates directly from Signals, DOM events, and `async`/form notifications without `zone.js`.
- **Standalone Components & `OnPush`**: Zero `NgModule` boilerplate; every component uses `ChangeDetectionStrategy.OnPush`.
- **Signals Reactivity Graph**:
  - `signal()`: Mutable state (`_records`, `_filterCriteria`, `selectedValue`, `isDisabled`).
  - `computed()`: Memoized derived state (`filteredRecords`, `totalVarianceAmount`, `statusBreakdown`, `categorySummaries`, `topDiscrepancies`).
  - `linkedSignal()`: Writable Signal derived from `filteredRecords` that preserves a valid selection across filter changes and resets to the first `'MISMATCH'` (or `null`) when filtered out.
  - `effect()`: Side-effect syncing debounced form criteria into `ReconciliationStoreService`.
  - `input()`: Signal-based component inputs (`records`, `totalVariance`, `counts`).
- **Custom `ControlValueAccessor`**: Bridges custom UI pills into Angular Reactive Forms via `NG_VALUE_ACCESSOR` + `forwardRef`.
- **Typed Reactive Forms**: `NonNullableFormBuilder` ensures `.getRawValue()` returns non-nullable typed `ReconciliationFilterCriteria`.
- **Zoneless Testing**: `TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] })` paired with `await fixture.whenStable()`.

### TypeScript Layer
- **Strict Type Safety**: Union types (`MatchStatus`), utility type `Exclude<MatchStatus, 'ALL'>`, `Pick<ReconciliationRecord, 'sourceAmount' | 'targetAmount'>`, `readonly` properties and arrays, `as const` assertions, and explicit generic parameters (`linkedSignal<readonly ReconciliationRecord[], string | null>`, `Map<string, ...>`).

### JavaScript (ES6+) Layer
- Immutable array pipelines (`filter`, `map`, `reduce`, `some`, `find`, `slice`, `sort`), `Map` grouping + `Array.from`, nullish coalescing (`??`), optional chaining (`?.`), `Number.isFinite`, and `Math.round(Math.abs(...) * 100) / 100` rounding to prevent floating-point currency drift.

### RxJS & Interop Layer
- `filterForm.valueChanges` piped through:
  - `map(() => this.filterForm.getRawValue())` (normalizes typed partial emission to full criteria)
  - `startWith(this.filterForm.getRawValue())` (seeds initial emission)
  - `debounceTime(250)` (prevents excessive recalculation while typing)
  - `distinctUntilChanged(areFiltersEqual)` (skips duplicate value emissions)
- `toSignal(..., { initialValue })` from `@angular/core/rxjs-interop` converts the RxJS stream into a Signal and auto-unsubscribes on component destroy.

### Build & Test Tooling
- **Angular CLI + `@angular/build:application`** (esbuild-based bundling and automatic code-splitting for `loadComponent` and `@defer`).
- **Jasmine + Karma (`ChromeHeadless`)** executing unit tests without `zone.js`.
