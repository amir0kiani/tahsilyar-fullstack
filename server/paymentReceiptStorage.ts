import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createHash, randomUUID } from "node:crypto";
import { ENV } from "./_core/env";

export const MAX_PAYMENT_RECEIPT_BYTES = 5 * 1024 * 1024;
const DOWNLOAD_URL_TTL_SECONDS = 60;

const MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
} as const;

export type SupportedReceiptMime = keyof typeof MIME_EXTENSIONS;

export type ValidatedReceipt = {
  mimeType: SupportedReceiptMime;
  sizeBytes: number;
  sha256: string;
};

function isSupportedMime(value: string): value is SupportedReceiptMime {
  return Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS, value);
}

function hasExpectedFileSignature(
  body: Buffer,
  mimeType: SupportedReceiptMime,
): boolean {
  if (mimeType === "image/jpeg") {
    return body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      body.length >= 8 &&
      body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }
  return body.length >= 5 && body.subarray(0, 5).toString("ascii") === "%PDF-";
}

/** Validate bytes, not just the browser-supplied filename or MIME header. */
export function validatePaymentReceipt(
  body: Buffer,
  declaredMimeType: string,
): ValidatedReceipt {
  if (!Buffer.isBuffer(body) || body.length === 0 || body.length > MAX_PAYMENT_RECEIPT_BYTES) {
    throw new Error("Receipt must be a non-empty file no larger than 5 MB");
  }
  if (!isSupportedMime(declaredMimeType) || !hasExpectedFileSignature(body, declaredMimeType)) {
    throw new Error("Unsupported or invalid receipt file");
  }
  return {
    mimeType: declaredMimeType,
    sizeBytes: body.length,
    sha256: createHash("sha256").update(body).digest("hex"),
  };
}

/**
 * Object keys are generated only by the server. Never accept a key/path from a
 * client request, and never expose the bucket or a permanent object URL.
 */
export function createPaymentReceiptObjectKey(
  userId: number,
  paymentRequestId: number,
  mimeType: SupportedReceiptMime,
): string {
  if (
    !Number.isSafeInteger(userId) || userId <= 0 ||
    !Number.isSafeInteger(paymentRequestId) || paymentRequestId <= 0
  ) {
    throw new Error("Invalid receipt owner");
  }
  return `payment-receipts/${userId}/${paymentRequestId}/${randomUUID()}.${MIME_EXTENSIONS[mimeType]}`;
}

function assertServerGeneratedReceiptKey(objectKey: string): void {
  if (!new RegExp("^payment-receipts/[1-9][0-9]*/[1-9][0-9]*/[0-9a-f-]{36}[.](?:jpg|png|pdf)$").test(objectKey)) {
    throw new Error("Invalid receipt object key");
  }
}

export function isPrivatePaymentReceiptStorageConfigured(): boolean {
  if (
    !ENV.paymentReceiptS3Bucket ||
    !ENV.paymentReceiptS3Region ||
    !ENV.paymentReceiptS3AccessKeyId ||
    !ENV.paymentReceiptS3SecretAccessKey ||
    !ENV.paymentReceiptStoragePrivateConfirmed
  ) return false;
  if (!ENV.paymentReceiptS3Endpoint) return true;
  try {
    return new URL(ENV.paymentReceiptS3Endpoint).protocol === "https:";
  } catch {
    return false;
  }
}

export async function deletePrivatePaymentReceipt(objectKey: string): Promise<void> {
  assertServerGeneratedReceiptKey(objectKey);
  const { client, bucket } = getReceiptS3Client();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
}

function getReceiptS3Client(): { client: S3Client; bucket: string } {
  const {
    paymentReceiptS3Bucket,
    paymentReceiptS3Region,
    paymentReceiptS3Endpoint,
    paymentReceiptS3AccessKeyId,
    paymentReceiptS3SecretAccessKey,
  } = ENV;
  if (
    !paymentReceiptS3Bucket ||
    !paymentReceiptS3Region ||
    !paymentReceiptS3AccessKeyId ||
    !paymentReceiptS3SecretAccessKey ||
    !ENV.paymentReceiptStoragePrivateConfirmed
  ) {
    throw new Error("Private payment receipt storage is not configured");
  }
  if (paymentReceiptS3Endpoint) {
    let endpoint: URL;
    try {
      endpoint = new URL(paymentReceiptS3Endpoint);
    } catch {
      throw new Error("Private payment receipt storage endpoint is invalid");
    }
    if (endpoint.protocol !== "https:") {
      throw new Error("Private payment receipt storage requires HTTPS");
    }
  }
  const client = new S3Client({
    region: paymentReceiptS3Region,
    ...(paymentReceiptS3Endpoint
      ? { endpoint: paymentReceiptS3Endpoint, forcePathStyle: true }
      : {}),
    credentials: {
      accessKeyId: paymentReceiptS3AccessKeyId,
      secretAccessKey: paymentReceiptS3SecretAccessKey,
    },
  });
  return { client, bucket: paymentReceiptS3Bucket };
}

/**
 * Server-only upload. Call only after authenticating the user and verifying
 * that the payment request belongs to them. Bucket must have public access
 * blocked and must not grant anonymous read/list permissions.
 */
export async function uploadPrivatePaymentReceipt(input: {
  objectKey: string;
  body: Buffer;
  mimeType: string;
}): Promise<ValidatedReceipt> {
  assertServerGeneratedReceiptKey(input.objectKey);
  const validated = validatePaymentReceipt(input.body, input.mimeType);
  const { client, bucket } = getReceiptS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.objectKey,
      Body: input.body,
      ContentLength: validated.sizeBytes,
      ContentType: validated.mimeType,
      ContentDisposition: 'attachment; filename="payment-receipt"',
      CacheControl: "private, no-store, max-age=0",
      ServerSideEncryption: "AES256",
      Metadata: { sha256: validated.sha256 },
    }),
  );
  return validated;
}

/**
 * Server-only short-lived download URL. The calling API must first authorize
 * the owner or an admin against the payment request row.
 */
export async function createPrivatePaymentReceiptDownloadUrl(
  objectKey: string,
): Promise<string> {
  assertServerGeneratedReceiptKey(objectKey);
  const { client, bucket } = getReceiptS3Client();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      ResponseContentDisposition: 'attachment; filename="payment-receipt"',
      ResponseCacheControl: "private, no-store, max-age=0",
    }),
    { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
  );
}
