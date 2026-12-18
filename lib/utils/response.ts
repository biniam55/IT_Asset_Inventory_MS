import { NextResponse } from 'next/server';
import type { ApiResponse, PaginatedResponse } from '@/types/api.types';

export function successResponse<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ success: true, data }, { status });
}

export function createdResponse<T>(data: T): NextResponse<ApiResponse<T>> {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export function errorResponse(error: string, status = 400): NextResponse<ApiResponse> {
  return NextResponse.json({ success: false, error }, { status });
}

export function notFoundResponse(resource = 'Resource'): NextResponse<ApiResponse> {
  return NextResponse.json(
    { success: false, error: `${resource} not found` },
    { status: 404 }
  );
}

export function unauthorizedResponse(): NextResponse<ApiResponse> {
  return NextResponse.json(
    { success: false, error: 'Authentication required' },
    { status: 401 }
  );
}

export function forbiddenResponse(message = 'Insufficient permissions'): NextResponse<ApiResponse> {
  return NextResponse.json({ success: false, error: message }, { status: 403 });
}

export function paginatedResponse<T>(
  data: T[],
  pagination: PaginatedResponse<T>['pagination']
): NextResponse<PaginatedResponse<T>> {
  return NextResponse.json({ success: true, data, pagination });
}

export function validationErrorResponse(errors: Record<string, string[]>): NextResponse<ApiResponse> {
  return NextResponse.json(
    { success: false, error: 'Validation failed', details: errors },
    { status: 422 }
  );
}
