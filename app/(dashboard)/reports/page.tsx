'use client';

import * as React from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Download, Loader2, CheckCircle2, TrendingUp } from 'lucide-react';
import { CATEGORY_LABELS } from '@/lib/constants/assetCategories';
import { CONDITION_LABELS, INVENTORY_STATUS_LABELS } from '@/lib/constants/conditions';
import Link from 'next/link';

interface SummaryData {
  totalAssets: number;
  byCategory: Array<{ categoryCode: string; count: number }>;
  byBranch: Array<{ branchId: string; branchName: string; count: number }>;
  byCondition: Array<{ condition: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
}

interface ProgressEntry {
  id: string;
  name: string;
  year: number;
  branchName: string;
  status: string;
  targetAssetCount: number;
  collectedCount: number;
  completionPercent: number | null;
}

export default function ReportsPage() {
  const [summary, setSummary] = React.useState<SummaryData | null>(null);
  const [progress, setProgress] = React.useState<ProgressEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isExporting, setIsExporting] = React.useState(false);
  const [exportCategory, setExportCategory] = React.useState('');

  React.useEffect(() => {
    setIsLoading(true);
    Promise.all([
      fetch('/api/reports/summary', { credentials: 'include' }).then((r) => r.json()),
      fetch('/api/reports/inventory-progress', { credentials: 'include' }).then((r) => r.json()),
    ])
      .then(([summaryRes, progressRes]) => {
        if (summaryRes.success) setSummary(summaryRes.data);
        if (progressRes.success) setProgress(progressRes.data);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams();
      if (exportCategory) params.set('categoryCode', exportCategory);
      const res = await fetch(`/api/reports/export?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `assets-export-${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Export failed — please try again');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Asset inventory analytics and exports"
      />

      <div className="space-y-6">
        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-slate-900">{summary?.totalAssets ?? 0}</div>
              <div className="text-xs text-slate-500 mt-1">Total Assets</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-700">
                {summary?.byCondition.find((c) => c.condition === 'good')?.count ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">Good Condition</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-blue-700">
                {summary?.byStatus.find((s) => s.status === 'inventoried')?.count ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">Inventoried</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-red-600">
                {summary?.byStatus.find((s) => s.status === 'missing')?.count ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">Missing</div>
            </CardContent>
          </Card>
        </div>

        {/* Category + Condition breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Assets by Category</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {summary?.byCategory.map((cat) => (
                <div key={cat.categoryCode}>
                  <div className="flex justify-between text-xs mb-1">
                    <span>{CATEGORY_LABELS[cat.categoryCode as keyof typeof CATEGORY_LABELS] ?? cat.categoryCode}</span>
                    <span className="font-semibold">{cat.count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${summary.totalAssets > 0 ? (cat.count / summary.totalAssets) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">Assets by Condition</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {summary?.byCondition.map((cond) => (
                <div key={cond.condition}>
                  <div className="flex justify-between text-xs mb-1">
                    <span>{CONDITION_LABELS[cond.condition as keyof typeof CONDITION_LABELS] ?? cond.condition}</span>
                    <span className="font-semibold">{cond.count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${summary!.totalAssets > 0 ? (cond.count / summary!.totalAssets) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Inventory progress */}
        {progress.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Inventory Session Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {progress.map((session) => (
                <div key={session.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <Link href={`/inventory/${session.id}`} className="font-medium text-slate-700 hover:text-blue-600">
                      {session.name}
                    </Link>
                    <span className="text-slate-500">
                      {session.collectedCount} / {session.targetAssetCount}
                      {session.completionPercent !== null && ` (${session.completionPercent}%)`}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${session.status === 'completed' ? 'bg-green-600' : 'bg-blue-600'}`}
                      style={{ width: `${session.completionPercent ?? 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Export section */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export to Excel
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="w-48">
                <Select value={exportCategory} onValueChange={setExportCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="All categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All categories</SelectItem>
                    {Object.entries(CATEGORY_LABELS).map(([code, label]) => (
                      <SelectItem key={code} value={code}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleExport} loading={isExporting} disabled={isExporting}>
                <Download className="h-4 w-4 mr-2" />
                Export Assets
              </Button>
              <Link href="/assets/import">
                <Button variant="outline">
                  Import from Excel
                </Button>
              </Link>
            </div>
            <p className="text-xs text-slate-500 mt-3">
              Exports up to 10,000 assets. Filtered by your authorized branches.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
