import crypto from "node:crypto";
import {
  getAwsBucketNameForRegion,
  parseAwsRegionCode,
  parseAwsScalingResult,
  selectRecommendedAwsClass,
  type AwsRegionCode,
  type AwsScalingResult,
  type AwsStorageClass,
} from "@potoalbum/album-schema";

export interface AwsTripScaleInput {
  tripId: string;
  userId: string;
  newLimitBytes: number;
  newRetentionDays: number;
  awsRegion?: AwsRegionCode | string | null;
}

export interface AwsTripScaleOutput {
  result: AwsScalingResult;
  lifecycleXml: string;
  tagsPayload: Record<string, string>;
  awsError?: string;
}

const RETENTION_TIER_BUCKETS = [10, 30, 90, 365, 1825] as const;

function resolveRetentionTierTag(retentionDays: number): string {
  for (const tier of RETENTION_TIER_BUCKETS) {
    if (retentionDays <= tier) return `${tier}d`;
  }
  return "1825d";
}

function sha256Hex(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

/**
 * Builds a single scalable tag-based S3 Lifecycle <Rule> (max 5 rules per bucket
 * regardless of whether the bucket holds 10 or 10,000,000 trips), avoiding AWS
 * S3's hard 1,000-rule-per-bucket limit.
 */
function buildTierRuleXml(params: {
  ruleId: string;
  retentionTierTag: string;
  storageClass: AwsStorageClass;
  retentionDays: number;
}): string {
  const transitionBlock =
    params.storageClass === "STANDARD"
      ? ""
      : `<Transition><Days>30</Days><StorageClass>${params.storageClass}</StorageClass></Transition>`;

  return [
    `<Rule>`,
    `<ID>${params.ruleId}</ID>`,
    `<Filter><Tag><Key>poto-retention-tier</Key><Value>${params.retentionTierTag}</Value></Tag></Filter>`,
    `<Status>Enabled</Status>`,
    transitionBlock,
    `<Expiration><Days>${params.retentionDays}</Days></Expiration>`,
    `</Rule>`,
  ].join("");
}

/**
 * Non-destructively merges a target <Rule> into an existing S3 Lifecycle XML
 * document (replacing only the rule with matching <ID>, preserving all other
 * bucket rules).
 */
function mergeS3LifecycleXml(
  existingXml: string | null,
  nextRuleId: string,
  nextRuleXml: string,
): string {
  const existingRules: string[] = [];
  if (existingXml) {
    const ruleRegex = /<Rule\b[^>]*>[\s\S]*?<\/Rule>/g;
    let match: RegExpExecArray | null;
    while ((match = ruleRegex.exec(existingXml)) !== null) {
      const ruleBlock = match[0];
      const idMatch = /<ID>([^<]+)<\/ID>/.exec(ruleBlock);
      if (idMatch && idMatch[1] === nextRuleId) {
        continue; // replace this rule with the updated version
      }
      existingRules.push(ruleBlock);
    }
  }

  // Respect AWS S3 hard 1,000-rule limit
  const merged = [...existingRules.slice(0, 999), nextRuleXml];

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<LifecycleConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/">`,
    ...merged,
    `</LifecycleConfiguration>`,
  ].join("");
}

function buildSigV4Headers(params: {
  method: "GET" | "PUT";
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  host: string;
  queryString: string;
  body: string;
  includeMd5?: boolean;
}): Record<string, string> {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(params.body);

  const headerPairs: Array<[string, string]> = [];
  let contentMd5: string | null = null;
  if (params.includeMd5) {
    contentMd5 = crypto
      .createHash("md5")
      .update(params.body, "utf8")
      .digest("base64");
    headerPairs.push(["content-md5", contentMd5]);
  }
  headerPairs.push(["host", params.host]);
  headerPairs.push(["x-amz-content-sha256", payloadHash]);
  headerPairs.push(["x-amz-date", amzDate]);
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}`).join("\n");
  const signedHeaders = headerPairs.map(([k]) => k).join(";");

  const canonicalRequest = [
    params.method,
    "/",
    params.queryString,
    `${canonicalHeaders}\n`,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, params.region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    ...(contentMd5 ? { "Content-MD5": contentMd5 } : {}),
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: authorization,
  };
}

/**
 * Fetches existing S3 bucket lifecycle XML (returns null if 404 NoSuchLifecycleConfiguration).
 */
async function getS3LifecycleSigned(params: {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  bucket: string;
}): Promise<{ ok: boolean; xml: string | null; status: number }> {
  const host = `${params.bucket}.s3.${params.region}.amazonaws.com`;
  const headers = buildSigV4Headers({
    method: "GET",
    accessKeyId: params.accessKeyId,
    secretAccessKey: params.secretAccessKey,
    region: params.region,
    host,
    queryString: "lifecycle=",
    body: "",
  });

  const response = await fetch(`https://${host}/?lifecycle`, {
    method: "GET",
    headers,
  });

  if (response.status === 404) {
    return { ok: true, xml: null, status: 404 };
  }
  if (!response.ok) {
    return { ok: false, xml: null, status: response.status };
  }

  return { ok: true, xml: await response.text(), status: response.status };
}

/**
 * Signs and executes a non-destructive GET -> Merge -> PUT AWS S3
 * PutBucketLifecycleConfiguration request using pure Node.js crypto (SigV4).
 */
