import crypto from "node:crypto";
import {
  AWS_REGION_CATALOG,
  R2_JURISDICTION_CATALOG,
  getAwsBucketNameForRegion,
  getR2BucketNameForJurisdiction,
  parseAwsRegionCode,
  parseR2Jurisdiction,
  type AwsRegionCode,
  type R2Jurisdiction,
  type StorageBackend,
} from "@potoalbum/album-schema";

export interface ConfiguredStorageCapabilities {
  /** True if at least one live AWS S3 regional bucket or Cloudflare R2 bucket is configured */
  hasAnyLiveBackend: boolean;
  /** AWS regions with live credentials + configured bucket env var */
  awsRegionsLive: AwsRegionCode[];
  /** Cloudflare R2 jurisdictions ("eu" | "global") with live credentials + bucket env var */
  r2JurisdictionsLive: R2Jurisdiction[];
}

export interface S3CompatibleTarget {
  backend: StorageBackend;
  providerTag: "aws" | "cloudflare-r2";
  /** Signing region: AWS region code (e.g. eu-west-1) or "auto" for Cloudflare R2 */
  signingRegion: string;
  /** Logical display region: AWS region code or R2 jurisdiction ("eu" | "global") */
  logicalRegion: string;
  bucket: string;
  /** Hostname without protocol (e.g. <bucket>.s3.<region>.amazonaws.com or <accountId>.r2.cloudflarestorage.com) */
  endpointHost: string;
  /** True for Cloudflare R2 (`/<bucket>/<key>`), false for AWS virtual-hosted (`/<key>`) */
  pathStyle: boolean;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
}

