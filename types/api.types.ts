/**
 * Standard API response envelope
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

/**
 * Standard paginated API response
 */
export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

/**
 * Common query parameters for list endpoints
 */
export interface ListQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Asset list filter parameters
 */
export interface AssetFilterParams extends ListQueryParams {
  branchId?: string;
  categoryCode?: string;
  condition?: string;
  inventoryStatus?: string;
  departmentId?: string;
  inventorySessionId?: string;
  dateFrom?: string;
  dateTo?: string;
}
