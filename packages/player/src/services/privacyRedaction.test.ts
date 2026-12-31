import { describe, expect, it } from 'vitest';

import {
  redactSensitiveText,
  redactUrl,
  redactUrlPath,
} from './privacyRedaction';

describe('privacyRedaction', () => {
  it('redacts credentials, query strings and fragments from URLs', () => {
    expect(
      redactUrl(
        'https://user:pass@example.com/stream/1?token=secret&expires=123#frag',
      ),
    ).toBe('https://example.com/stream/1?[REDACTED]#[REDACTED]');
    expect(redactUrl('wss://example.com/socket?api_key=secret')).toBe(
      'wss://example.com/socket?[REDACTED]',
    );
    expect(redactUrl('https://example.com/library/track')).toBe(
      'https://example.com/library/track',
    );
  });

  it('redacts URLs inside log text and keeps trailing punctuation', () => {
    const output = redactSensitiveText(
      'GET https://cdn.example.com/a.mp3?token=secret&sig=abc, failed',
    );
    expect(output).toBe('GET https://cdn.example.com/a.mp3?[REDACTED], failed');
    expect(output).not.toContain('secret');
    expect(output).not.toContain('sig=abc');
  });

  it('redacts headers, bearer tokens and sensitive key/value pairs', () => {
    const authorization = redactSensitiveText(
      'Authorization: Bearer abcdef123456789',
    );
    expect(authorization).toBe('Authorization: [REDACTED]');
    expect(authorization).not.toContain('abcdef123456789');

    expect(redactSensitiveText('Bearer abcdef123456789')).toBe(
      'Bearer [REDACTED]',
    );
    expect(redactSensitiveText('token=topsecret')).toBe('token=[REDACTED]');
    expect(redactSensitiveText('{"api_key":"key123"}')).toBe(
      '{api_key:[REDACTED]}',
    );
    expect(redactSensitiveText('password: hunter2')).toBe(
      'password:[REDACTED]',
    );
  });

  it('redacts tokens and credentials embedded in URL paths', () => {
    expect(
      redactUrl('https://apiv2.monochrome.st/stream/x:secret?x=1'),
    ).toBe('https://apiv2.monochrome.st/stream/[REDACTED]?[REDACTED]');
    expect(
      redactUrl(
        'http://127.0.0.1:9100/stream/aHR0cHM6Ly9leGFtcGxlLmNvbS9hLm1wMz90b2tlbj1zZWNyZXQ',
      ),
    ).toBe('http://127.0.0.1:9100/stream/[REDACTED]');
    expect(redactUrlPath('/stream/1.2.3.4/song.mp3')).toBe(
      '/stream/[REDACTED]/song.mp3',
    );
    expect(redactUrlPath('/api/session/0123456789abcdef0123456789abcdef')).toBe(
      '/api/session/[REDACTED]',
    );
    expect(
      redactUrlPath(
        '/api/tracks/3f2b9a1e-8c4d-4e6f-9a1b-2c3d4e5f6a7b/stream',
      ),
    ).toBe('/api/tracks/[REDACTED]/stream');
    expect(redactUrlPath('/api/stream/x%3Asecret')).toBe(
      '/api/stream/[REDACTED]',
    );
    expect(redactUrlPath('/library/track/song-name.mp3')).toBe(
      '/library/track/song-name.mp3',
    );
  });

  it('does not leak credentials in non-http url schemes', () => {
    expect(redactUrl('ftp://user:pass@example.com/a.mp3')).toBe(
      'ftp:[REDACTED]',
    );
    expect(
      redactSensitiveText('failed ftp://user:pass@example.com/a.mp3'),
    ).toBe('failed ftp:[REDACTED]');
  });

  it('leaves harmless log messages intact', () => {
    expect(
      redactSensitiveText('Native playback failure: network timeout'),
    ).toBe('Native playback failure: network timeout');
    expect(redactSensitiveText('Track loaded from /music/a.flac')).toBe(
      'Track loaded from /music/a.flac',
    );
  });
});
