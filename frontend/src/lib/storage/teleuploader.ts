import 'server-only';

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const STORAGE_BUCKETS = [
  'aduan-foto',
  'bukti-pengangkutan',
  'laporan-operasional',
] as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[number];

const MAX_SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

function requiredSetting(env: Record<string, string | undefined>, name: string) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing required storage setting: ${name}`);
  return value;
}

export function createTeleUploaderClient(env: Record<string, string | undefined> = process.env) {
  const endpoint = requiredSetting(env, 'TELEUPLOADER_S3_ENDPOINT');
  const region = requiredSetting(env, 'TELEUPLOADER_S3_REGION');
  const accessKeyId = requiredSetting(env, 'TELEUPLOADER_S3_ACCESS_KEY_ID');
  const secretAccessKey = requiredSetting(env, 'TELEUPLOADER_S3_SECRET_ACCESS_KEY');

  let endpointUrl: URL;
  try {
    endpointUrl = new URL(endpoint);
  } catch {
    throw new Error('TELEUPLOADER_S3_ENDPOINT must be a valid HTTPS URL');
  }

  if (
    endpointUrl.protocol !== 'https:' ||
    endpointUrl.username ||
    endpointUrl.password ||
    endpointUrl.search ||
    endpointUrl.hash
  ) {
    throw new Error('TELEUPLOADER_S3_ENDPOINT must be an HTTPS URL without credentials, query, or fragment');
  }

  return new S3Client({
    endpoint: endpointUrl.toString().replace(/\/$/, ''),
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
}

function assertBucket(bucket: string): asserts bucket is StorageBucket {
  if (!STORAGE_BUCKETS.includes(bucket as StorageBucket)) {
    throw new Error('Unsupported TeleUploader bucket');
  }
}

function assertKey(key: string) {
  if (!key || key.startsWith('/') || key.includes('\0')) {
    throw new Error('Storage object key is invalid');
  }
}

export function createTeleUploaderStorage(clientFactory = createTeleUploaderClient) {
  let client: S3Client | undefined;
  const getClient = () => (client ??= clientFactory());

  return {
    async uploadObject(bucket: StorageBucket, key: string, body: Uint8Array, contentType: string) {
      assertBucket(bucket);
      assertKey(key);
      if (!(body instanceof Uint8Array) || body.byteLength === 0) {
        throw new Error('Storage object body is empty or invalid');
      }
      if (!contentType.trim()) throw new Error('Storage content type is required');

      await getClient().send(
        new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType })
      );
    },

    async downloadObject(bucket: StorageBucket, key: string): Promise<Uint8Array> {
      assertBucket(bucket);
      assertKey(key);

      const { Body } = await getClient().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!Body) throw new Error('TeleUploader returned an empty object body');
      return new Uint8Array(await Body.transformToByteArray());
    },

    async objectExists(bucket: StorageBucket, key: string): Promise<boolean> {
      assertBucket(bucket);
      assertKey(key);

      try {
        await getClient().send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
      } catch (error) {
        const storageError = error as { name?: string; Code?: string; code?: string; $metadata?: { httpStatusCode?: number } };
        if (
          storageError.$metadata?.httpStatusCode === 404 ||
          ['NotFound', 'NoSuchKey', 'Not Found'].includes(
            storageError.name || storageError.Code || storageError.code || ''
          )
        ) {
          return false;
        }
        throw error;
      }
    },

    async createSignedObjectUrl(bucket: StorageBucket, key: string, expiresInSeconds: number) {
      assertBucket(bucket);
      assertKey(key);
      if (
        !Number.isInteger(expiresInSeconds) ||
        expiresInSeconds < 1 ||
        expiresInSeconds > MAX_SIGNED_URL_SECONDS
      ) {
        throw new Error(`Signed URL expiry must be between 1 and ${MAX_SIGNED_URL_SECONDS} seconds`);
      }

      return getSignedUrl(
        getClient(),
        new GetObjectCommand({ Bucket: bucket, Key: key }),
        { expiresIn: expiresInSeconds }
      );
    },

    async deleteObject(bucket: StorageBucket, key: string) {
      assertBucket(bucket);
      assertKey(key);
      await getClient().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}

const storage = createTeleUploaderStorage();

export const uploadObject = storage.uploadObject;
export const downloadObject = storage.downloadObject;
export const objectExists = storage.objectExists;
export const createSignedObjectUrl = storage.createSignedObjectUrl;
export const deleteObject = storage.deleteObject;
