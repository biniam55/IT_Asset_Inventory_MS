'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CategoryBadge, ConditionBadge, InventoryStatusBadge } from '@/components/assets/AssetBadges';
import { ASSET_CATEGORY_CODES, CATEGORY_LABELS } from '@/lib/constants/assetCategories';
import { ASSET_CONDITIONS, INVENTORY_STATUSES, CONDITION_LABELS, INVENTORY_STATUS_LABELS } from '@/lib/constants/conditions';
import { Plus, Package, Search, Filter, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { AssetDTO } from '@/types/asset.types';

export default function AssetsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // ── State ──────────────────────────────────────────────────────────────
  const [assets, setAssets] = React.useState<AssetDTO[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Pagination
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);

  // Filters
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('');
  const [conditionFilter, setConditionFilter] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('');

  // ── Fetch assets ───────────────────────────────────────────────────────
  React.useEffect(() => {
    const params = new URLSearchParams();
    params.set('page', page.toString());
    params.set('limit', '50');
    if (search) params.set('search', search);
    if (categoryFilter) params.set('categoryCode', categoryFilter);
    if (conditionFilter) params.set('condition', conditionFilter);
    if (statusFilter) params.set('inventoryStatus', statusFilter);

    setIsLoading(true);
    setError(null);

    fetch(`/api/assets?${params.toString()}`, { credentials: 'include' })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch assets');
        return res.json();
      })
      .then((data) => {
        if (data.success) {
          setAssets(data.data);
          setTotalPages(data.pagination.totalPages);
          setTotalCount(data.pagination.totalCount);
        } else {
          throw new Error(data.error || 'Failed to fetch assets');
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setIsLoading(false));
  }, [page, search, categoryFilter, conditionFilter, statusFilter]);

  // ── Filter handlers ────────────────────────────────────────────────────
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategoryChange = (value: string) => {
    setCategoryFilter(value);
    setPage(1);
  };

  const handleConditionChange = (value: string) => {
    setConditionFilter(value);
    setPage(1);
  };

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setConditionFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const hasActiveFilters = search || categoryFilter || conditionFilter || statusFilter;

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div>
      <PageHeader
        title="Assets"
        description="View and manage all registered IT assets"
      >
        <Link href="/assets/new">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Register Asset
          </Button>
        </Link>
      </PageHeader>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search */}
            <div className="sm:col-span-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search by ID, serial, model, user..."
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* Category filter */}
            <Select value={categoryFilter} onValueChange={handleCategoryChange}>
              <SelectTrigger>
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All categories</SelectItem>
                {Object.values(ASSET_CATEGORY_CODES).map((code) => (
                  <SelectItem key={code} value={code}>
                    {CATEGORY_LABELS[code]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Condition filter */}
            <Select value={conditionFilter} onValueChange={handleConditionChange}>
              <SelectTrigger>
                <SelectValue placeholder="All conditions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All conditions</SelectItem>
                {Object.values(ASSET_CONDITIONS).map((condition) => (
                  <SelectItem key={condition} value={condition}>
                    {CONDITION_LABELS[condition]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Status filter */}
            <Select value={statusFilter} onValueChange={handleStatusChange}>
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All statuses</SelectItem>
                {Object.values(INVENTORY_STATUSES).map((status) => (
                  <SelectItem key={status} value={status}>
                    {INVENTORY_STATUS_LABELS[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 flex items-center gap-2">
              <Filter className="h-3.5 w-3.5 text-slate-500" />
              <span className="text-xs text-slate-500">
                {totalCount} {totalCount === 1 ? 'asset' : 'assets'} found
              </span>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-blue-600 hover:text-blue-700 ml-auto"
              >
                Clear filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {error && (
            <div className="p-6 text-center text-sm text-red-600">
              <p>Error loading assets: {error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => window.location.reload()}>
                Retry
              </Button>
            </div>
          )}

          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
            </div>
          )}

          {!isLoading && !error && assets.length === 0 && (
            <EmptyState
              icon={<Package className="h-12 w-12" />}
              title={hasActiveFilters ? 'No assets match your filters' : 'No assets registered'}
              description={hasActiveFilters ? 'Try adjusting your search or filters' : 'Start registering IT assets for your branch'}
              action={
                hasActiveFilters ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Link href="/assets/new">
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Register First Asset
                    </Button>
                  </Link>
                )
              }
            />
          )}

          {!isLoading && !error && assets.length > 0 && (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Asset ID</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Category</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Manufacturer / Model</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Serial Number</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Branch</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Condition</th>
                      <th className="px-4 py-3 text-left font-medium text-slate-700">Status</th>
                      <th className="px-4 py-3 text-right font-medium text-slate-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assets.map((asset) => (
                      <tr key={asset.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <code className="text-xs font-mono text-slate-600">{asset.internalAssetId}</code>
                        </td>
                        <td className="px-4 py-3">
                          <CategoryBadge categoryCode={asset.categoryCode} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-900">{asset.manufacturer || '—'}</div>
                          <div className="text-xs text-slate-500">{asset.model || '—'}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{asset.serialNumber || '—'}</td>
                        <td className="px-4 py-3 text-slate-600">{asset.branchName}</td>
                        <td className="px-4 py-3">
                          <ConditionBadge condition={asset.condition} />
                        </td>
                        <td className="px-4 py-3">
                          <InventoryStatusBadge status={asset.inventoryStatus} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/assets/${asset.id}`}>
                            <Button variant="ghost" size="sm">View</Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {assets.map((asset) => (
                  <div key={asset.id} className="p-4 hover:bg-slate-50">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <code className="text-xs font-mono text-slate-600">{asset.internalAssetId}</code>
                        <div className="mt-1 text-sm font-medium text-slate-900 truncate">
                          {asset.manufacturer} {asset.model}
                        </div>
                      </div>
                      <CategoryBadge categoryCode={asset.categoryCode} />
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <ConditionBadge condition={asset.condition} />
                      <InventoryStatusBadge status={asset.inventoryStatus} />
                    </div>
                    <div className="mt-3 flex justify-end">
                      <Link href={`/assets/${asset.id}`}>
                        <Button variant="outline" size="sm">View Details</Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between">
                  <div className="text-xs text-slate-500">
                    Page {page} of {totalPages} • {totalCount} total {totalCount === 1 ? 'asset' : 'assets'}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
