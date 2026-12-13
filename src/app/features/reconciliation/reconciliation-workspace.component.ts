import { CurrencyPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, map, startWith } from 'rxjs';
import { StatusFilterPillsComponent } from './components/status-filter-pills/status-filter-pills.component';
import { VarianceSummaryPanelComponent } from './components/variance-summary-panel/variance-summary-panel.component';
import {
  MatchStatus,
  ReconciliationFilterCriteria,
  computeAbsoluteVariance,
} from './models/reconciliation.model';
import { ReconciliationStoreService } from './services/reconciliation-store.service';

function areFiltersEqual(
  prev: ReconciliationFilterCriteria,
  curr: ReconciliationFilterCriteria
): boolean {
  return (
    prev.searchQuery === curr.searchQuery &&
    prev.status === curr.status &&
    prev.minVariance === curr.minVariance
  );
}

@Component({
  selector: 'app-reconciliation-workspace',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    StatusFilterPillsComponent,
    VarianceSummaryPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="workspace">
      <header class="workspace__header">
        <div class="workspace__intro">
          <span class="workspace__tag">Angular 20 · Zoneless · Signals + RxJS Interop</span>
          <h1 class="workspace__title">Enterprise Data Reconciliation Grid</h1>
          <p class="workspace__subtitle">
            Inspect ledger discrepancies, filter by status and variance threshold, and review
            side-by-side field diffs without Zone.js.
          </p>
        </div>

        <div class="kpi-strip" aria-label="Reconciliation summary metrics">
          <div class="kpi-card">
            <span class="kpi-card__label">Filtered Rows</span>
            <strong class="kpi-card__value">{{ store.filteredRecords().length }}</strong>
          </div>
          <div class="kpi-card">
            <span class="kpi-card__label">Total Variance</span>
            <strong class="kpi-card__value kpi-card__value--alert">
              {{ store.totalVarianceAmount() | currency: 'USD' : 'symbol' : '1.2-2' }}
            </strong>
          </div>
          <div class="kpi-card">
            <span class="kpi-card__label">Mismatches in View</span>
            <strong class="kpi-card__value">{{ filteredMismatchCount() }}</strong>
          </div>
          <div class="kpi-card">
            <span class="kpi-card__label">Active Inspection</span>
            <strong class="kpi-card__value">{{ store.selectedRecordId() ?? 'None' }}</strong>
          </div>
        </div>
      </header>

      <section class="filters-bar" aria-label="Reconciliation filters">
        <form [formGroup]="filterForm" class="filters-form">
          <div class="filter-field filter-field--search">
            <label for="recon-search" class="filter-field__label">Search Reference / Entity</label>
            <input
              id="recon-search"
              type="search"
              formControlName="searchQuery"
              placeholder="e.g. INV-2026, Apex, Freight..."
              class="filter-input"
            />
          </div>

          <div class="filter-field filter-field--status">
            <span class="filter-field__label">Reconciliation Status</span>
            <app-status-filter-pills
              formControlName="status"
              [counts]="store.statusCounts()"
            />
          </div>

          <div class="filter-field filter-field--variance">
            <label for="recon-min-variance" class="filter-field__label">Min Variance (USD)</label>
            <input
              id="recon-min-variance"
              type="number"
              min="0"
              step="50"
              formControlName="minVariance"
              class="filter-input filter-input--number"
            />
          </div>

          <div class="filter-actions">
            <button type="button" class="btn-reset" (click)="resetFilters()">Reset</button>
          </div>
        </form>
      </section>

      <div class="workspace__split">
        <section class="grid-card" aria-label="Reconciliation records">
          <div class="grid-card__header">
            <h2 class="section-title">Ledger Comparison Grid</h2>
            <span class="section-meta">
              Showing {{ store.filteredRecords().length }} of {{ store.records().length }} records
            </span>
          </div>

          @if (store.filteredRecords().length === 0) {
            <div class="empty-state">
              <p class="empty-state__title">No reconciliation records match these filters.</p>
              <button type="button" class="btn-reset" (click)="resetFilters()">
                Clear active filters
              </button>
            </div>
          } @else {
            <div class="table-scroll">
              <table class="recon-table">
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col">Counterparty / Category</th>
                    <th scope="col" class="num">Source</th>
                    <th scope="col" class="num">Target</th>
                    <th scope="col" class="num">Variance</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (record of store.filteredRecords(); track record.id) {
                    @let isSelected = store.selectedRecordId() === record.id;
                    @let variance = getVariance(record);
                    <tr
                      class="recon-row"
                      [class.recon-row--selected]="isSelected"
                      [attr.aria-selected]="isSelected"
                      tabindex="0"
                      (click)="store.selectRecord(record.id)"
                      (keydown.enter)="store.selectRecord(record.id)"
                      (keydown.space)="$event.preventDefault(); store.selectRecord(record.id)"
                    >
                      <td>
                        <div class="cell-primary">{{ record.referenceCode }}</div>
                        <div class="cell-secondary">{{ record.id }}</div>
                      </td>
                      <td>
                        <div class="cell-primary">{{ record.entityName }}</div>
                        <div class="cell-secondary">{{ record.category }}</div>
                      </td>
                      <td class="num tabular">
                        @if (record.sourceAmount !== null) {
                          {{ record.sourceAmount | currency: record.currency : 'symbol' : '1.2-2' }}
                        } @else {
                          <span class="missing-val">—</span>
                        }
                      </td>
                      <td class="num tabular">
                        @if (record.targetAmount !== null) {
                          {{ record.targetAmount | currency: record.currency : 'symbol' : '1.2-2' }}
                        } @else {
                          <span class="missing-val">—</span>
                        }
                      </td>
                      <td class="num tabular">
                        <span [class.variance-nonzero]="variance > 0">
                          {{ variance | currency: record.currency : 'symbol' : '1.2-2' }}
                        </span>
                      </td>
                      <td>
                        <span class="status-pill" [attr.data-status]="record.status">
                          {{ record.status }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <aside class="inspector-card" aria-label="Side-by-side record diff inspector">
          @if (store.selectedRecord(); as active) {
            <div class="inspector-card__header">
              <div>
                <span class="inspector-card__eyebrow">Selected Record · {{ active.id }}</span>
                <h2 class="section-title">{{ active.referenceCode }}</h2>
                <p class="inspector-card__entity">{{ active.entityName }}</p>
              </div>
              <span class="status-pill" [attr.data-status]="active.status">
                {{ active.status }}
              </span>
            </div>

            <div class="diff-table" role="region" aria-label="Field-level differences">
              <div class="diff-table__head">
                <span>Field</span>
                <span>Source Ledger</span>
                <span>Target System</span>
              </div>
              @for (diff of active.diffs; track diff.field) {
                <div class="diff-row" [class.diff-row--changed]="diff.isDifferent">
                  <span class="diff-row__label">{{ diff.label }}</span>
                  <span class="diff-row__val">{{ diff.sourceValue }}</span>
                  <span class="diff-row__val">{{ diff.targetValue }}</span>
                </div>
              }
            </div>
          } @else {
            <div class="empty-state">
              <p class="empty-state__title">No record selected</p>
              <p class="empty-state__sub">
                Select a row in the comparison grid or widen your filters to inspect diffs.
              </p>
            </div>
          }
        </aside>
      </div>

      <section class="analytics-slot" aria-label="Deferred variance summary">
        @defer (on interaction) {
          <app-variance-summary-panel
            [records]="store.filteredRecords()"
            [totalVariance]="store.totalVarianceAmount()"
          />
        } @placeholder {
          <button type="button" class="defer-trigger">
            <span class="defer-trigger__title">Load Variance Summary Analytics</span>
            <span class="defer-trigger__meta">
              Click or focus to render category &amp; exception breakdown for
              {{ store.filteredRecords().length }} records
            </span>
          </button>
        } @loading (minimum 150ms) {
          <div class="defer-loading" role="status" aria-live="polite">
            Hydrating deferred variance analytics…
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    .workspace {
      max-width: 1360px;
      margin: 0 auto;
      padding: 1.5rem 1.25rem 2.5rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .workspace__header,
    .grid-card__header,
    .inspector-card__header {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
    }

    .workspace__header {
      flex-wrap: wrap;
      align-items: flex-end;
    }

    .grid-card__header,
    .inspector-card__header {
      align-items: flex-start;
      padding: 1rem 1.15rem;
      border-bottom: 1px solid #e2e8f0;
    }

    .workspace__tag {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      background: #dbeafe;
      color: #1e40af;
      font-size: 0.72rem;
      font-weight: 700;
      margin-bottom: 0.45rem;
    }

    .workspace__title {
      margin: 0;
      font-size: clamp(1.35rem, 2.2vw, 1.85rem);
      font-weight: 800;
    }

    .workspace__subtitle {
      margin: 0.35rem 0 0;
      font-size: 0.9rem;
      color: #475569;
      max-width: 62ch;
    }

    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(120px, 1fr));
      gap: 0.75rem;
    }

    .kpi-card,
    .filters-bar,
    .grid-card,
    .inspector-card {
      background: #fff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      overflow: hidden;
    }

    .kpi-card {
      padding: 0.7rem 0.9rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .kpi-card__label,
    .filter-field__label,
    .section-meta {
      font-size: 0.75rem;
      font-weight: 600;
      color: #475569;
    }

    .kpi-card__value {
      font-size: 1.1rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .kpi-card__value--alert,
    .variance-nonzero {
      font-weight: 700;
      color: #b91c1c;
    }

    .filters-bar {
      padding: 1rem 1.15rem;
    }

    .filters-form {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 1rem 1.25rem;
    }

    .filter-field {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .filter-field--search {
      flex: 1 1 230px;
    }

    .filter-field--status {
      flex: 1 1 auto;
    }

    .filter-field--variance {
      flex: 0 1 160px;
    }

    .filter-input,
    .btn-reset {
      height: 2.35rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font: inherit;
    }

    .filter-input {
      padding: 0.35rem 0.75rem;
      background: #f8fafc;
      font-size: 0.875rem;
    }

    .filter-input:focus,
    .recon-row:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: -2px;
    }

    .filter-input--number,
    .tabular {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .btn-reset {
      padding: 0 0.95rem;
      background: #fff;
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }

    .btn-reset:hover,
    .recon-row:hover {
      background: #f8fafc;
    }

    .workspace__split {
      display: grid;
      grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr);
      gap: 1.25rem;
      align-items: start;
    }

    .section-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
    }

    .table-scroll {
      overflow-x: auto;
    }

    .recon-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.84rem;
    }

    .recon-table th,
    .diff-table__head {
      background: #f8fafc;
      color: #475569;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      border-bottom: 1px solid #e2e8f0;
    }

    .recon-table th {
      text-align: left;
      padding: 0.65rem 0.9rem;
    }

    .recon-table td {
      padding: 0.75rem 0.9rem;
      border-bottom: 1px solid #f1f5f9;
    }

    .recon-table .num {
      text-align: right;
    }

    .recon-row {
      cursor: pointer;
    }

    .recon-row--selected {
      background: #eff6ff;
    }

    .cell-primary,
    .diff-row__label {
      font-weight: 600;
    }

    .cell-secondary,
    .inspector-card__entity,
    .empty-state__sub,
    .defer-trigger__meta {
      font-size: 0.78rem;
      color: #475569;
    }

    .missing-val {
      color: #94a3b8;
    }

    .inspector-card__eyebrow {
      display: block;
      font-size: 0.72rem;
      font-weight: 700;
      color: #2563eb;
      margin-bottom: 0.2rem;
    }

    .inspector-card__entity {
      margin: 0.2rem 0 0;
    }

    .diff-table__head,
    .diff-row {
      display: grid;
      grid-template-columns: 1fr 1.1fr 1.1fr;
      gap: 0.65rem;
      padding: 0.65rem 1.15rem;
      font-size: 0.8rem;
    }

    .diff-row {
      border-bottom: 1px solid #f1f5f9;
    }

    .diff-row--changed {
      background: #fef2f2;
    }

    .diff-row__val {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 0.77rem;
      word-break: break-word;
    }

    .empty-state {
      padding: 2rem 1.25rem;
      text-align: center;
    }

    .empty-state__title,
    .defer-trigger__title {
      margin: 0 0 0.4rem;
      font-weight: 700;
    }

    .defer-trigger {
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      padding: 1rem 1.25rem;
      border: 2px dashed #94a3b8;
      border-radius: 12px;
      background: #f8fafc;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }

    .defer-trigger:hover {
      border-color: #2563eb;
      background: #eff6ff;
    }

    .defer-loading {
      padding: 1.25rem;
      border-radius: 12px;
      border: 1px solid #cbd5e1;
      background: #fff;
      font-size: 0.875rem;
      font-weight: 600;
    }

    @media (max-width: 980px) {
      .kpi-strip {
        grid-template-columns: repeat(2, minmax(120px, 1fr));
      }

      .workspace__split {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ReconciliationWorkspaceComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly store = inject(ReconciliationStoreService);

  protected readonly getVariance = computeAbsoluteVariance;

  protected readonly filterForm = this.fb.group({
    searchQuery: this.fb.control<string>(''),
    status: this.fb.control<MatchStatus>('ALL'),
    minVariance: this.fb.control<number>(0),
  });

  private readonly debouncedFilterCriteria = toSignal(
    this.filterForm.valueChanges.pipe(
      map(() => this.filterForm.getRawValue()),
      startWith(this.filterForm.getRawValue()),
      debounceTime(250),
      distinctUntilChanged(areFiltersEqual)
    ),
    { initialValue: this.filterForm.getRawValue() }
  );

  protected readonly filteredMismatchCount = computed(
    () =>
      this.store.filteredRecords().filter((record) => record.status === 'MISMATCH').length
  );

  constructor() {
    effect(() => {
      this.store.setFilterCriteria(this.debouncedFilterCriteria());
    });
  }

  protected resetFilters(): void {
    this.filterForm.reset({
      searchQuery: '',
      status: 'ALL',
      minVariance: 0,
    });
    this.store.resetFilter();
  }
}