function sha256Hex(content: Buffer | string): string {
  return crypto.createHash("sha256").update(content).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeObjectPath(objectKey: string): string {
  return objectKey
    .split("/")
    .map((segment) => encodeRfc3986(segment))
    .join("/");
}

/**
 * Resolves live S3-compatible credentials and endpoint for either:
 * - Cloudflare R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_*`)
 * - AWS S3 real (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET_*`)
 *
 * Returns `null` when live secrets are not configured so callers can fall back
 * cleanly to Supabase Storage in local/staging environments.
 */
export function resolveS3CompatibleTarget(params: {
  storageBackend: StorageBackend;
  awsRegion?: AwsRegionCode | string | null;
  r2Jurisdiction?: R2Jurisdiction | string | null;
}): S3CompatibleTarget | null {
  if (params.storageBackend === "cloudflare_r2") {
    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    const jurisdiction = parseR2Jurisdiction(params.r2Jurisdiction);
    const bucket =
      (jurisdiction === "eu"
        ? process.env.R2_BUCKET_EU?.trim()
        : process.env.R2_BUCKET_GLOBAL?.trim()) ||
      process.env.R2_BUCKET?.trim();

    if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
      return null;
    }

    const publicBaseUrl = (
      (jurisdiction === "eu"
        ? process.env.R2_PUBLIC_URL_EU?.trim()
        : process.env.R2_PUBLIC_URL_GLOBAL?.trim()) ||
      process.env.R2_PUBLIC_URL?.trim() ||
      process.env.NEXT_PUBLIC_MEDIA_CDN_URL?.trim() ||
      `https://media.gitphoto.com`
    ).replace(/\/+$/, "");

    // Cloudflare R2 requires the jurisdiction-specific endpoint (`<accountId>.eu.r2.cloudflarestorage.com`)
    // for EU-jurisdiction buckets, and `<accountId>.r2.cloudflarestorage.com` for default/global buckets.
    const endpointHost =
      jurisdiction === "eu"
        ? `${accountId}.eu.r2.cloudflarestorage.com`
        : `${accountId}.r2.cloudflarestorage.com`;

    return {
      backend: "cloudflare_r2",
      providerTag: "cloudflare-r2",
      signingRegion: "auto",
      logicalRegion: jurisdiction,
      bucket,
      endpointHost,
      pathStyle: true,
      accessKeyId,
      secretAccessKey,
      publicBaseUrl,
    };
  }

  // AWS S3 real (multi-region)
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const region = parseAwsRegionCode(params.awsRegion ?? process.env.AWS_REGION);
  const envKeySuffix = region.toUpperCase().replace(/-/g, "_");
  const regionBucket = process.env[`AWS_S3_BUCKET_${envKeySuffix}`]?.trim();
  const fallbackBucket =
    !params.awsRegion || region === process.env.AWS_REGION
      ? process.env.AWS_S3_BUCKET?.trim()
      : undefined;
  const bucket = regionBucket || fallbackBucket;

  if (!accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  const publicBaseUrl = (
    process.env[`AWS_S3_PUBLIC_URL_${envKeySuffix}`]?.trim() ||
    process.env.AWS_S3_PUBLIC_URL?.trim() ||
    `https://${bucket}.s3.${region}.amazonaws.com`
  ).replace(/\/+$/, "");

  return {
    backend: "aws_s3",
    providerTag: "aws",
    signingRegion: region,
    logicalRegion: region,
    bucket,
    endpointHost: `${bucket}.s3.${region}.amazonaws.com`,
    pathStyle: false,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
  };
}

/**
 * Inspects server environment variables to report which AWS S3 regions and
 * Cloudflare R2 jurisdictions have live buckets + credentials configured.
 * Safe to serialize to client UI (contains only region/jurisdiction IDs, never secrets).
 */
export function getConfiguredStorageCapabilities(): ConfiguredStorageCapabilities {
  const awsRegionsLive: AwsRegionCode[] = [];
  for (const spec of AWS_REGION_CATALOG) {
    if (
      resolveS3CompatibleTarget({
        storageBackend: "aws_s3",
        awsRegion: spec.code,
      })
    ) {
      awsRegionsLive.push(spec.code);
    }
  }

  const r2JurisdictionsLive: R2Jurisdiction[] = [];
  for (const spec of R2_JURISDICTION_CATALOG) {
    if (
      resolveS3CompatibleTarget({
        storageBackend: "cloudflare_r2",
        r2Jurisdiction: spec.code,
      })
    ) {
      r2JurisdictionsLive.push(spec.code);
    }
  }

  return {
    hasAnyLiveBackend:
      awsRegionsLive.length > 0 || r2JurisdictionsLive.length > 0,
    awsRegionsLive,
    r2JurisdictionsLive,
  };
}

export function getDisplayBucketAndRegion(params: {
  storageBackend: StorageBackend;
  awsRegion?: AwsRegionCode | string | null;
  r2Jurisdiction?: R2Jurisdiction | string | null;
}): { bucket: string; region: string; provider: "aws" | "cloudflare-r2" } {
  if (params.storageBackend === "cloudflare_r2") {
    const jurisdiction = parseR2Jurisdiction(params.r2Jurisdiction);
    return {
      bucket: getR2BucketNameForJurisdiction(jurisdiction),
      region: jurisdiction,
      provider: "cloudflare-r2",
    };
  }
  const region = parseAwsRegionCode(params.awsRegion);
  return {
    bucket: getAwsBucketNameForRegion(region),
    region,
    provider: "aws",
  };
}

/**
 * Creates a standard AWS Signature Version 4 query-string presigned PUT URL
 * compatible with BOTH AWS S3 and Cloudflare R2 (zero external SDK deps).
 *
 * Security hardening: signs exact `content-length` (and `content-type` when provided)
 * so AWS S3 / Cloudflare R2 cryptographically reject any PUT whose byte length
 * differs from the server-approved quota allocation.
 */
export function createS3PresignedPutUrl(params: {
  target: S3CompatibleTarget;
  objectKey: string;
  contentLength: number;
  contentType?: string;
  expiresSeconds?: number;
}): { signedUrl: string; publicUrl: string } {
  const expires = Math.min(3600, Math.max(60, params.expiresSeconds ?? 900));
  const exactLength = Math.max(1, Math.floor(params.contentLength));
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${params.target.signingRegion}/s3/aws4_request`;

  const encodedKey = encodeObjectPath(params.objectKey);
  const canonicalUri = params.target.pathStyle
    ? `/${encodeRfc3986(params.target.bucket)}/${encodedKey}`
    : `/${encodedKey}`;

  const headerPairs: Array<[string, string]> = [
    ["content-length", String(exactLength)],
    ["host", params.target.endpointHost],
  ];
  if (params.contentType?.trim()) {
    headerPairs.push(["content-type", params.contentType.trim()]);
  }
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const signedHeaders = headerPairs.map(([k]) => k).join(";");
  const canonicalHeaders = `${headerPairs.map(([k, v]) => `${k}:${v}`).join("\n")}\n`;

  const queryParams: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${params.target.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalQueryString = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${params.target.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.target.signingRegion);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const signedUrl = `https://${params.target.endpointHost}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
  const publicUrl = `${params.target.publicBaseUrl}/${params.objectKey}`;

  return { signedUrl, publicUrl };
}

/**
 * Executes a signed server-side DELETE against AWS S3 or Cloudflare R2 so
 * deleted media objects are physically removed and stop incurring storage costs.
 */
export async function deleteS3CompatibleObject(params: {
  target: S3CompatibleTarget;
  objectKey: string;
}): Promise<{ ok: boolean; status: number }> {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex("");
  const credentialScope = `${dateStamp}/${params.target.signingRegion}/s3/aws4_request`;

  const encodedKey = encodeObjectPath(params.objectKey);
  const canonicalUri = params.target.pathStyle
    ? `/${encodeRfc3986(params.target.bucket)}/${encodedKey}`
    : `/${encodedKey}`;

  const headerPairs: Array<[string, string]> = [
    ["host", params.target.endpointHost],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
  ];
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}`).join("\n");
  const signedHeaders = headerPairs.map(([k]) => k).join(";");

  const canonicalRequest = [
    "DELETE",
    canonicalUri,
    "",
    `${canonicalHeaders}\n`,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${params.target.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.target.signingRegion);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.target.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(
    `https://${params.target.endpointHost}${canonicalUri}`,
    {
      method: "DELETE",
      headers: {
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate,
        Authorization: authorization,
      },
    },
  );

  // 204 No Content or 404 Not Found both mean object no longer occupies space
  return {
    ok: response.ok || response.status === 404,
    status: response.status,
  };
}

