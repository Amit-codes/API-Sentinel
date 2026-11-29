function sortJson(value) {
  if (Array.isArray(value)) return value.map(sortJson);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortJson(value[key])]));
  }
  return value;
}

export function schemaOf(value) {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) {
    const schemas = new Map();
    for (const item of value) {
      const schema = schemaOf(item);
      schemas.set(JSON.stringify(sortJson(schema)), schema);
    }
    const items = [...schemas.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([, schema]) => schema);
    return { type: 'array', items };
  }
  if (typeof value === 'object') {
    return { type: 'object', properties: Object.fromEntries(Object.keys(value).sort().map((key) => [key, schemaOf(value[key])])) };
  }
  return { type: typeof value };
}

export function compareResponses(baseline, observed) {
  const differences = [];
  if (baseline.statusCode !== observed.statusCode) differences.push(`HTTP status changed from ${baseline.statusCode} to ${observed.statusCode}.`);
  if (JSON.stringify(sortJson(baseline.schema)) !== JSON.stringify(sortJson(schemaOf(observed.body)))) differences.push('Response body schema changed.');
  if (JSON.stringify(sortJson(baseline.responseBody)) !== JSON.stringify(sortJson(observed.body))) differences.push('Normalized response body changed.');
  return differences;
}
