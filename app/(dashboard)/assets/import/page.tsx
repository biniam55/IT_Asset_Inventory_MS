'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FormField } from '@/components/assets/forms/FormField';
import { ArrowLeft, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2, Download } from 'lucide-react';

interface ImportResult {
  preview: boolean;
  imported: number;
  skipped: number;
  importedRows: Array<{ row: number; serialNumber?: string; categoryCode?: string; manufacturer?: string; model?: string }>;
  skippedRows: Array<{ row: number; reason: string }>;
}

export default function ImportPage() {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [branches, setBranches] = React.useState<Array<{ id: string; name: string }>>([]);
  const [branchId, setBranchId] = React.useState('');
  const [file, setFile] = React.useState<File | null>(null);
  const [previewResult, setPreviewResult] = React.useState<ImportResult | null>(null);
  const [importResult, setImportResult] = React.useState<ImportResult | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch('/api/branches?limit=200', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => { if (d.success) setBranches(d.data); });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setPreviewResult(null);
    setImportResult(null);
    setError(null);
  };

  const handlePreview = async () => {
    if (!file || !branchId) return;
    setIsLoading(true);
    setError(null);
    setPreviewResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`/api/assets/import?branchId=${branchId}&preview=true`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Preview failed');
      setPreviewResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = async () => {
    if (!file || !branchId) return;
    setIsLoading(true);
    setError(null);
    setImportResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`/api/assets/import?branchId=${branchId}`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Import failed');
      setImportResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    const res = await fetch('/api/reports/export?limit=0', { credentials: 'include' });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'import-template.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Import Assets from Excel"
        description="Bulk-register assets by uploading an .xlsx file"
      >
        <Link href="/reports">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to Reports
          </Button>
        </Link>
      </PageHeader>

      <div className="space-y-6">
        {/* Instructions */}
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Before you import</h2>
            <ul className="text-sm text-slate-600 space-y-1 list-disc list-inside">
              <li>Download the template to see the expected column format</li>
              <li>Fill in Serial Number, Category, Manufacturer, and Model at minimum</li>
              <li>Valid categories: Laptop, Desktop, Monitor, Printer, Scanner, Copy Machine, UPS</li>
              <li>Valid conditions: Good, Fair, Poor, Faulty, Retired</li>
              <li>Duplicate serial numbers within the selected branch will be skipped</li>
            </ul>
            <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
              <Download className="h-4 w-4 mr-2" />
              Download Import Template
            </Button>
          </CardContent>
        </Card>

        {/* Upload form */}
        <Card>
          <CardContent className="p-6 space-y-4">
            <FormField id="branch" label="Target Branch" required>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select branch for all imported assets" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField id="file" label="Excel File (.xlsx)">
              <div
                className="border-2 border-dashed border-slate-200 rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                {file ? (
                  <div className="flex items-center justify-center gap-2 text-slate-700">
                    <FileSpreadsheet className="h-5 w-5 text-green-600" />
                    <span className="text-sm font-medium">{file.name}</span>
                    <span className="text-xs text-slate-400">({(file.size / 1024).toFixed(1)} KB)</span>
                  </div>
                ) : (
                  <div className="text-slate-400">
                    <Upload className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">Click to upload or drag and drop</p>
                    <p className="text-xs mt-1">.xlsx files only</p>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                className="hidden"
              />
            </FormField>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={handlePreview}
                disabled={!file || !branchId || isLoading}
                loading={isLoading && !previewResult}
              >
                Preview
              </Button>
              {previewResult && (
                <Button
                  onClick={handleImport}
                  disabled={isLoading || previewResult.imported === 0}
                  loading={isLoading}
                >
                  Import {previewResult.imported} Assets
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Error */}
        {error && (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Preview results */}
        {previewResult && !importResult && (
          <Card>
            <CardContent className="p-6">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">
                Preview — {previewResult.imported} valid, {previewResult.skipped} will be skipped
              </h3>

              {previewResult.skippedRows.length > 0 && (
                <div className="mb-4 space-y-1">
                  <p className="text-xs font-medium text-red-700">Rows that will be skipped:</p>
                  {previewResult.skippedRows.map((row) => (
                    <p key={row.row} className="text-xs text-red-600">Row {row.row}: {row.reason}</p>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="px-3 py-2 text-left font-medium">Row</th>
                      <th className="px-3 py-2 text-left font-medium">Category</th>
                      <th className="px-3 py-2 text-left font-medium">Serial</th>
                      <th className="px-3 py-2 text-left font-medium">Manufacturer</th>
                      <th className="px-3 py-2 text-left font-medium">Model</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewResult.importedRows.slice(0, 20).map((row) => (
                      <tr key={row.row}>
                        <td className="px-3 py-2 text-slate-500">{row.row}</td>
                        <td className="px-3 py-2">{row.categoryCode ?? '—'}</td>
                        <td className="px-3 py-2 font-mono">{row.serialNumber ?? '—'}</td>
                        <td className="px-3 py-2">{row.manufacturer ?? '—'}</td>
                        <td className="px-3 py-2">{row.model ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {previewResult.importedRows.length > 20 && (
                  <p className="text-xs text-slate-400 p-3">… and {previewResult.importedRows.length - 20} more</p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Import success */}
        {importResult && (
          <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Import complete</p>
              <p className="mt-1">{importResult.imported} assets imported, {importResult.skipped} skipped.</p>
              <Link href="/assets">
                <Button size="sm" className="mt-3">View Assets</Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
