import { NextResponse, type NextRequest } from 'next/server';
import { ObjectId } from 'mongodb';
import ExcelJS from 'exceljs';
import { getAssetsCollection } from '@/lib/db/collections';
import { requireAuth } from '@/lib/auth/middleware';
import { CATEGORY_LABELS } from '@/lib/constants/assetCategories';
import { CONDITION_LABELS, INVENTORY_STATUS_LABELS } from '@/lib/constants/conditions';
import type { AssetDocument } from '@/types/asset.types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/reports/export
 * Export assets as an Excel workbook.
 * Query params: branchId, categoryCode, condition, inventoryStatus, inventorySessionId
 */
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof NextResponse) return authResult;
  const { payload } = authResult;

  const { searchParams } = new URL(request.url);

  try {
    const assets = await getAssetsCollection();

    // Build filter (same logic as list API)
    const filter: Record<string, unknown> = { isDeleted: { $ne: true } };

    if (payload.role !== 'super_admin') {
      const ids = [...payload.authorizedBranchIds];
      if (payload.primaryBranchId) ids.push(payload.primaryBranchId);
      filter.branchId = { $in: [...new Set(ids)].map((id) => new ObjectId(id)) };
    }

    const branchId = searchParams.get('branchId');
    if (branchId) filter.branchId = new ObjectId(branchId);

    const categoryCode = searchParams.get('categoryCode');
    if (categoryCode) filter.categoryCode = categoryCode;

    const condition = searchParams.get('condition');
    if (condition) filter.condition = condition;

    const inventoryStatus = searchParams.get('inventoryStatus');
    if (inventoryStatus) filter.inventoryStatus = inventoryStatus;

    const sessionId = searchParams.get('inventorySessionId');
    if (sessionId) filter.inventorySessionId = new ObjectId(sessionId);

    const results = await assets
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(10000)
      .toArray();

    // ── Build workbook ──────────────────────────────────────────────────
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'IT Asset Inventory System';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Assets', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    // ── Define columns ──────────────────────────────────────────────────
    sheet.columns = [
      { header: 'Asset ID',          key: 'internalAssetId',    width: 28 },
      { header: 'Category',          key: 'categoryCode',       width: 14 },
      { header: 'Serial Number',     key: 'serialNumber',       width: 22 },
      { header: 'Asset Tag',         key: 'assetTag',           width: 14 },
      { header: 'Manufacturer',      key: 'manufacturer',       width: 16 },
      { header: 'Model',             key: 'model',              width: 22 },
      { header: 'Branch',            key: 'branchName',         width: 20 },
      { header: 'Department',        key: 'departmentName',     width: 20 },
      { header: 'Division',          key: 'divisionName',       width: 16 },
      { header: 'Physical Location', key: 'physicalLocation',   width: 22 },
      { header: 'Current User',      key: 'currentUserName',    width: 22 },
      { header: 'Condition',         key: 'condition',          width: 12 },
      { header: 'Inventory Status',  key: 'inventoryStatus',    width: 16 },
      { header: 'Inventory Date',    key: 'inventoryDate',      width: 16 },
      { header: 'Taken By',          key: 'inventoryTakenByName', width: 22 },
      { header: 'Remarks',           key: 'remarks',            width: 30 },
      { header: 'Source',            key: 'source',             width: 12 },
      { header: 'Registered At',     key: 'createdAt',          width: 20 },
    ];

    // ── Style header row ────────────────────────────────────────────────
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A5F' },
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
    headerRow.height = 20;

    // ── Add data rows ───────────────────────────────────────────────────
    for (const asset of results as AssetDocument[]) {
      sheet.addRow({
        internalAssetId: asset.internalAssetId,
        categoryCode: CATEGORY_LABELS[asset.categoryCode] ?? asset.categoryCode,
        serialNumber: asset.serialNumber || '',
        assetTag: asset.assetTag || '',
        manufacturer: asset.manufacturer || '',
        model: asset.model || '',
        branchName: asset.branchName,
        departmentName: asset.departmentName || '',
        divisionName: asset.divisionName || '',
        physicalLocation: asset.physicalLocation || '',
        currentUserName: asset.currentUserName || '',
        condition: CONDITION_LABELS[asset.condition] ?? asset.condition,
        inventoryStatus: INVENTORY_STATUS_LABELS[asset.inventoryStatus] ?? asset.inventoryStatus,
        inventoryDate: asset.inventoryDate ? asset.inventoryDate.toISOString().split('T')[0] : '',
        inventoryTakenByName: asset.inventoryTakenByName || '',
        remarks: asset.remarks || '',
        source: asset.source,
        createdAt: asset.createdAt ? asset.createdAt.toISOString().split('T')[0] : '',
      });
    }

    // Alternate row shading
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1 && rowNumber % 2 === 0) {
        row.eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
          };
        });
      }
    });

    // Auto-filter on header
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: sheet.columns.length },
    };

    // ── Serialize and return ────────────────────────────────────────────
    const buffer = await workbook.xlsx.writeBuffer();
    const fileName = `assets-export-${new Date().toISOString().split('T')[0]}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[GET /api/reports/export]', error);
    return NextResponse.json({ success: false, error: 'Failed to generate export' }, { status: 500 });
  }
}
