'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useOfflineSubmit } from '@/hooks/useOfflineSubmit';
import { Card, CardContent } from '@/components/ui/card';
import { BaseAssetForm, type BaseAssetFormData } from './BaseAssetForm';
import { ComputerDetailsForm, type ComputerDetailsData } from './ComputerDetailsForm';
import { MonitorDetailsForm, type MonitorDetailsData } from './MonitorDetailsForm';
import { PrinterDetailsForm, type PrinterDetailsData } from './PrinterDetailsForm';
import { ScannerDetailsForm, type ScannerDetailsData } from './ScannerDetailsForm';
import { CopyMachineDetailsForm, type CopyMachineDetailsData } from './CopyMachineDetailsForm';
import { UpsDetailsForm, type UpsDetailsData } from './UpsDetailsForm';
import { ASSET_CATEGORY_CODES, CATEGORY_LABELS, CATEGORY_ICONS } from '@/lib/constants/assetCategories';
import type { AssetCategoryCode } from '@/lib/constants/assetCategories';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

// ─── Default values ───────────────────────────────────────────────────────────

const defaultBase: BaseAssetFormData = {
  serialNumber: '', assetTag: '', manufacturer: '', model: '',
  branchId: '', departmentId: '', divisionName: '', physicalLocation: '',
  condition: 'good', inventoryStatus: 'inventoried', currentUserName: '',
  inventoryDate: new Date().toISOString().split('T')[0],
  inventorySessionId: '', remarks: '',
};

const defaultComputer: ComputerDetailsData = {
  deviceType: 'laptop',
  hostname: '', memoryTagNumber: '', processor: '', ram: '', storage: '',
  operatingSystem: '', osVersion: '', osInstallDate: '',
  ipAddress: '', macAddress: '', domainJoined: false, domainName: '',
  manageEngineStatus: 'unknown', netskopeStatus: 'unknown',
  linkedMonitorAssetId: '', linkedMonitorAssetInternalId: '',
};

const defaultMonitor: MonitorDetailsData = { screenSize: '', resolution: '', panelType: '', connectionType: '' };
const defaultPrinter: PrinterDetailsData = { printerType: '', isNetworked: false, ipAddress: '', tonerModel: '', isColorPrinter: false };
const defaultScanner: ScannerDetailsData = { scannerType: '', isNetworked: false, ipAddress: '' };
const defaultCopyMachine: CopyMachineDetailsData = { isMFP: false, isNetworked: false, ipAddress: '', tonerModel: '', isColorCopier: false };
const defaultUps: UpsDetailsData = { capacity: '', upsType: '', batteryStatus: 'unknown', connectedEquipment: '' };

// ─── Category selector card ───────────────────────────────────────────────────

const CATEGORY_ICON_MAP: Record<string, string> = {
  Laptop: '💻', Monitor: '🖥️', MonitorCheck: '🖥️',
  Printer: '🖨️', ScanLine: '📠', Copy: '📠', Battery: '🔋',
};