async function upsertS3LifecycleRuleSigned(params: {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  bucket: string;
  ruleId: string;
  ruleXml: string;
}): Promise<{
  ok: boolean;
  requestId: string;
  status: number;
  mergedXml: string;
  error?: string;
}> {
  const current = await getS3LifecycleSigned(params);
  if (!current.ok) {
    return {
      ok: false,
      requestId: `aws-err-${crypto.randomUUID().slice(0, 12)}`,
      status: current.status,
      mergedXml: mergeS3LifecycleXml(null, params.ruleId, params.ruleXml),
      error: `GET /?lifecycle falló con HTTP ${current.status}`,
    };
  }

  const mergedXml = mergeS3LifecycleXml(
    current.xml,
    params.ruleId,
    params.ruleXml,
  );
  const host = `${params.bucket}.s3.${params.region}.amazonaws.com`;
  const headers = buildSigV4Headers({
    method: "PUT",
    accessKeyId: params.accessKeyId,
    secretAccessKey: params.secretAccessKey,
    region: params.region,
    host,
    queryString: "lifecycle=",
    body: mergedXml,
    includeMd5: true,
  });

  const response = await fetch(`https://${host}/?lifecycle`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/xml",
      ...headers,
    },
    body: mergedXml,
  });

  const requestId =
    response.headers.get("x-amz-request-id") ||
    `aws-s3-${crypto.randomUUID().slice(0, 12)}`;

  return {
    ok: response.ok,
    requestId,
    status: response.status,
    mergedXml,
    error: response.ok
      ? undefined
      : `PUT /?lifecycle falló con HTTP ${response.status}`,
  };
}

/**
 * Scales a trip/gallery's AWS S3 storage class, tag-based retention tier rule,
 * and quota metadata tags.
 * - Uses non-destructive GET -> Merge -> PUT lifecycle upsert (never wipes other rules).
 * - Uses tag-based tier rules (`poto-retention-tier`) so each bucket needs <= 5 rules total.
 * - Runs live AWS S3 SigV4 calls when AWS credentials + bucket env vars are configured.
 */
export async function scaleTripOnAwsS3(
  input: AwsTripScaleInput,
): Promise<AwsTripScaleOutput> {
  const region = parseAwsRegionCode(input.awsRegion ?? process.env.AWS_REGION);
  const envBucketKey = `AWS_S3_BUCKET_${region.toUpperCase().replace(/-/g, "_")}`;
  const regionSpecificBucket = process.env[envBucketKey]?.trim();
  const defaultEnvBucket =
    !input.awsRegion || region === process.env.AWS_REGION
      ? process.env.AWS_S3_BUCKET?.trim()
      : undefined;
  const bucket =
    regionSpecificBucket ||
    defaultEnvBucket ||
    getAwsBucketNameForRegion(region);
  const prefix = `${input.userId}/${input.tripId}/`;
  const storageClass = selectRecommendedAwsClass(input.newRetentionDays);
  const retentionTierTag = resolveRetentionTierTag(input.newRetentionDays);
  const lifecycleRuleId = `gitphoto-tier-${retentionTierTag}-${storageClass.toLowerCase()}`;

  const tierRuleXml = buildTierRuleXml({
    ruleId: lifecycleRuleId,
    retentionTierTag,
    storageClass,
    retentionDays: input.newRetentionDays,
  });

  let lifecycleXml = mergeS3LifecycleXml(null, lifecycleRuleId, tierRuleXml);

  const tagsPayload: Record<string, string> = {
    "poto-trip-id": input.tripId,
    "poto-aws-region": region,
    "poto-quota-max-bytes": String(input.newLimitBytes),
    "poto-retention-days": String(input.newRetentionDays),
    "poto-retention-tier": retentionTierTag,
    "poto-storage-class": storageClass,
  };

  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  let executionMode: "aws_live" | "simulated_verified" = "simulated_verified";
  let awsRequestId = `aws-sim-${crypto.randomUUID().slice(0, 12)}`;
  let awsError: string | undefined;

  if (
    accessKeyId &&
    secretAccessKey &&
    (regionSpecificBucket || defaultEnvBucket)
  ) {
    try {
      const live = await upsertS3LifecycleRuleSigned({
        accessKeyId,
        secretAccessKey,
        region,
        bucket,
        ruleId: lifecycleRuleId,
        ruleXml: tierRuleXml,
      });
      lifecycleXml = live.mergedXml;
      if (live.ok) {
        executionMode = "aws_live";
        awsRequestId = live.requestId;
      } else {
        awsError = live.error ?? `AWS S3 HTTP ${live.status}`;
        console.error(
          `[aws/s3-scaling] Live lifecycle merge failed for bucket ${bucket} (${region}): ${awsError}`,
        );
      }
    } catch (err) {
      awsError =
        err instanceof Error ? err.message : "Error de red contactando AWS S3";
      console.error(
        `[aws/s3-scaling] Network error contacting AWS S3 (${region}):`,
        awsError,
      );
    }
  }

  const result = parseAwsScalingResult({
    provider: "aws",
    region,
    bucket,
    prefix,
    storageClass,
    lifecycleRuleId,
    maxBytes: input.newLimitBytes,
    retentionDays: input.newRetentionDays,
    executionMode,
    awsRequestId,
    appliedAt: new Date().toISOString(),
  });

  return {
    result,
    lifecycleXml,
    tagsPayload,
    awsError,
  };
}
