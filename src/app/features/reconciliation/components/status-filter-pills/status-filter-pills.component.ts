import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MATCH_STATUS_OPTIONS, MatchStatus } from '../../models/reconciliation.model';

@Component({
  selector: 'app-status-filter-pills',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => StatusFilterPillsComponent),
      multi: true,
    },
  ],
  template: `
    <div
      class="pill-group"
      role="radiogroup"
      aria-label="Filter reconciliation records by status"
      [class.pill-group--disabled]="isDisabled()"
    >
      @for (option of options; track option.value) {
        @let active = selectedValue() === option.value;
        <button
          type="button"
          class="pill"
          [class.pill--active]="active"
          [attr.data-status]="option.value"
          role="radio"
          [attr.aria-checked]="active"
          [disabled]="isDisabled()"
          (click)="selectStatus(option.value)"
        >
          <span class="pill__dot" aria-hidden="true"></span>
          <span class="pill__label">{{ option.label }}</span>
          @if (counts()[option.value] !== undefined) {
            <span class="pill__count">{{ counts()[option.value] }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: inline-block;
    }

    .pill-group {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .pill-group--disabled {
      opacity: 0.6;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.45rem 0.85rem;
      border-radius: 999px;
      border: 1px solid var(--border-subtle, #cbd5e1);
      background: var(--surface-card, #ffffff);
      color: var(--text-secondary, #334155);
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 1.2;
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease,
        color 140ms ease,
        box-shadow 140ms ease;
    }

    .pill:hover:not(:disabled) {
      border-color: #64748b;
      background: #f8fafc;
    }

    .pill:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }

    .pill:disabled {
      cursor: not-allowed;
    }

    .pill__dot {
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
      background: #94a3b8;
    }

    .pill[data-status='MATCHED'] .pill__dot {
      background: #16a34a;
    }

    .pill[data-status='MISMATCH'] .pill__dot {
      background: #dc2626;
    }

    .pill[data-status='MISSING'] .pill__dot {
      background: #d97706;
    }

    .pill--active {
      background: #0f172a;
      border-color: #0f172a;
      color: #ffffff;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.14);
    }

    .pill--active:hover:not(:disabled) {
      background: #1e293b;
      border-color: #1e293b;
    }

    .pill--active[data-status='MATCHED'] {
      background: #15803d;
      border-color: #15803d;
    }

    .pill--active[data-status='MISMATCH'] {
      background: #b91c1c;
      border-color: #b91c1c;
    }

    .pill--active[data-status='MISSING'] {
      background: #b45309;
      border-color: #b45309;
    }

    .pill--active .pill__dot {
      background: #ffffff;
    }

    .pill__count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 1.3rem;
      padding: 0.08rem 0.38rem;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.2);
      font-size: 0.72rem;
      font-variant-numeric: tabular-nums;
    }

    .pill--active .pill__count {
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
    }
  `,
})
export class StatusFilterPillsComponent implements ControlValueAccessor {
  readonly counts = input<Partial<Record<MatchStatus, number>>>({});

  protected readonly options = MATCH_STATUS_OPTIONS;
  readonly selectedValue = signal<MatchStatus>('ALL');
  readonly isDisabled = signal<boolean>(false);

  private onChange: (value: MatchStatus) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(value: MatchStatus | null): void {
    this.selectedValue.set(value ?? 'ALL');
  }

  registerOnChange(fn: (value: MatchStatus) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  selectStatus(status: MatchStatus): void {
    if (this.isDisabled()) {
      return;
    }
    this.selectedValue.set(status);
    this.onChange(status);
    this.onTouched();
  }
}