/**
 * Executes a signed server-side PUT upload of a Buffer to AWS S3 or Cloudflare R2,
 * returning its verified SHA-256 digest and public URL (used during S3 -> R2 migrations).
 */
export async function putBufferToS3Compatible(params: {
  target: S3CompatibleTarget;
  objectKey: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}): Promise<{
  ok: boolean;
  status: number;
  sha256: string;
  etag: string | null;
  publicUrl: string;
}> {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(params.body);
  const credentialScope = `${dateStamp}/${params.target.signingRegion}/s3/aws4_request`;

  const encodedKey = encodeObjectPath(params.objectKey);
  const canonicalUri = params.target.pathStyle
    ? `/${encodeRfc3986(params.target.bucket)}/${encodedKey}`
    : `/${encodedKey}`;

  const cacheControl =
    params.cacheControl ?? "public, max-age=31536000, immutable";
  const headerPairs: Array<[string, string]> = [
    ["cache-control", cacheControl],
    ["content-type", params.contentType],
    ["host", params.target.endpointHost],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
  ];
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}`).join("\n");
  const signedHeaders = headerPairs.map(([k]) => k).join(";");

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    `${canonicalHeaders}\n`,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${params.target.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.target.signingRegion);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.target.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(
    `https://${params.target.endpointHost}${canonicalUri}`,
    {
      method: "PUT",
      headers: {
        "Cache-Control": cacheControl,
        "Content-Type": params.contentType,
        "x-amz-content-sha256": payloadHash,
        "x-amz-date": amzDate,
        Authorization: authorization,
      },
      body: new Uint8Array(params.body),
    },
  );

  return {
    ok: response.ok,
    status: response.status,
    sha256: payloadHash,
    etag: response.headers.get("etag"),
    publicUrl: `${params.target.publicBaseUrl}/${params.objectKey}`,
  };
}
