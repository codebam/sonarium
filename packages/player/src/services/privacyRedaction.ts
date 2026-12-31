const URL_PATTERN = /\b(?:https?|wss?|ftp):\/\/[^\s"'<>]+/gi;
const TRAILING_PUNCTUATION_PATTERN = /[),.;\]}]+$/;
const HEADER_PATTERN =
  /\b(proxy-authorization|authorization|set-cookie|cookie|x-api-key|x-auth-token)\s*[:=]\s*[^\r\n]+/gi;
const BEARER_PATTERN = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const KEY_VALUE_PATTERN =
  /"?\b([A-Za-z0-9_.-]+)"?\s*([:=])\s*(?:"([^"]*)"|'([^']*)'|([^\s&,;}[\]]+))/g;

const IPV4_SEGMENT_PATTERN = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const UUID_SEGMENT_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_TOKEN_PATTERN = /^[0-9a-f]{16,}$/i;
const JWT_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;
const TOKEN_CHARS_PATTERN = /^[A-Za-z0-9_~+-]+={0,2}$/;

const isSensitiveKey = (rawKey: string): boolean => {
  const key = rawKey.toLowerCase();
  if (
    /token|secret|passw|cookie|credential|signature/.test(key) ||
    /^pass$/.test(key) ||
    /^auth(?:orization)?$/.test(key) ||
    /^(?:proxy-)?authorization$/.test(key) ||
    /^(?:api[_-]?key|apikey|x-api-key)$/.test(key) ||
    /^(?:sig|pot|policy|key|key-pair-id|session|sessionid|hdnts)$/.test(key) ||
    /^x-amz-(?:signature|credential|security-token)$/.test(key)
  ) {
    return true;
  }
  return false;
};

const safeDecodeSegment = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

const isIpv4Segment = (value: string): boolean =>
  IPV4_SEGMENT_PATTERN.test(value) &&
  value.split('.').every((part) => {
    const octet = Number(part);
    return octet >= 0 && octet <= 255;
  });

const isSensitivePathSegment = (segment: string): boolean => {
  const decoded = safeDecodeSegment(segment);
  if (!decoded) {
    return false;
  }
  if (decoded.includes(':')) {
    return true;
  }
  if (isIpv4Segment(decoded)) {
    return true;
  }
  if (UUID_SEGMENT_PATTERN.test(decoded)) {
    return true;
  }
  if (HEX_TOKEN_PATTERN.test(decoded)) {
    return true;
  }
  if (decoded.includes('.')) {
    return decoded.length >= 20 && JWT_PATTERN.test(decoded);
  }
  return (
    decoded.length >= 16 &&
    TOKEN_CHARS_PATTERN.test(decoded) &&
    /[A-Z]/.test(decoded) &&
    /[a-z]/.test(decoded) &&
    /\d/.test(decoded)
  );
};

/**
 * Redact tokens and credentials that providers embed in URL path segments
 * (stream signatures, caller IPs, encoded upstream URLs, session ids) while
 * keeping ordinary readable paths intact.
 */
export const redactUrlPath = (path: string): string => {
  if (!path) {
    return path;
  }
  return path
    .split('/')
    .map((segment) =>
      segment && isSensitivePathSegment(segment) ? '[REDACTED]' : segment,
    )
    .join('/');
};

/**
 * Keep the origin and readable path useful for debugging while dropping
 * credentials, path tokens, query strings and fragments.
 */
export const redactUrl = (input: string): string => {
  const trimmed = input.trim();
  if (!trimmed) {
    return input;
  }
  try {
    const url = new URL(trimmed);
    if (
      url.protocol === 'http:' ||
      url.protocol === 'https:' ||
      url.protocol === 'ws:' ||
      url.protocol === 'wss:'
    ) {
      const path = redactUrlPath(url.pathname || '/');
      const query = url.search ? '?[REDACTED]' : '';
      const hash = url.hash ? '#[REDACTED]' : '';
      return `${url.protocol}//${url.host}${path}${query}${hash}`;
    }
    if (url.protocol === 'blob:' || url.protocol === 'data:') {
      return `${url.protocol}[REDACTED]`;
    }
    if (url.protocol === 'file:') {
      return `file://${url.host}${url.pathname}`;
    }
    if (url.username || url.password) {
      return `${url.protocol}[REDACTED]`;
    }
    return trimmed;
  } catch {
    return trimmed.includes('://') || trimmed.startsWith('//')
      ? '[REDACTED_URL]'
      : trimmed;
  }
};

/**
 * Redact URLs, path tokens, query strings, bearer credentials and sensitive
 * key/value pairs from arbitrary text before it is logged, displayed or
 * exported.
 */
export const redactSensitiveText = (input: string): string => {
  if (!input) {
    return input;
  }

  const withoutUrls = input.replace(URL_PATTERN, (raw) => {
    const trailing = raw.match(TRAILING_PUNCTUATION_PATTERN)?.[0] ?? '';
    const url = trailing ? raw.slice(0, -trailing.length) : raw;
    return `${redactUrl(url)}${trailing}`;
  });

  const withoutHeaders = withoutUrls.replace(
    HEADER_PATTERN,
    (_match, name: string) => `${name}: [REDACTED]`,
  );

  const withoutBearer = withoutHeaders.replace(
    BEARER_PATTERN,
    (_match, scheme: string) => `${scheme} [REDACTED]`,
  );

  return withoutBearer.replace(
    KEY_VALUE_PATTERN,
    (match, key: string, separator: string) =>
      isSensitiveKey(key) ? `${key}${separator}[REDACTED]` : match,
  );
};