function CategoryCard({
  code, label, icon, selected, onClick,
}: {
  code: AssetCategoryCode;
  label: string;
  icon: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all cursor-pointer
        ${selected
          ? 'border-blue-600 bg-blue-50 text-blue-700'
          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
        }`}
    >
      <span className="text-2xl">{CATEGORY_ICON_MAP[icon] ?? '📦'}</span>
      <span className="text-xs font-medium text-center leading-tight">{label}</span>
    </button>
  );
}

// ─── Main form ────────────────────────────────────────────────────────────────

interface AssetRegistrationFormProps {
  /** Pre-selected category from URL param */
  initialCategory?: AssetCategoryCode;
  /** If set, populates the branch field and locks it for branch-scoped technicians */
  lockedBranchId?: string;
}

export function AssetRegistrationForm({ initialCategory, lockedBranchId }: AssetRegistrationFormProps) {
  const router = useRouter();
  const { submitCreateAsset, isOnline } = useOfflineSubmit();

  // ── State ────────────────────────────────────────────────────────────
  const [category, setCategory] = React.useState<AssetCategoryCode | null>(initialCategory ?? null);
  const [base, setBase] = React.useState<BaseAssetFormData>({
    ...defaultBase,
    branchId: lockedBranchId ?? '',
  });
  const [computerDetails, setComputerDetails] = React.useState<ComputerDetailsData>(defaultComputer);
  const [monitorDetails, setMonitorDetails] = React.useState<MonitorDetailsData>(defaultMonitor);
  const [printerDetails, setPrinterDetails] = React.useState<PrinterDetailsData>(defaultPrinter);
  const [scannerDetails, setScannerDetails] = React.useState<ScannerDetailsData>(defaultScanner);
  const [copyMachineDetails, setCopyMachineDetails] = React.useState<CopyMachineDetailsData>(defaultCopyMachine);
  const [upsDetails, setUpsDetails] = React.useState<UpsDetailsData>(defaultUps);

  const [baseErrors, setBaseErrors] = React.useState<Partial<Record<keyof BaseAssetFormData, string>>>({});
  const [detailErrors, setDetailErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [duplicateConflict, setDuplicateConflict] = React.useState<Record<string, unknown> | null>(null);

  // ── Reference data ───────────────────────────────────────────────────
  const [branches, setBranches] = React.useState<Array<{ id: string; name: string }>>([]);
  const [departments, setDepartments] = React.useState<Array<{ id: string; name: string }>>([]);
  const [sessions, setSessions] = React.useState<Array<{ id: string; name: string }>>([]);
  const [isLoadingBranches, setIsLoadingBranches] = React.useState(true);
  const [isLoadingDepartments, setIsLoadingDepartments] = React.useState(false);
  const [isLoadingSessions, setIsLoadingSessions] = React.useState(false);

  // Load branches on mount
  React.useEffect(() => {
    setIsLoadingBranches(true);
    fetch('/api/branches?limit=200', { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setBranches(data.data.map((b: { id: string; name: string }) => ({ id: b.id, name: b.name })));
        }
      })
      .catch(() => setBranches([]))
      .finally(() => setIsLoadingBranches(false));
  }, []);

  // Load departments when branch changes
  React.useEffect(() => {
    if (!base.branchId) {
      setDepartments([]);
      return;
    }
    setIsLoadingDepartments(true);
    fetch(`/api/departments?branchId=${base.branchId}&limit=200`, { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setDepartments(data.data.map((d: { id: string; name: string }) => ({ id: d.id, name: d.name })));
        }
      })
      .catch(() => setDepartments([]))
      .finally(() => setIsLoadingDepartments(false));
  }, [base.branchId]);

  // Load active sessions for the selected branch
  React.useEffect(() => {
    if (!base.branchId) {
      setSessions([]);
      return;
    }
    setIsLoadingSessions(true);
    fetch(`/api/inventory-sessions?branchId=${base.branchId}&status=in_progress&limit=50`, { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setSessions(data.data.map((s: { id: string; name: string }) => ({ id: s.id, name: s.name })));
        }
      })
      .catch(() => setSessions([]))
      .finally(() => setIsLoadingSessions(false));
  }, [base.branchId]);

  // Reset details when category changes
  const handleCategoryChange = (code: AssetCategoryCode) => {
    setCategory(code);
    setSubmitError(null);
    setSubmitSuccess(null);
    setDuplicateConflict(null);
    setDetailErrors({});
    // Reset device type for computer forms
    if (code === ASSET_CATEGORY_CODES.LAPTOP) {
      setComputerDetails({ ...defaultComputer, deviceType: 'laptop' });
    } else if (code === ASSET_CATEGORY_CODES.DESKTOP) {
      setComputerDetails({ ...defaultComputer, deviceType: 'desktop' });
    }
  };

  // ── Form change handlers ─────────────────────────────────────────────
  const handleBaseChange = (field: keyof BaseAssetFormData, value: string) => {
    setBase((prev) => ({ ...prev, [field]: value }));
    if (baseErrors[field]) {
      setBaseErrors((prev) => { const copy = { ...prev }; delete copy[field]; return copy; });
    }
  };

  const handleComputerChange = (field: keyof ComputerDetailsData, value: string | boolean) => {
    setComputerDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleMonitorChange = (field: keyof MonitorDetailsData, value: string) => {
    setMonitorDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handlePrinterChange = (field: keyof PrinterDetailsData, value: string | boolean) => {
    setPrinterDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleScannerChange = (field: keyof ScannerDetailsData, value: string | boolean) => {
    setScannerDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleCopyMachineChange = (field: keyof CopyMachineDetailsData, value: string | boolean) => {
    setCopyMachineDetails((prev) => ({ ...prev, [field]: value }));
  };

  const handleUpsChange = (field: keyof UpsDetailsData, value: string) => {
    setUpsDetails((prev) => ({ ...prev, [field]: value }));
  };

  // ── Validation ───────────────────────────────────────────────────────
  function validateBase(): boolean {
    const errs: Partial<Record<keyof BaseAssetFormData, string>> = {};
    if (!base.branchId) errs.branchId = 'Branch is required';
    if (!base.inventoryDate) errs.inventoryDate = 'Inventory date is required';
    setBaseErrors(errs);
    return Object.keys(errs).length === 0;
  }

  // ── Build payload ────────────────────────────────────────────────────
  function buildPayload() {
    const detailsMap: Record<AssetCategoryCode, unknown> = {
      LAPTOP:       { ...computerDetails, deviceType: 'laptop' },
      DESKTOP:      { ...computerDetails, deviceType: 'desktop' },
      MONITOR:      monitorDetails,
      PRINTER:      printerDetails,
      SCANNER:      scannerDetails,
      COPY_MACHINE: copyMachineDetails,
      UPS:          upsDetails,
    };

    return {
      ...base,
      categoryCode: category,
      departmentId: base.departmentId || null,
      inventorySessionId: base.inventorySessionId || null,
      details: detailsMap[category!],
    };
  }

  // ── Submit ───────────────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!category) return;
    if (!validateBase()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    setDuplicateConflict(null);

    const payload = buildPayload();
    const result = await submitCreateAsset(payload);

    if (result.success && result.data) {
      const message = isOnline
        ? `Asset registered successfully — ID: ${result.data.internalAssetId}`
        : `Asset saved offline — will sync when online`;
      setSubmitSuccess(message);
      setTimeout(() => router.push(`/assets/${result.data!.id}`), 1500);
    } else {
      setSubmitError(result.error || 'Failed to register asset');
    }

    setIsSubmitting(false);
  }

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Category Selector */}
      <Card>
        <CardContent className="p-6">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Asset Category</h2>
            <p className="text-xs text-slate-500 mt-0.5">Select the type of asset you are registering</p>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-3">
            {Object.entries(ASSET_CATEGORY_CODES).map(([, code]) => (
              <CategoryCard
                key={code}
                code={code}
                label={CATEGORY_LABELS[code]}
                icon={CATEGORY_ICONS[code]}
                selected={category === code}
                onClick={() => handleCategoryChange(code)}
              />
            ))}
          </div>
          {!category && (
            <p className="text-xs text-red-600 mt-3">Please select a category to continue</p>
          )}
        </CardContent>
      </Card>

      {/* Base fields + category-specific details */}
      {category && (
        <>
          <Card>
            <CardContent className="p-6">
              <BaseAssetForm
                data={base}
                errors={baseErrors}
                onChange={handleBaseChange}
                branches={branches}
                departments={departments}
                sessions={sessions}
                isLoadingBranches={isLoadingBranches}
                isLoadingDepartments={isLoadingDepartments}
                isLoadingSessions={isLoadingSessions}
              />
            </CardContent>
          </Card>

          {/* Category-specific details */}
          <Card>
            <CardContent className="p-6">
              {(category === ASSET_CATEGORY_CODES.LAPTOP || category === ASSET_CATEGORY_CODES.DESKTOP) && (
                <ComputerDetailsForm
                  data={computerDetails}
                  errors={detailErrors}
                  onChange={handleComputerChange}
                />
              )}
              {category === ASSET_CATEGORY_CODES.MONITOR && (
                <MonitorDetailsForm
                  data={monitorDetails}
                  errors={detailErrors}
                  onChange={handleMonitorChange}
                />
              )}
              {category === ASSET_CATEGORY_CODES.PRINTER && (
                <PrinterDetailsForm
                  data={printerDetails}
                  errors={detailErrors}
                  onChange={handlePrinterChange}
                />
              )}
              {category === ASSET_CATEGORY_CODES.SCANNER && (
                <ScannerDetailsForm
                  data={scannerDetails}
                  errors={detailErrors}
                  onChange={handleScannerChange}
                />
              )}
              {category === ASSET_CATEGORY_CODES.COPY_MACHINE && (
                <CopyMachineDetailsForm
                  data={copyMachineDetails}
                  errors={detailErrors}
                  onChange={handleCopyMachineChange}
                />
              )}
              {category === ASSET_CATEGORY_CODES.UPS && (
                <UpsDetailsForm
                  data={upsDetails}
                  errors={detailErrors}
                  onChange={handleUpsChange}
                />
              )}
            </CardContent>
          </Card>

          {/* Status messages */}
          {submitError && (
            <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Registration failed</p>
                <p className="mt-0.5">{submitError}</p>
                {duplicateConflict && (
                  <p className="mt-1 text-xs text-red-600">
                    Existing asset: {String(duplicateConflict.manufacturer)} {String(duplicateConflict.model)} (SN: {String(duplicateConflict.serialNumber)})
                  </p>
                )}
              </div>
            </div>
          )}

          {submitSuccess && (
            <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <p>{submitSuccess}</p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pb-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
              Register Asset
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
