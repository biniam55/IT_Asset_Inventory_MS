import { NextResponse, type NextRequest } from 'next/server';
import ExcelJS from 'exceljs';
import { requireAuth, requireBranchAccess } from '@/lib/auth/middleware';
import { checkDuplicateSerial, prepareNewAsset } from '@/lib/services/assetService';
import { logAction } from '@/lib/services/auditService';
import { getAssetsCollection } from '@/lib/db/collections';
import { ASSET_CATEGORY_CODES } from '@/lib/constants/assetCategories';
import type { AssetCategoryCode } from '@/lib/constants/assetCategories';

export const dynamic = 'force-dynamic';

// Column name → field mapping for the Excel template
const COLUMN_MAP: Record<string, string> = {
  'serial number':     'serialNumber',
  'asset tag':         'assetTag',
  'category':          'categoryCode',
  'manufacturer':      'manufacturer',
  'model':             'model',
  'branch':            'branchName',
  'department':        'departmentName',
  'physical location': 'physicalLocation',
  'current user':      'currentUserName',
  'condition':         'condition',
  'inventory status':  'inventoryStatus',
  'inventory date':    'inventoryDate',
  'remarks':           'remarks',
};

// Map human-readable category labels back to codes
const CATEGORY_NAME_TO_CODE: Record<string, AssetCategoryCode> = {
  'laptop':        'LAPTOP',
  'desktop':       'DESKTOP',
  'monitor':       'MONITOR',
  'printer':       'PRINTER',
  'scanner':       'SCANNER',
  'copy machine':  'COPY_MACHINE',
  'ups':           'UPS',
};

const CONDITION_MAP: Record<string, string> = {
  'good': 'good', 'fair': 'fair', 'poor': 'poor', 'faulty': 'faulty', 'retired': 'retired',
};

const STATUS_MAP: Record<string, string> = {
  'inventoried': 'inventoried', 'pending': 'pending', 'missing': 'missing', 'disposed': 'disposed',
};

