import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const { createIdriveClient, createIdriveStorage, createLocalObjectStorage, shouldUseLocalStorage } = await import(
  new URL('./idrive.ts', import.meta.url).href
);

const config = {
  IDRIVE_S3_ENDPOINT: 'https://storage.example.test/s3',
  IDRIVE_S3_REGION: 'us-east-1',
  IDRIVE_S3_ACCESS_KEY_ID: 'test-access-key',
  IDRIVE_S3_SECRET_ACCESS_KEY: 'test-secret-key',
  IDRIVE_S3_BUCKET: 'dlh',
};

function createTestStorage(respond: (command: unknown) => unknown = () => ({})) {
  const client = createIdriveClient(config);
  const commands: unknown[] = [];
  Object.defineProperty(client, 'send', {
    value: async (command: unknown) => {
      commands.push(command);
      return respond(command);
    },
  });
  return { storage: createIdriveStorage(() => client, () => 'dlh'), commands };
}

test('uploads bytes to the selected private bucket and preserves the nested key and MIME type', async () => {
  const { storage, commands } = createTestStorage();
  const bytes = new Uint8Array([1, 2, 3]);

  await storage.uploadObject('aduan-foto', 'aduan/abc/photo.webp', bytes, 'image/webp');

  const command = commands[0] as { constructor: { name: string }; input: Record<string, unknown> };
  assert.equal(command.constructor.name, 'PutObjectCommand');
  assert.equal(command.input.Bucket, 'dlh');
  assert.equal(command.input.Key, 'aduan-foto/aduan/abc/photo.webp');
  assert.deepEqual(command.input.Body, bytes);
  assert.equal(command.input.ContentType, 'image/webp');
});

test('downloads object bytes without changing the object key', async () => {
  const expected = new Uint8Array([4, 5, 6]);
  const { storage, commands } = createTestStorage(() => ({
    Body: { transformToByteArray: async () => expected },
  }));

  const actual = await storage.downloadObject('bukti-pengangkutan', 'sopir/trip/proof.jpg');

  const command = commands[0] as { constructor: { name: string }; input: Record<string, unknown> };
  assert.equal(command.constructor.name, 'GetObjectCommand');
  assert.equal(command.input.Bucket, 'dlh');
  assert.equal(command.input.Key, 'bukti-pengangkutan/sopir/trip/proof.jpg');
  assert.deepEqual(actual, expected);
});

test('checks object existence and treats only a missing object as absent', async () => {
  const { storage } = createTestStorage();

  assert.equal(await storage.objectExists('aduan-foto', 'aduan/abc/photo.jpg'), true);

  const missing = Object.assign(new Error('Not found'), {
    name: 'NotFound',
    $metadata: { httpStatusCode: 404 },
  });
  const { storage: missingStorage } = createTestStorage(() => {
    throw missing;
  });
  assert.equal(await missingStorage.objectExists('aduan-foto', 'aduan/missing.jpg'), false);

  const denied = Object.assign(new Error('Denied'), {
    name: 'AccessDenied',
    $metadata: { httpStatusCode: 403 },
  });
  const { storage: deniedStorage } = createTestStorage(() => {
    throw denied;
  });
  await assert.rejects(deniedStorage.objectExists('aduan-foto', 'aduan/secret.jpg'), denied);
});

test('creates a short-lived signed URL that preserves and escapes a nested object key', async () => {
  const { storage } = createTestStorage();

  const signedUrl = await storage.createSignedObjectUrl(
    'laporan-operasional',
    'laporan/area 1/foto #1.jpg',
    300
  );
  const parsed = new URL(signedUrl);

  assert.equal(parsed.searchParams.get('X-Amz-Expires'), '300');
  assert.match(parsed.pathname, /\/dlh\/laporan-operasional\/laporan\/area%201\/foto%20%231\.jpg$/);
});

test('deletes only the requested key from its selected bucket', async () => {
  const { storage, commands } = createTestStorage();

  await storage.deleteObject('laporan-operasional', 'laporan/abc/photo.png');

  const command = commands[0] as { constructor: { name: string }; input: Record<string, unknown> };
  assert.equal(command.constructor.name, 'DeleteObjectCommand');
  assert.equal(command.input.Bucket, 'dlh');
  assert.equal(command.input.Key, 'laporan-operasional/laporan/abc/photo.png');
});

test('rejects missing S3 settings before a client can use credentials', () => {
  assert.throws(
    () => createIdriveClient({}),
    /IDRIVE_S3_ENDPOINT/
  );
});

test('rejects non-HTTPS storage endpoints', () => {
  assert.throws(
    () => createIdriveClient({ ...config, IDRIVE_S3_ENDPOINT: 'http://storage.example.test' }),
    /HTTPS/
  );
});

test('rejects signed URL lifetimes outside one to five minutes', async () => {
  const { storage } = createTestStorage();

  await assert.rejects(storage.createSignedObjectUrl('aduan-foto', 'photo.jpg', 0), /expiry/i);
  await assert.rejects(storage.createSignedObjectUrl('aduan-foto', 'photo.jpg', 301), /expiry/i);
});

