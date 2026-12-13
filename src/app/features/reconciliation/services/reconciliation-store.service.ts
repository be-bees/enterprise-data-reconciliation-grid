import { Injectable, computed, linkedSignal, signal } from '@angular/core';
import {
  MatchStatus,
  ReconciliationFilterCriteria,
  ReconciliationRecord,
  computeAbsoluteVariance,
} from '../models/reconciliation.model';

const DEFAULT_FILTER_CRITERIA: ReconciliationFilterCriteria = {
  searchQuery: '',
  status: 'ALL',
  minVariance: 0,
};

export const INITIAL_RECONCILIATION_RECORDS: readonly ReconciliationRecord[] = [
  {
    id: 'REC-1001',
    referenceCode: 'INV-2026-0841',
    entityName: 'Northstar Logistics Corp',
    category: 'Freight Settlement',
    currency: 'USD',
    sourceAmount: 18450.0,
    targetAmount: 18450.0,
    status: 'MATCHED',
    updatedAt: '2026-12-12T08:15:00Z',
    diffs: [
      { field: 'invoiceNo', label: 'Invoice #', sourceValue: 'INV-2026-0841', targetValue: 'INV-2026-0841', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$18,450.00', targetValue: '$18,450.00', isDifferent: false },
      { field: 'costCenter', label: 'Cost Center', sourceValue: 'CC-410-FRT', targetValue: 'CC-410-FRT', isDifferent: false },
      { field: 'settlementTerm', label: 'Payment Terms', sourceValue: 'NET-30', targetValue: 'NET-30', isDifferent: false },
    ],
  },
  {
    id: 'REC-1002',
    referenceCode: 'INV-2026-0842',
    entityName: 'Meridian Industrial Components',
    category: 'Procurement Ledger',
    currency: 'USD',
    sourceAmount: 42600.5,
    targetAmount: 41350.0,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T08:42:00Z',
    diffs: [
      { field: 'invoiceNo', label: 'Invoice #', sourceValue: 'INV-2026-0842', targetValue: 'INV-2026-0842', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$42,600.50', targetValue: '$41,350.00', isDifferent: true },
      { field: 'taxCode', label: 'Tax Code', sourceValue: 'GST-18', targetValue: 'GST-12', isDifferent: true },
      { field: 'costCenter', label: 'Cost Center', sourceValue: 'CC-208-MFG', targetValue: 'CC-208-MFG', isDifferent: false },
    ],
  },
  {
    id: 'REC-1003',
    referenceCode: 'PO-2026-4419',
    entityName: 'Apex Precision Avionics',
    category: 'Supply Chain',
    currency: 'USD',
    sourceAmount: 96400.0,
    targetAmount: 81550.0,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T09:05:00Z',
    diffs: [
      { field: 'poNumber', label: 'PO Reference', sourceValue: 'PO-2026-4419', targetValue: 'PO-2026-4419', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$96,400.00', targetValue: '$81,550.00', isDifferent: true },
      { field: 'lineItems', label: 'Line Count', sourceValue: '14 lines', targetValue: '12 lines', isDifferent: true },
      { field: 'warehouse', label: 'Warehouse', sourceValue: 'BLR-HUB-01', targetValue: 'BLR-HUB-01', isDifferent: false },
    ],
  },
  {
    id: 'REC-1004',
    referenceCode: 'CLM-2026-1190',
    entityName: 'Vanguard Fleet Maintenance',
    category: 'Fleet Operations',
    currency: 'USD',
    sourceAmount: 7820.25,
    targetAmount: null,
    status: 'MISSING',
    updatedAt: '2026-12-12T09:18:00Z',
    diffs: [
      { field: 'claimId', label: 'Claim ID', sourceValue: 'CLM-2026-1190', targetValue: '— (Not Found)', isDifferent: true },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$7,820.25', targetValue: '—', isDifferent: true },
      { field: 'fleetUnit', label: 'Fleet Batch', sourceValue: 'FLT-SOUTH-09', targetValue: '—', isDifferent: true },
      { field: 'approvalState', label: 'Approval', sourceValue: 'APPROVED', targetValue: 'UNSYNCED', isDifferent: true },
    ],
  },
  {
    id: 'REC-1005',
    referenceCode: 'INV-2026-0849',
    entityName: 'Helios Energy Distribution',
    category: 'Tax & Compliance',
    currency: 'USD',
    sourceAmount: 15200.0,
    targetAmount: 15200.0,
    status: 'MATCHED',
    updatedAt: '2026-12-12T09:30:00Z',
    diffs: [
      { field: 'invoiceNo', label: 'Invoice #', sourceValue: 'INV-2026-0849', targetValue: 'INV-2026-0849', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$15,200.00', targetValue: '$15,200.00', isDifferent: false },
      { field: 'jurisdiction', label: 'Jurisdiction', sourceValue: 'IN-TN-01', targetValue: 'IN-TN-01', isDifferent: false },
    ],
  },
  {
    id: 'REC-1006',
    referenceCode: 'STL-2026-3092',
    entityName: 'Pacific Rim Carriers',
    category: 'Freight Settlement',
    currency: 'USD',
    sourceAmount: 29110.75,
    targetAmount: 28690.75,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T09:54:00Z',
    diffs: [
      { field: 'settlementId', label: 'Settlement ID', sourceValue: 'STL-2026-3092', targetValue: 'STL-2026-3092', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$29,110.75', targetValue: '$28,690.75', isDifferent: true },
      { field: 'fuelSurcharge', label: 'Fuel Surcharge', sourceValue: '$1,420.00', targetValue: '$1,000.00', isDifferent: true },
      { field: 'carrierCode', label: 'Carrier Code', sourceValue: 'PRC-882', targetValue: 'PRC-882', isDifferent: false },
    ],
  },
  {
    id: 'REC-1007',
    referenceCode: 'GRN-2026-7712',
    entityName: 'Kestrel Heavy Hydraulics',
    category: 'Procurement Ledger',
    currency: 'USD',
    sourceAmount: null,
    targetAmount: 3490.0,
    status: 'MISSING',
    updatedAt: '2026-12-12T10:12:00Z',
    diffs: [
      { field: 'grnCode', label: 'GRN Reference', sourceValue: '— (Not Found)', targetValue: 'GRN-2026-7712', isDifferent: true },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '—', targetValue: '$3,490.00', isDifferent: true },
      { field: 'vendorCode', label: 'Vendor Code', sourceValue: 'UNMAPPED', targetValue: 'VND-KHL-44', isDifferent: true },
    ],
  },
  {
    id: 'REC-1008',
    referenceCode: 'INV-2026-0860',
    entityName: 'Orion Cloud Telemetry',
    category: 'Tax & Compliance',
    currency: 'USD',
    sourceAmount: 11250.0,
    targetAmount: 11075.0,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T10:36:00Z',
    diffs: [
      { field: 'invoiceNo', label: 'Invoice #', sourceValue: 'INV-2026-0860', targetValue: 'INV-2026-0860', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$11,250.00', targetValue: '$11,075.00', isDifferent: true },
      { field: 'withholdingRate', label: 'Withholding %', sourceValue: '10%', targetValue: '11.5%', isDifferent: true },
    ],
  },
  {
    id: 'REC-1009',
    referenceCode: 'PO-2026-4458',
    entityName: 'Beacon Automated Robotics',
    category: 'Supply Chain',
    currency: 'USD',
    sourceAmount: 64300.0,
    targetAmount: 64300.0,
    status: 'MATCHED',
    updatedAt: '2026-12-12T11:02:00Z',
    diffs: [
      { field: 'poNumber', label: 'PO Reference', sourceValue: 'PO-2026-4458', targetValue: 'PO-2026-4458', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$64,300.00', targetValue: '$64,300.00', isDifferent: false },
      { field: 'warehouse', label: 'Warehouse', sourceValue: 'MAA-HUB-03', targetValue: 'MAA-HUB-03', isDifferent: false },
    ],
  },
  {
    id: 'REC-1010',
    referenceCode: 'FLT-2026-9904',
    entityName: 'Deccan Transit Systems',
    category: 'Fleet Operations',
    currency: 'USD',
    sourceAmount: 22840.0,
    targetAmount: 19940.0,
    status: 'MISMATCH',
    updatedAt: '2026-12-12T11:25:00Z',
    diffs: [
      { field: 'batchCode', label: 'Batch Code', sourceValue: 'FLT-2026-9904', targetValue: 'FLT-2026-9904', isDifferent: false },
      { field: 'netAmount', label: 'Net Amount', sourceValue: '$22,840.00', targetValue: '$19,940.00', isDifferent: true },
      { field: 'routeCount', label: 'Active Routes', sourceValue: '38 routes', targetValue: '33 routes', isDifferent: true },
    ],
  },
];

@Injectable({ providedIn: 'root' })
export class ReconciliationStoreService {
  private readonly _records = signal<readonly ReconciliationRecord[]>(INITIAL_RECONCILIATION_RECORDS);
  private readonly _filterCriteria = signal<ReconciliationFilterCriteria>(DEFAULT_FILTER_CRITERIA);

  readonly records = this._records.asReadonly();
  readonly filterCriteria = this._filterCriteria.asReadonly();

  readonly filteredRecords = computed<readonly ReconciliationRecord[]>(() => {
    const records = this._records();
    const { searchQuery, status, minVariance } = this._filterCriteria();
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const threshold = Number.isFinite(minVariance) && minVariance > 0 ? minVariance : 0;

    return records.filter((record) => {
      if (status !== 'ALL' && record.status !== status) {
        return false;
      }

      if (computeAbsoluteVariance(record) < threshold) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      return (
        record.id.toLowerCase().includes(normalizedQuery) ||
        record.referenceCode.toLowerCase().includes(normalizedQuery) ||
        record.entityName.toLowerCase().includes(normalizedQuery) ||
        record.category.toLowerCase().includes(normalizedQuery)
      );
    });
  });

  readonly totalVarianceAmount = computed<number>(() => {
    const total = this.filteredRecords().reduce(
      (sum, record) => sum + computeAbsoluteVariance(record),
      0
    );
    return Math.round(total * 100) / 100;
  });

  readonly statusCounts = computed<Record<MatchStatus, number>>(() => {
    const records = this._records();
    const counts: Record<MatchStatus, number> = {
      ALL: records.length,
      MATCHED: 0,
      MISMATCH: 0,
      MISSING: 0,
    };

    for (const record of records) {
      counts[record.status] += 1;
    }

    return counts;
  });

  /**
   * Preserves the currently inspected row if it remains in `filteredRecords()`,
   * or falls back to the first `'MISMATCH'` row (or `null` if none/empty).
   */
  readonly selectedRecordId = linkedSignal<readonly ReconciliationRecord[], string | null>({
    source: this.filteredRecords,
    computation: (records, previous) => {
      const previousId = previous?.value ?? null;
      if (previousId !== null && records.some((record) => record.id === previousId)) {
        return previousId;
      }
      return records.find((record) => record.status === 'MISMATCH')?.id ?? null;
    },
  });

  readonly selectedRecord = computed<ReconciliationRecord | null>(() => {
    const id = this.selectedRecordId();
    if (id === null) {
      return null;
    }
    return this.filteredRecords().find((record) => record.id === id) ?? null;
  });

  updateFilter(patch: Partial<ReconciliationFilterCriteria>): void {
    const current = this._filterCriteria();
    this.setFilterCriteria({
      searchQuery: patch.searchQuery ?? current.searchQuery,
      status: patch.status ?? current.status,
      minVariance: patch.minVariance ?? current.minVariance,
    });
  }

  setFilterCriteria(criteria: ReconciliationFilterCriteria): void {
    const minVariance =
      typeof criteria.minVariance === 'number' &&
      Number.isFinite(criteria.minVariance) &&
      criteria.minVariance > 0
        ? criteria.minVariance
        : 0;

    this._filterCriteria.set({
      searchQuery: criteria.searchQuery ?? '',
      status: criteria.status ?? 'ALL',
      minVariance,
    });
  }

  resetFilter(): void {
    this._filterCriteria.set(DEFAULT_FILTER_CRITERIA);
  }

  selectRecord(recordId: string | null): void {
    this.selectedRecordId.set(recordId);
  }

  setRecords(records: readonly ReconciliationRecord[]): void {
    this._records.set(records);
  }
}
