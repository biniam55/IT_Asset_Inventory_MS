import { Badge } from '@/components/ui/badge';
import {
  CONDITION_LABELS,
  INVENTORY_STATUS_LABELS,
  type AssetCondition,
  type InventoryStatus,
} from '@/lib/constants/conditions';
import { CATEGORY_LABELS, type AssetCategoryCode } from '@/lib/constants/assetCategories';

/**
 * Condition badge — visual indicator for asset physical condition
 */
export function ConditionBadge({ condition }: { condition: AssetCondition }) {
  const variantMap: Record<AssetCondition, 'success' | 'warning' | 'destructive' | 'muted'> = {
    good: 'success',
    fair: 'warning',
    poor: 'warning',
    faulty: 'destructive',
    retired: 'muted',
  };

  return (
    <Badge variant={variantMap[condition]}>
      {CONDITION_LABELS[condition]}
    </Badge>
  );
}

/**
 * Inventory status badge — collection/tracking status
 */
export function InventoryStatusBadge({ status }: { status: InventoryStatus }) {
  const variantMap: Record<InventoryStatus, 'default' | 'warning' | 'destructive' | 'muted'> = {
    inventoried: 'default',
    pending: 'warning',
    missing: 'destructive',
    disposed: 'muted',
  };

  return (
    <Badge variant={variantMap[status]}>
      {INVENTORY_STATUS_LABELS[status]}
    </Badge>
  );
}

/**
 * Category badge — asset type indicator
 */
export function CategoryBadge({ categoryCode }: { categoryCode: AssetCategoryCode }) {
  return (
    <Badge variant="secondary">
      {CATEGORY_LABELS[categoryCode]}
    </Badge>
  );
}
