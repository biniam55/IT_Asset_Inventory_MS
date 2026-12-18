'use client';

import * as React from 'react';
import Link from 'next/link';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Package, Laptop, Monitor, Printer, Building2, AlertCircle,
  Loader2, TrendingUp, CheckCircle2, AlertTriangle,
} from 'lucide-react';
import { CATEGORY_LABELS } from '@/lib/constants/assetCategories';
import { CONDITION_LABELS, INVENTORY_STATUS_LABELS } from '@/lib/constants/conditions';

interface SummaryData {
  totalAssets: number;
  byCategory: Array<{ categoryCode: string; count: number }>;
  byBranch: Array<{ branchId: string; branchName: string; count: number }>;
  byCondition: Array<{ condition: string; count: number }>;
  byStatus: Array<{ status: string; count: number }>;
}

function StatCard({
  title, value, icon: Icon, sub, href,
}: { title: string; value: number | string; icon: React.ElementType; sub?: string; href?: string }) {
  const content = (
    <Card className={href ? 'hover:border-blue-300 transition-colors cursor-pointer' : ''}>
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-slate-600">{title}</CardTitle>
        <Icon className="h-4 w-4 text-slate-400" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-slate-900">{value}</div>
        {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

export default function DashboardPage() {
  const [data, setData] = React.useState<SummaryData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch('/api/reports/summary', { credentials: 'include' })
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setData(json.data);
        else throw new Error(json.error);
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, []);

  const getCategoryCount = (code: string) =>
    data?.byCategory.find((c) => c.categoryCode === code)?.count ?? 0;

  const getConditionCount = (cond: string) =>
    data?.byCondition.find((c) => c.condition === cond)?.count ?? 0;

  const getStatusCount = (status: string) =>
    data?.byStatus.find((s) => s.status === status)?.count ?? 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="Dashboard" />
        <Card>
          <CardContent className="p-6 text-sm text-red-600">
            Failed to load dashboard data: {error}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Overview of IT assets across all branches"
      >
        <Link href="/assets/new">
          <Button size="sm">Register Asset</Button>
        </Link>
      </PageHeader>

      {/* Total + category counts */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Assets"
          value={data?.totalAssets ?? 0}
          icon={Package}
          href="/assets"
        />
        <StatCard
          title="Laptops"
          value={getCategoryCount('LAPTOP')}
          icon={Laptop}
          href="/assets?categoryCode=LAPTOP"
        />
        <StatCard
          title="Desktops"
          value={getCategoryCount('DESKTOP')}
          icon={Monitor}
          href="/assets?categoryCode=DESKTOP"
        />
        <StatCard
          title="Monitors"
          value={getCategoryCount('MONITOR')}
          icon={Monitor}
          href="/assets?categoryCode=MONITOR"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {/* By category breakdown */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <Package className="h-4 w-4" />
              By Category
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data?.byCategory.length === 0 && (
              <p className="text-xs text-slate-400">No assets registered yet</p>
            )}
            {data?.byCategory.map((cat) => (
              <div key={cat.categoryCode} className="flex items-center gap-2">
                <div className="flex-1">
                  <div className="flex items-center justify-between text-xs mb-0.5">
                    <span className="text-slate-700">{CATEGORY_LABELS[cat.categoryCode as keyof typeof CATEGORY_LABELS] ?? cat.categoryCode}</span>
                    <span className="font-semibold text-slate-900">{cat.count}</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${data.totalAssets > 0 ? (cat.count / data.totalAssets) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* By condition */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              By Condition
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {(['good', 'fair', 'poor', 'faulty', 'retired'] as const).map((cond) => {
                const count = getConditionCount(cond);
                const colorMap = { good: 'text-green-700 bg-green-100', fair: 'text-yellow-700 bg-yellow-100', poor: 'text-orange-700 bg-orange-100', faulty: 'text-red-700 bg-red-100', retired: 'text-slate-600 bg-slate-100' };
                return (
                  <Link key={cond} href={`/assets?condition=${cond}`} className="rounded-lg p-3 hover:opacity-80 transition-opacity ${colorMap[cond]}">
                    <div className={`rounded-lg p-3 ${colorMap[cond]}`}>
                      <div className="text-xl font-bold">{count}</div>
                      <div className="text-xs font-medium mt-0.5">{CONDITION_LABELS[cond]}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* By inventory status */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Inventory Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(['inventoried', 'pending', 'missing', 'disposed'] as const).map((status) => {
              const count = getStatusCount(status);
              const total = data?.totalAssets ?? 1;
              return (
                <div key={status}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700">{INVENTORY_STATUS_LABELS[status]}</span>
                    <span className="font-semibold text-slate-900">{count}</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${status === 'inventoried' ? 'bg-blue-600' : status === 'missing' ? 'bg-red-500' : status === 'pending' ? 'bg-yellow-500' : 'bg-slate-400'}`}
                      style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Top branches */}
      {data && data.byBranch.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Assets by Branch
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.byBranch.slice(0, 8).map((branch) => (
                <div key={branch.branchId} className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <Link href={`/assets?branchId=${branch.branchId}`} className="text-slate-700 hover:text-blue-600">
                        {branch.branchName}
                      </Link>
                      <span className="font-semibold text-slate-900">{branch.count}</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${data.totalAssets > 0 ? (branch.count / data.totalAssets) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty state hint */}
      {data?.totalAssets === 0 && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-5 w-5 text-blue-700" />
              Welcome to IT Asset Inventory System
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 space-y-2">
            <p>To get started:</p>
            <ol className="list-decimal list-inside space-y-1 ml-2">
              <li>Create branches under <strong>Branches</strong></li>
              <li>Add departments for each branch under <strong>Departments</strong></li>
              <li>Create user accounts under <strong>Users</strong></li>
              <li>Register assets under <strong>Assets → Register Asset</strong></li>
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
