import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StatusFilterPillsComponent } from '../components/status-filter-pills/status-filter-pills.component';
import { MatchStatus, ReconciliationRecord } from '../models/reconciliation.model';
import { ReconciliationWorkspaceComponent } from '../reconciliation-workspace.component';
import { ReconciliationStoreService } from './reconciliation-store.service';

const FIXTURE_RECORDS: readonly ReconciliationRecord[] = [
  {
    id: 'REC-1',
    referenceCode: 'INV-100',
    entityName: 'Alpha Freight',
    category: 'Logistics',
    currency: 'USD',
    sourceAmount: 1000,
    targetAmount: 1000,
    status: 'MATCHED',
    updatedAt: '2026-12-12T08:00:00Z',
    diffs: [],
  },
  {
    id: 'REC-2',
    referenceCode: 'INV-200',
    entityName: 'Beta Components',
    category: 'Procurement',
    currency: 'USD',
    sourceAmount: 2500.5,
    targetAmount: 2250.25,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T08:10:00Z',
    diffs: [],
  },
  {
    id: 'REC-3',
    referenceCode: 'INV-300',
    entityName: 'Gamma Avionics',
    category: 'Logistics',
    currency: 'USD',
    sourceAmount: 5000,
    targetAmount: 4200,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T08:20:00Z',
    diffs: [],
  },
  {
    id: 'REC-4',
    referenceCode: 'CLM-400',
    entityName: 'Delta Fleet',
    category: 'Fleet',
    currency: 'USD',
    sourceAmount: null,
    targetAmount: 450,
    status: 'MISSING',
    updatedAt: '2026-12-12T08:30:00Z',
    diffs: [],
  },
];

describe('ReconciliationStoreService (Zoneless)', () => {
  let store: ReconciliationStoreService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    store = TestBed.inject(ReconciliationStoreService);
    store.setRecords(FIXTURE_RECORDS);
  });

  it('Test 1: updating filter criteria recalculates filteredRecords() and totalVarianceAmount()', () => {
    // Initial unfiltered totals: |1000-1000| + |2500.50-2250.25| + |5000-4200| + |0-450| = 1500.25
    expect(store.filteredRecords().length).toBe(4);
    expect(store.totalVarianceAmount()).toBe(1500.25);

    // Filter by MISMATCH status
    store.updateFilter({ status: 'MISMATCH' });
    expect(store.filteredRecords().map((r) => r.id)).toEqual(['REC-2', 'REC-3']);
    expect(store.totalVarianceAmount()).toBe(1050.25);

    // Add minimum variance threshold so only REC-3 (800) remains
    store.updateFilter({ minVariance: 500 });
    expect(store.filteredRecords().map((r) => r.id)).toEqual(['REC-3']);
    expect(store.totalVarianceAmount()).toBe(800);

    // Filter by search query matching Logistics across ALL statuses
    store.setFilterCriteria({
      searchQuery: 'logistics',
      status: 'ALL',
      minVariance: 0,
    });
    expect(store.filteredRecords().map((r) => r.id)).toEqual(['REC-1', 'REC-3']);
    expect(store.totalVarianceAmount()).toBe(800);
  });

  it('Test 2: selectedRecordId preserves selection when active row still matches, and resets when filtered out', () => {
    // Initial fallback picks the first MISMATCH record
    expect(store.selectedRecordId()).toBe('REC-2');

    // Explicitly inspect a MATCHED record
    store.selectRecord('REC-1');
    expect(store.selectedRecordId()).toBe('REC-1');

    // Narrow filter while REC-1 remains in filteredRecords() -> selection is preserved
    store.updateFilter({ searchQuery: 'logistics' });
    expect(store.filteredRecords().map((r) => r.id)).toEqual(['REC-1', 'REC-3']);
    expect(store.selectedRecordId()).toBe('REC-1');

    // Apply variance filter that excludes REC-1 (variance 0) -> falls back to first MISMATCH in filteredRecords()
    store.updateFilter({ minVariance: 100 });
    expect(store.filteredRecords().map((r) => r.id)).toEqual(['REC-3']);
    expect(store.selectedRecordId()).toBe('REC-3');

    // Apply query that yields an empty slice -> falls back to null
    store.updateFilter({ searchQuery: 'non-existent-entity' });
    expect(store.filteredRecords().length).toBe(0);
    expect(store.selectedRecordId()).toBeNull();
  });
});

describe('StatusFilterPillsComponent (Zoneless)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusFilterPillsComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('Test 3: propagates writeValue() to the DOM and emits onChange on click', async () => {
    const fixture = TestBed.createComponent(StatusFilterPillsComponent);
    const component = fixture.componentInstance;

    const emittedValues: MatchStatus[] = [];
    let touchedCount = 0;
    component.registerOnChange((value) => emittedValues.push(value));
    component.registerOnTouched(() => {
      touchedCount += 1;
    });

    // Propagate writeValue('MISMATCH') into DOM without cdr.markForCheck()
    component.writeValue('MISMATCH');
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    const mismatchBtn = root.querySelector('button[data-status="MISMATCH"]') as HTMLButtonElement;
    const allBtn = root.querySelector('button[data-status="ALL"]') as HTMLButtonElement;
    const missingBtn = root.querySelector('button[data-status="MISSING"]') as HTMLButtonElement;

    expect(mismatchBtn.getAttribute('aria-checked')).toBe('true');
    expect(mismatchBtn.classList).toContain('pill--active');
    expect(allBtn.getAttribute('aria-checked')).toBe('false');

    // Click MISSING pill and assert onChange + DOM update
    missingBtn.click();
    await fixture.whenStable();

    expect(emittedValues).toEqual(['MISSING']);
    expect(touchedCount).toBe(1);
    expect(missingBtn.getAttribute('aria-checked')).toBe('true');
    expect(mismatchBtn.getAttribute('aria-checked')).toBe('false');

    // Disabled state blocks clicks
    component.setDisabledState(true);
    await fixture.whenStable();
    expect(allBtn.disabled).toBeTrue();
    allBtn.click();
    await fixture.whenStable();
    expect(emittedValues).toEqual(['MISSING']);
  });
});

describe('ReconciliationWorkspaceComponent (Zoneless)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReconciliationWorkspaceComponent],
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('renders in zoneless mode with @defer placeholder and lazy chunk support', async () => {
    const store = TestBed.inject(ReconciliationStoreService);
    store.setRecords(FIXTURE_RECORDS);

    const fixture = TestBed.createComponent(ReconciliationWorkspaceComponent);
    await fixture.whenStable();

    const root = fixture.nativeElement as HTMLElement;
    expect((globalThis as { Zone?: unknown }).Zone).toBeUndefined();
    expect(root.querySelector('.defer-trigger')?.textContent).toContain(
      'Load Variance Summary Analytics'
    );
    expect(root.querySelectorAll('.recon-row').length).toBe(4);
  });
});
