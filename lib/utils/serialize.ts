import type { ObjectId } from 'mongodb';

/**
 * Convert a MongoDB ObjectId to a string safely.
 */
export function toId(id: ObjectId | string | undefined | null): string {
  if (!id) return '';
  return id.toString();
}

/**
 * Convert a Date to an ISO string safely.
 */
export function toISOString(date: Date | string | undefined | null): string {
  if (!date) return '';
  if (date instanceof Date) return date.toISOString();
  return date;
}

/**
 * Serialize a MongoDB document by converting ObjectIds and Dates to strings.
 * Used in API route handlers before returning JSON.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeDocument<T extends Record<string, any>>(doc: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(doc)) {
    if (key === '_id') {
      result['id'] = toId(value);
    } else if (value instanceof Date) {
      result[key] = value.toISOString();
    } else if (value && typeof value === 'object' && 'toHexString' in value) {
      // ObjectId
      result[key] = toId(value);
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) => {
        if (item && typeof item === 'object' && 'toHexString' in item) {
          return toId(item);
        }
        return item;
      });
    } else if (value !== null && typeof value === 'object') {
      result[key] = serializeDocument(value);
    } else {
      result[key] = value;
    }
  }

  return result;
}
