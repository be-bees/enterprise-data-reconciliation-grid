import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ReconciliationRecord,
  RecordMatchStatus,
  computeAbsoluteVariance,
} from '../../models/reconciliation.model';

interface CategoryVarianceSummary {
  readonly category: string;
  readonly recordCount: number;
  readonly exceptionCount: number;
  readonly totalVariance: number;
  readonly sharePercent: number;
}

interface StatusMetric {
  readonly status: RecordMatchStatus;
  readonly label: string;
  readonly count: number;
  readonly percent: number;
}

@Component({
  selector: 'app-variance-summary-panel',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" aria-label="Variance Summary Analytics">
      <header class="panel__header">
        <div>
          <span class="panel__eyebrow">Deferred Analytics Module (&#64;defer)</span>
          <h2 class="panel__title">Variance &amp; Exception Breakdown</h2>
        </div>
        <div class="panel__totals">
          <div class="metric-chip">
            <span class="metric-chip__label">Filtered Exposure</span>
            <strong class="metric-chip__value">
              {{ totalVariance() | currency: 'USD' : 'symbol' : '1.2-2' }}
            </strong>
          </div>
          <div class="metric-chip">
            <span class="metric-chip__label">Avg / Record</span>
            <strong class="metric-chip__value">
              {{ averageVariance() | currency: 'USD' : 'symbol' : '1.2-2' }}
            </strong>
          </div>
        </div>
      </header>

      @if (records().length === 0) {
        <p class="panel__empty">
          No records match the active filter criteria. Adjust filters to inspect category variance.
        </p>
      } @else {
        <div class="panel__grid">
          <article class="card">
            <h3 class="card__title">Status Distribution</h3>
            <ul class="status-list">
              @for (item of statusBreakdown(); track item.status) {
                <li class="status-list__item">
                  <div class="status-list__row">
                    <span class="status-badge" [attr.data-status]="item.status">
                      {{ item.label }}
                    </span>
                    <span class="status-list__numbers">
                      {{ item.count }} ({{ item.percent | number: '1.0-1' }}%)
                    </span>
                  </div>
                  <div class="bar-track" aria-hidden="true">
                    <div
                      class="bar-fill"
                      [attr.data-status]="item.status"
                      [style.width.%]="item.percent"
                    ></div>
                  </div>
                </li>
              }
            </ul>
          </article>

          <article class="card">
            <h3 class="card__title">Exposure by Ledger Category</h3>
            <ul class="category-list">
              @for (item of categorySummaries(); track item.category) {
                <li class="category-list__item">
                  <div class="category-list__meta">
                    <span class="category-list__name">{{ item.category }}</span>
                    <span class="category-list__sub">
                      {{ item.recordCount }} rows · {{ item.exceptionCount }} exceptions
                    </span>
                  </div>
                  <strong class="category-list__amount">
                    {{ item.totalVariance | currency: 'USD' : 'symbol' : '1.2-2' }}
                  </strong>
                </li>
              }
            </ul>
          </article>

          <article class="card">
            <h3 class="card__title">Highest-Variance Exceptions</h3>
            @if (topDiscrepancies().length === 0) {
              <p class="card__empty">Zero monetary variance in the current slice.</p>
            } @else {
              <ol class="top-list">
                @for (item of topDiscrepancies(); track item.record.id) {
                  <li class="top-list__item">
                    <div>
                      <div class="top-list__ref">
                        {{ item.record.referenceCode }} · {{ item.record.entityName }}
                      </div>
                      <div class="top-list__cat">{{ item.record.category }}</div>
                    </div>
                    <strong class="top-list__amount">
                      {{ item.variance | currency: item.record.currency : 'symbol' : '1.2-2' }}
                    </strong>
                  </li>
                }
              </ol>
            }
          </article>
        </div>
      }
    </section>
  `,
  styles: `
    .panel {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 1.25rem;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
    }

    .panel__header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      padding-bottom: 1rem;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 1rem;
    }

    .panel__eyebrow {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #2563eb;
      margin-bottom: 0.25rem;
    }

    .panel__title {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
    }

    .panel__totals {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .metric-chip {
      display: flex;
      flex-direction: column;
      padding: 0.45rem 0.75rem;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }

    .metric-chip__label {
      font-size: 0.7rem;
      color: #475569;
      font-weight: 600;
    }

    .metric-chip__value {
      font-size: 0.95rem;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .panel__empty,
    .card__empty {
      margin: 0;
      font-size: 0.875rem;
      color: #475569;
    }

    .panel__grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1rem;
    }

    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 0.95rem;
    }

    .card__title {
      margin: 0 0 0.75rem;
      font-size: 0.85rem;
      font-weight: 700;
      color: #1e293b;
    }

    .status-list,
    .category-list,
    .top-list {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .status-list__row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
      margin-bottom: 0.25rem;
    }

    .status-list__numbers {
      color: #334155;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .status-badge {
      display: inline-flex;
      padding: 0.12rem 0.5rem;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
    }

    .status-badge[data-status='MATCHED'] {
      background: #dcfce7;
      color: #166534;
    }

    .status-badge[data-status='MISMATCH'] {
      background: #fee2e2;
      color: #991b1b;
    }

    .status-badge[data-status='MISSING'] {
      background: #fef3c7;
      color: #92400e;
    }

    .bar-track {
      height: 6px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      border-radius: 999px;
    }

    .bar-fill[data-status='MATCHED'] {
      background: #16a34a;
    }

    .bar-fill[data-status='MISMATCH'] {
      background: #dc2626;
    }

    .bar-fill[data-status='MISSING'] {
      background: #d97706;
    }

    .category-list__item,
    .top-list__item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      padding-bottom: 0.5rem;
      border-bottom: 1px dashed #cbd5e1;
    }

    .category-list__item:last-child,
    .top-list__item:last-child {
      padding-bottom: 0;
      border-bottom: none;
    }

    .category-list__meta {
      display: flex;
      flex-direction: column;
    }

    .category-list__name,
    .top-list__ref {
      font-size: 0.8rem;
      font-weight: 600;
      color: #0f172a;
    }

    .category-list__sub,
    .top-list__cat {
      font-size: 0.72rem;
      color: #475569;
    }

    .category-list__amount,
    .top-list__amount {
      font-size: 0.82rem;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
      white-space: nowrap;
    }
  `,
})
export class VarianceSummaryPanelComponent {
  readonly records = input<readonly ReconciliationRecord[]>([]);
  readonly totalVariance = input<number>(0);

  protected readonly averageVariance = computed<number>(() => {
    const count = this.records().length;
    if (count === 0) {
      return 0;
    }
    return Math.round((this.totalVariance() / count) * 100) / 100;
  });

  protected readonly statusBreakdown = computed<readonly StatusMetric[]>(() => {
    const rows = this.records();
    const total = rows.length;
    const definitions: readonly { status: RecordMatchStatus; label: string }[] = [
      { status: 'MATCHED', label: 'Matched' },
      { status: 'MISMATCH', label: 'Mismatch' },
      { status: 'MISSING', label: 'Missing' },
    ];

    return definitions.map((def) => {
      const count = rows.filter((row) => row.status === def.status).length;
      const percent = total === 0 ? 0 : (count / total) * 100;
      return {
        status: def.status,
        label: def.label,
        count,
        percent,
      };
    });
  });

  protected readonly categorySummaries = computed<readonly CategoryVarianceSummary[]>(() => {
    const map = new Map<
      string,
      { recordCount: number; exceptionCount: number; totalVariance: number }
    >();

    for (const record of this.records()) {
      const existing = map.get(record.category) ?? {
        recordCount: 0,
        exceptionCount: 0,
        totalVariance: 0,
      };
      const variance = computeAbsoluteVariance(record);
      map.set(record.category, {
        recordCount: existing.recordCount + 1,
        exceptionCount: existing.exceptionCount + (record.status === 'MATCHED' ? 0 : 1),
        totalVariance: Math.round((existing.totalVariance + variance) * 100) / 100,
      });
    }

    const overall = this.totalVariance();
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        recordCount: stats.recordCount,
        exceptionCount: stats.exceptionCount,
        totalVariance: stats.totalVariance,
        sharePercent: overall === 0 ? 0 : (stats.totalVariance / overall) * 100,
      }))
      .sort((a, b) => b.totalVariance - a.totalVariance);
  });

  protected readonly topDiscrepancies = computed(() =>
    this.records()
      .map((record) => ({
        record,
        variance: computeAbsoluteVariance(record),
      }))
      .filter((entry) => entry.variance > 0)
      .sort((a, b) => b.variance - a.variance)
      .slice(0, 3)
  );
}
