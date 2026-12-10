// Provisional allowlist: reconcile with backend issue #148 before release.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const schemas = {
  TASK: {
    status: { label: 'Status', options: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] },
    priority: { label: 'Priority', options: ['LOW', 'MEDIUM', 'HIGH'] },
    assigneeId: { label: 'Assignee ID', test: value => uuid.test(value) },
    projectId: { label: 'Project ID', test: value => uuid.test(value) }
  },
  PROJECT: {
    status: { label: 'Status', options: ['ACTIVE', 'COMPLETED', 'ARCHIVED'] },
    search: { label: 'Search', test: value => value.length <= 100 }
  }
};

export function validateFilters(scope, input) {
  const schema = schemas[scope];
  if (!schema || !input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, filters: {}, invalid: ['filters'] };
  }
  const filters = {};
  const invalid = [];
  for (const [key, value] of Object.entries(input)) {
    const field = Object.hasOwn(schema, key) ? schema[key] : null;
    if (!field || typeof value !== 'string' || !value.trim() ||
        !(field.options ? field.options.includes(value) : field.test(value))) {
      invalid.push(key);
    } else {
      filters[key] = value;
    }
  }
  return { valid: invalid.length === 0, filters, invalid };
}

export function readFilters(scope, params) {
  const input = {};
  const duplicates = [];
  for (const key of Object.keys(schemas[scope] ?? {})) {
    const values = params.getAll(key);
    if (values.length > 1) duplicates.push(key);
    else if (values.length === 1) input[key] = values[0];
  }
  const result = validateFilters(scope, input);
  return { ...result, valid: result.valid && !duplicates.length, invalid: [...result.invalid, ...duplicates] };
}

export function writeFilters(scope, current, input) {
  const result = validateFilters(scope, input);
  if (!result.valid) throw new Error('This view contains unsupported filters.');
  const next = new URLSearchParams(current);
  for (const key of Object.keys(schemas[scope])) next.delete(key);
  for (const [key, value] of Object.entries(result.filters)) next.set(key, value);
  next.delete('page');
  return next;
}

export function sameFilters(a, b) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}