test.describe('private local storage for development', () => {
  let root: string;

  test.beforeEach(async () => {
    const parent = join(tmpdir(), 'opencode');
    await mkdir(parent, { recursive: true });
    root = await mkdtemp(join(parent, 'silapor-storage-'));
  });

  test.afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  test('isolates buckets and roots and deletes only the requested object', async () => {
    const storage = createLocalObjectStorage(root, 'local-test-secret');
    const other = createLocalObjectStorage(join(root, 'other'), 'other-secret');
    const bytes = new Uint8Array([1, 2, 3]);
    await storage.uploadObject('aduan-foto', 'area 1/foto #1.jpg', bytes, 'image/jpeg');
    await storage.uploadObject('bukti-pengangkutan', 'area 1/foto #1.jpg', bytes, 'image/jpeg');
    assert.deepEqual(await storage.downloadObject('aduan-foto', 'area 1/foto #1.jpg'), bytes);
    assert.equal(await other.objectExists('aduan-foto', 'area 1/foto #1.jpg'), false);
    await storage.deleteObject('aduan-foto', 'area 1/foto #1.jpg');
    assert.equal(await storage.objectExists('aduan-foto', 'area 1/foto #1.jpg'), false);
    assert.equal(await storage.objectExists('bukti-pengangkutan', 'area 1/foto #1.jpg'), true);
    await assert.rejects(storage.downloadObject('aduan-foto', 'missing.jpg'));
  });

  test('reads original bytes and MIME through a signed URL and rejects modified or expired tokens', async (t) => {
    const storage = createLocalObjectStorage(root, 'local-test-secret');
    const bytes = new Uint8Array([4, 5, 6]);
    await storage.uploadObject('aduan-foto', 'area 1/foto #1.jpg', bytes, 'image/jpeg');
    const url = new URL(await storage.createSignedObjectUrl('aduan-foto', 'area 1/foto #1.jpg', 60), 'http://localhost:3002');
    assert.equal(url.pathname, '/api/storage/local');
    const token = url.searchParams.get('token');
    assert.ok(token);
    assert.deepEqual(await storage.readSignedObject(token), { bytes, contentType: 'image/jpeg' });
    await assert.rejects(storage.readSignedObject(`x${token}`));
    await assert.rejects(storage.readSignedObject('invalid-token'));
    await assert.rejects(createLocalObjectStorage(root, 'wrong-secret').readSignedObject(token));
    const now = Date.now();
    t.mock.method(Date, 'now', () => now + 60_000);
    await assert.rejects(storage.readSignedObject(token), /expired/i);
  });

  test('rejects a signed token whose local metadata has a tampered content type', async () => {
    const { createHash } = await import('node:crypto');
    const { writeFile } = await import('node:fs/promises');
    const storage = createLocalObjectStorage(root, 'local-test-secret');
    await storage.uploadObject('aduan-foto', 'photo.jpg', new Uint8Array([1]), 'image/jpeg');
    const url = new URL(await storage.createSignedObjectUrl('aduan-foto', 'photo.jpg', 60), 'http://localhost:3002');
    const meta = join(root, 'aduan-foto', `${createHash('sha256').update('photo.jpg').digest('hex')}.json`);
    await writeFile(meta, JSON.stringify({ contentType: 'text/html\r\nX-Evil: yes' }));
    await assert.rejects(storage.readSignedObject(url.searchParams.get('token')!), /content type/i);
  });

  test('rejects invalid expiry, traversal, unsupported buckets and invalid uploads', async () => {
    const storage = createLocalObjectStorage(root, 'local-test-secret');
    const bytes = new Uint8Array([1]);
    for (const expiry of [0, 301, 1.5]) {
      await assert.rejects(storage.createSignedObjectUrl('aduan-foto', 'photo.jpg', expiry), /expiry/i);
    }
    for (const key of ['../secret', 'folder/../secret', '/secret', 'folder\\secret', 'C:secret', 'a\0b']) {
      await assert.rejects(storage.uploadObject('aduan-foto', key, bytes, 'image/jpeg'));
    }
    await assert.rejects(storage.uploadObject('unknown', 'photo.jpg', bytes, 'image/jpeg'));
    await assert.rejects(storage.uploadObject('aduan-foto', 'photo.jpg', new Uint8Array(), 'image/jpeg'));
    await assert.rejects(storage.uploadObject('aduan-foto', 'photo.jpg', bytes, 'image/jpeg\r\nX-Test: yes'));
    assert.throws(() => createLocalObjectStorage(root, ''), /secret/i);
  });

  test('selects local fallback only in development with no IDrive config at all', () => {
    const env = (overrides: Record<string, string | undefined>) => ({
      NODE_ENV: 'development', ...overrides,
    });
    assert.equal(shouldUseLocalStorage(env({})), true);
    assert.equal(shouldUseLocalStorage(env({ IDRIVE_S3_ENDPOINT: 'https://storage.example.test' })), false);
    assert.equal(shouldUseLocalStorage(env({ IDRIVE_S3_BUCKET: '  ' })), true);
    assert.equal(shouldUseLocalStorage(env({ NODE_ENV: 'production' })), false);
  });

  test('disables local storage in production', (t) => {
    const env: Record<string, string | undefined> = process.env;
    const previous = env.NODE_ENV;
    t.after(() => {
      if (previous === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = previous;
    });
    env.NODE_ENV = 'production';
    assert.throws(() => createLocalObjectStorage(root, 'local-test-secret'), /production/i);
  });
});
