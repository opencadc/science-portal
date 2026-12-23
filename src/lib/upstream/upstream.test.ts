import { describe, expect, it } from 'vitest';
import { skahaSessionUrl } from './skaha';
import {
  encodeStoragePath,
  storageFilesUrl,
  storageHomeNodeUrl,
  storageUserUrl,
} from './storage';

const SKAHA = 'https://ws-uv.canfar.net/skaha';
const STORAGE = 'https://ws-uv.canfar.net/arc/nodes/home/';

describe('skahaSessionUrl', () => {
  it('builds session, events and logs URLs', () => {
    expect(skahaSessionUrl(SKAHA, 'abc123')).toBe(`${SKAHA}/v1/session/abc123`);
    expect(skahaSessionUrl(SKAHA, 'abc123', 'events')).toBe(
      `${SKAHA}/v1/session/abc123?view=events`,
    );
    expect(skahaSessionUrl(`${SKAHA}/`, 'abc123', 'logs')).toBe(
      `${SKAHA}/v1/session/abc123?view=logs`,
    );
  });

  it('keeps a traversal id inside /v1/session/', () => {
    const url = skahaSessionUrl(SKAHA, '../../image', 'events');
    expect(url).toBe(`${SKAHA}/v1/session/..%2F..%2Fimage?view=events`);
    expect(new URL(url).pathname).toBe('/skaha/v1/session/..%2F..%2Fimage');
  });

  it('cannot inject a query string', () => {
    const url = new URL(skahaSessionUrl(SKAHA, 'x?view=logs#', 'events'));
    expect(url.searchParams.get('view')).toBe('events');
  });
});

describe('encodeStoragePath', () => {
  it('encodes each segment and normalizes slashes', () => {
    expect(encodeStoragePath('a b/c#d')).toBe('a%20b/c%23d');
    expect(encodeStoragePath('/dir//file.txt/')).toBe('dir/file.txt');
    expect(encodeStoragePath('')).toBe('');
  });

  it('rejects . and .. segments', () => {
    expect(encodeStoragePath('..')).toBeNull();
    expect(encodeStoragePath('a/../../b')).toBeNull();
    expect(encodeStoragePath('./a')).toBeNull();
  });

  it('allows names that merely contain dots', () => {
    expect(encodeStoragePath('..hidden/a..b/.env')).toBe('..hidden/a..b/.env');
  });
});

describe('storage URL builders', () => {
  it('builds files URLs and encodes the username', () => {
    expect(storageFilesUrl(STORAGE, 'alice')).toBe(
      'https://ws-uv.canfar.net/arc/nodes/home/users/alice/files',
    );
    expect(storageFilesUrl(STORAGE, 'alice', 'dir/f.txt')).toBe(
      'https://ws-uv.canfar.net/arc/nodes/home/users/alice/files/dir/f.txt',
    );
    expect(storageFilesUrl(STORAGE, '../bob', 'f')).toBe(
      'https://ws-uv.canfar.net/arc/nodes/home/users/..%2Fbob/files/f',
    );
  });

  it('returns null for a traversal path', () => {
    expect(storageFilesUrl(STORAGE, 'alice', '../../bob/files')).toBeNull();
  });

  it('builds quota and home-node URLs', () => {
    expect(storageUserUrl(STORAGE, 'alice', 'quota')).toBe(
      'https://ws-uv.canfar.net/arc/nodes/home/users/alice/quota',
    );
    expect(storageHomeNodeUrl(STORAGE, 'alice')).toBe(
      'https://ws-uv.canfar.net/arc/nodes/home/alice',
    );
    expect(storageHomeNodeUrl(STORAGE, '../x')).toBe(
      'https://ws-uv.canfar.net/arc/nodes/home/..%2Fx',
    );
  });
});
