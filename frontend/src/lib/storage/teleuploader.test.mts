import assert from 'node:assert/strict';
import test from 'node:test';

const { createTeleUploaderClient, createTeleUploaderStorage } = await import(
  new URL('./teleuploader.ts', import.meta.url).href
);

const config = {
  TELEUPLOADER_S3_ENDPOINT: 'https://storage.example.test/s3',
  TELEUPLOADER_S3_REGION: 'us-east-1',
  TELEUPLOADER_S3_ACCESS_KEY_ID: 'test-access-key',
  TELEUPLOADER_S3_SECRET_ACCESS_KEY: 'test-secret-key',
};

function createTestStorage(respond: (command: unknown) => unknown = () => ({})) {
  const client = createTeleUploaderClient(config);
  const commands: unknown[] = [];
  Object.defineProperty(client, 'send', {
    value: async (command: unknown) => {
      commands.push(command);
      return respond(command);
    },
  });
  return { storage: createTeleUploaderStorage(() => client), commands };
}

test('uploads bytes to the selected private bucket and preserves the nested key and MIME type', async () => {
  const { storage, commands } = createTestStorage();
  const bytes = new Uint8Array([1, 2, 3]);

  await storage.uploadObject('aduan-foto', 'aduan/abc/photo.webp', bytes, 'image/webp');

  const command = commands[0] as { constructor: { name: string }; input: Record<string, unknown> };
  assert.equal(command.constructor.name, 'PutObjectCommand');
  assert.equal(command.input.Bucket, 'aduan-foto');
  assert.equal(command.input.Key, 'aduan/abc/photo.webp');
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
  assert.equal(command.input.Bucket, 'bukti-pengangkutan');
  assert.equal(command.input.Key, 'sopir/trip/proof.jpg');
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
  assert.match(parsed.pathname, /laporan-operasional\/laporan\/area%201\/foto%20%231\.jpg$/);
});

test('deletes only the requested key from its selected bucket', async () => {
  const { storage, commands } = createTestStorage();

  await storage.deleteObject('laporan-operasional', 'laporan/abc/photo.png');

  const command = commands[0] as { constructor: { name: string }; input: Record<string, unknown> };
  assert.equal(command.constructor.name, 'DeleteObjectCommand');
  assert.equal(command.input.Bucket, 'laporan-operasional');
  assert.equal(command.input.Key, 'laporan/abc/photo.png');
});

test('rejects missing S3 settings before a client can use credentials', () => {
  assert.throws(
    () => createTeleUploaderClient({}),
    /TELEUPLOADER_S3_ENDPOINT/
  );
});

test('rejects non-HTTPS storage endpoints', () => {
  assert.throws(
    () => createTeleUploaderClient({ ...config, TELEUPLOADER_S3_ENDPOINT: 'http://storage.example.test' }),
    /HTTPS/
  );
});

test('rejects signed URL lifetimes outside one to seven days', async () => {
  const { storage } = createTestStorage();

  await assert.rejects(storage.createSignedObjectUrl('aduan-foto', 'photo.jpg', 0), /expiry/i);
  await assert.rejects(storage.createSignedObjectUrl('aduan-foto', 'photo.jpg', 604801), /expiry/i);
});
