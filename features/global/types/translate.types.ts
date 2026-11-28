/**
 * A translator with plain string keys, the shape the summary builders receive so they stay pure:
 * the server component passes `(key, values) => t(key as Parameters<typeof t>[0], values)`.
 */
export type Translate = (key: string, values?: Record<string, string | number>) => string;