/**
 * POST /api/assets/import
 * Bulk import assets from an Excel file (.xlsx).
 * Accepts multipart/form-data with field "file".
 *
 * Returns:
 *   { success, imported, skipped, errors }
 *
 * Query params:
 *   ?branchId=<id>  — required, all imported assets are assigned to this branch
 *   ?preview=true   — validate only, do not write to DB
 */
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { searchParams } = new URL(request.url);
  const branchId = searchParams.get('branchId');
  const previewOnly = searchParams.get('preview') === 'true';

  if (!branchId) {
    return NextResponse.json({ success: false, error: 'branchId query parameter is required' }, { status: 400 });
  }

  if (payload.role !== 'super_admin' && !requireBranchAccess(payload, branchId)) {
    return NextResponse.json({ success: false, error: 'Access to this branch is not authorized' }, { status: 403 });
  }

  // ── Parse multipart form ────────────────────────────────────────────
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to parse form data' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ success: false, error: 'No file provided — expected field name "file"' }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // ── Parse Excel ─────────────────────────────────────────────────────
  const workbook = new ExcelJS.Workbook();
  try {
    // ExcelJS's type declaration references a legacy Buffer type that is
    // incompatible with Buffer<ArrayBufferLike> from newer @types/node.
    // The runtime values are identical, so we cast the load() parameter.
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  } catch {
    return NextResponse.json({ success: false, error: 'Could not read file — ensure it is a valid .xlsx file' }, { status: 400 });
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    return NextResponse.json({ success: false, error: 'Excel file has no worksheets' }, { status: 400 });
  }

  // ── Build column index from header row ──────────────────────────────
  const headerRow = worksheet.getRow(1);
  const colIndex: Record<string, number> = {};

  headerRow.eachCell((cell, colNumber) => {
    const header = String(cell.value ?? '').toLowerCase().trim();
    if (COLUMN_MAP[header]) {
      colIndex[COLUMN_MAP[header]] = colNumber;
    }
  });

  if (Object.keys(colIndex).length === 0) {
    return NextResponse.json(
      { success: false, error: 'No recognised column headers found. Download the import template for the correct format.' },
      { status: 400 }
    );
  }

  // ── Process rows ────────────────────────────────────────────────────
  const imported: Array<Record<string, unknown>> = [];
  const skipped: Array<{ row: number; reason: string; data: Record<string, unknown> }> = [];
  const assets = await getAssetsCollection();

  const totalRows = worksheet.rowCount;

  for (let rowNum = 2; rowNum <= totalRows; rowNum++) {
    const row = worksheet.getRow(rowNum);

    // Skip entirely empty rows
    const values = row.values as (string | number | null | undefined)[];
    if (!values || values.every((v) => v == null || v === '')) continue;

    const get = (field: string): string => {
      const col = colIndex[field];
      if (!col) return '';
      const val = row.getCell(col).value;
      if (val === null || val === undefined) return '';
      if (val instanceof Date) return val.toISOString().split('T')[0];
      return String(val).trim();
    };

    // Map category
    const rawCategory = get('categoryCode').toLowerCase();
    const categoryCode = CATEGORY_NAME_TO_CODE[rawCategory] ??
      (Object.values(ASSET_CATEGORY_CODES).includes(get('categoryCode').toUpperCase() as AssetCategoryCode)
        ? (get('categoryCode').toUpperCase() as AssetCategoryCode)
        : null);

    if (!categoryCode) {
      skipped.push({ row: rowNum, reason: `Unknown category: "${get('categoryCode')}"`, data: {} });
      continue;
    }

    const serialNumber = get('serialNumber');
    const condition = CONDITION_MAP[get('condition').toLowerCase()] ?? 'good';
    const inventoryStatus = STATUS_MAP[get('inventoryStatus').toLowerCase()] ?? 'inventoried';
    const inventoryDate = get('inventoryDate') || new Date().toISOString().split('T')[0];

    // Duplicate check
    if (serialNumber) {
      const dup = await checkDuplicateSerial(serialNumber, branchId, categoryCode);
      if (dup.isDuplicate) {
        skipped.push({
          row: rowNum,
          reason: `Duplicate serial number: ${serialNumber}`,
          data: { serialNumber, categoryCode },
        });
        continue;
      }
    }

    const input = {
      serialNumber,
      assetTag: get('assetTag'),
      categoryCode,
      manufacturer: get('manufacturer'),
      model: get('model'),
      branchId,
      departmentId: null,
      physicalLocation: get('physicalLocation'),
      currentUserName: get('currentUserName'),
      condition,
      inventoryStatus,
      inventoryDate,
      remarks: get('remarks'),
      details: {},
      source: 'online' as const,
      divisionName: '',
      inventorySessionId: null,
      syncOperationId: null,
    };

    if (previewOnly) {
      imported.push({ row: rowNum, ...input });
      continue;
    }

    try {
      const doc = await prepareNewAsset(input as any, payload as any);
      await assets.insertOne(doc as any);
      imported.push({ row: rowNum, serialNumber, categoryCode, manufacturer: input.manufacturer, model: input.model });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      skipped.push({ row: rowNum, reason: message, data: { serialNumber } });
    }
  }

  // Audit the actual import (not the preview)
  if (!previewOnly) {
    const fileName = typeof File !== 'undefined' && file instanceof File ? file.name : 'upload';
    await logAction(payload, {
      action: 'bulk_import',
      resourceType: 'asset',
      branchId,
      after: {
        imported: imported.length,
        skipped: skipped.length,
        fileName,
      },
      metadata: {
        skippedReasons: skipped.map((s) => s.reason).slice(0, 50),
      },
    });
  }

  return NextResponse.json({
    success: true,
    preview: previewOnly,
    imported: imported.length,
    skipped: skipped.length,
    importedRows: imported,
    skippedRows: skipped,
  }, { status: previewOnly ? 200 : 201 });
}
