/** Minimal JSON-Schema subset validator used to check tool arguments. */

export interface JsonSchema {
  type?: "string" | "number" | "integer" | "boolean" | "object" | "array" | "any";
  description?: string;
  title?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  items?: JsonSchema;
  enum?: Array<string | number | boolean>;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  default?: unknown;
}

export type ValidationOutcome =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; errors: string[] };

function typeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function check(value: unknown, schema: JsonSchema, path: string, errors: string[]): unknown {
  if (schema.type === undefined || schema.type === "any") {
    // no type constraint
  } else if (schema.type === "integer") {
    if (typeof value !== "number" || !Number.isInteger(value)) {
      errors.push(`${path} must be an integer (got ${typeOf(value)})`);
      return value;
    }
  } else if (schema.type === "number") {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      errors.push(`${path} must be a number (got ${typeOf(value)})`);
      return value;
    }
  } else if (schema.type === "array") {
    if (!Array.isArray(value)) {
      errors.push(`${path} must be an array (got ${typeOf(value)})`);
      return value;
    }
  } else if (schema.type === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(`${path} must be an object (got ${typeOf(value)})`);
      return value;
    }
  } else if (typeof value !== schema.type) {
    errors.push(`${path} must be ${schema.type} (got ${typeOf(value)})`);
    return value;
  }

  if (schema.enum && !schema.enum.includes(value as string | number | boolean)) {
    errors.push(`${path} must be one of: ${schema.enum.join(", ")}`);
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path} must be >= ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path} must be <= ${schema.maximum}`);
  }
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${path} must be at least ${schema.minLength} characters`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path} must be at most ${schema.maxLength} characters`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path} must have at least ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${path} must have at most ${schema.maxItems} items`);
    if (schema.items) {
      return value.map((item, index) => check(item, schema.items as JsonSchema, `${path}[${index}]`, errors));
    }
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    const props = schema.properties ?? {};
    for (const [key, propSchema] of Object.entries(props)) {
      const present = Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined;
      if (!present) {
        if (propSchema.default !== undefined) record[key] = propSchema.default;
        continue;
      }
      record[key] = check(record[key], propSchema, `${path}.${key}`, errors);
    }
    for (const key of schema.required ?? []) {
      const present = Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined && record[key] !== null;
      if (!present) errors.push(`${path}.${key} is required`);
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(record)) {
        if (!(key in props)) errors.push(`${path}.${key} is not a known argument`);
      }
    }
    return record;
  }
  return value;
}

export function validateArguments(schema: JsonSchema, args: unknown): ValidationOutcome {
  const errors: string[] = [];
  if ((args !== null && typeof args !== "object") || Array.isArray(args)) {
    return { ok: false, errors: ["arguments must be an object"] };
  }
  const value = check(args ?? {}, schema, "arguments", errors) as Record<string, unknown>;
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value };
}
