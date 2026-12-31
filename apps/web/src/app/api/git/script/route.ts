import { NextResponse } from "next/server";

/**
 * Serves a portable, zero-dependency Node.js 20+ CLI script (`gitphoto-sync.mjs`)
 * that photographers and devs can download in one command and attach to a Git hook
 * or run manually / in GitHub Actions to sync a folder of photos + notes into gitphoto (gitphoto.com).
 */
export async function GET(request: Request) {
  const origin = new URL(request.url).origin;

  const script = `#!/usr/bin/env node
/**
 * gitphoto Git Pro Sync CLI (zero-dependency Node.js 20+)
 * Usage:
 *   GITPHOTO_GIT_TOKEN="poto_git_..." node .git/gitphoto-sync.mjs --trip costa-brava --dir ./albums/costa-brava
 * Optional flags:
 *   --title "Costa Brava en otoño"
 *   --visibility private|shared|public
 *   --prune         Remove remote items deleted from the local folder
 *   --dry-run       Validate manifest and quotas without modifying the trip
 *   --keep-gps      Keep GPS EXIF metadata (stripped by default)
 */
import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const API_BASE = process.env.GITPHOTO_API_URL || "${origin}";
const TOKEN = process.env.GITPHOTO_GIT_TOKEN;

const MIME_MAP = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
};

function getArg(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return fallback;
  return process.argv[idx + 1] ?? fallback;
}

function hasFlag(flag) {
  return process.argv.includes(flag);
}

function safeGit(cmd, fallback) {
  try {
    return execSync(cmd, { encoding: "utf8" }).trim() || fallback;
  } catch {
    return fallback;
  }
}

async function main() {
  if (!TOKEN) {
    console.error("Error: define GITPHOTO_GIT_TOKEN (generado en https://gitphoto.com/account?tab=git).");
    process.exit(1);
  }

  const tripSlug = getArg("--trip");
  const dirArg = getArg("--dir", ".");
  if (!tripSlug) {
    console.error("Uso: node gitphoto-sync.mjs --trip <slug> [--dir ./carpeta] [--title 'Mi viaje'] [--dry-run]");
    process.exit(1);
  }

  const targetDir = path.resolve(dirArg);
  if (!fs.existsSync(targetDir)) {
    console.error("Carpeta no encontrada:", targetDir);
    process.exit(1);
  }

  const tripJsonPath = path.join(targetDir, "trip.json");
  const tripMeta = fs.existsSync(tripJsonPath)
    ? JSON.parse(fs.readFileSync(tripJsonPath, "utf8"))
    : {};

  const entries = fs.readdirSync(targetDir).sort();
  const mediaFiles = [];
  const notes = [];

  for (const filename of entries) {
    const fullPath = path.join(targetDir, filename);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) continue;

    const ext = path.extname(filename).toLowerCase();
    if (ext === ".md") {
      notes.push({
        filename,
        body: fs.readFileSync(fullPath, "utf8"),
        kind: "note",
      });
      continue;
    }

    const mimeType = MIME_MAP[ext];
    if (!mimeType) continue;

    const buffer = fs.readFileSync(fullPath);
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    mediaFiles.push({
      filename,
      fullPath,
      bytes: stat.size,
      mimeType,
      sha256,
    });
  }

  const dryRun = hasFlag("--dry-run");
  const stripGps = !hasFlag("--keep-gps");
  const pruneRemoved = hasFlag("--prune");
  const branch = safeGit("git rev-parse --abbrev-ref HEAD", "main");
  const commitSha = safeGit("git rev-parse HEAD", "0000000");
  const commitMessage = safeGit("git log -1 --pretty=%s", "Sincronización CLI gitphoto");

  console.log(\`gitphoto Git Sync -> trip=\${tripSlug} branch=\${branch} sha=\${commitSha.slice(0, 8)} fotos=\${mediaFiles.length} notas=\${notes.length}\`);

  const uploadedBySha = new Map();

  if (!dryRun && mediaFiles.length > 0) {
    const presignRes = await fetch(\`\${API_BASE}/api/git/presign\`, {
      method: "POST",
      headers: {
        Authorization: \`Bearer \${TOKEN}\`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tripSlug,
        files: mediaFiles.map(({ filename, sha256, bytes, mimeType }) => ({
          filename,
          sha256,
          bytes,
          mimeType,
        })),
      }),
    });

    const presignData = await presignRes.json();
    if (!presignRes.ok) {
      console.error("Error en /api/git/presign:", presignData.error || presignRes.status);
      process.exit(1);
    }

    console.log(\`Deduplicadas: \${presignData.deduplicatedCount} | Nuevas a subir: \${presignData.uploadRequiredCount}\`);

    for (const item of presignData.uploads) {
      uploadedBySha.set(item.sha256, item);
      if (item.status === "upload_required" && item.signedUrl) {
        const local = mediaFiles.find((m) => m.sha256 === item.sha256);
        if (!local) continue;
        const putRes = await fetch(item.signedUrl, {
          method: "PUT",
          headers: { "Content-Type": local.mimeType },
          body: fs.readFileSync(local.fullPath),
        });
        if (!putRes.ok) {
          console.error(\`Error subiendo \${local.filename}: HTTP \${putRes.status}\`);
          process.exit(1);
        }
        console.log(\`  ↑ Subida directa: \${local.filename}\`);
      }
    }
  }

  const manifest = {
    tripSlug,
    tripTitle: getArg("--title") || tripMeta.title || tripSlug.replace(/-/g, " "),
    destination: tripMeta.destination,
    summary: tripMeta.summary,
    visibility: getArg("--visibility") || tripMeta.visibility || "private",
    branch,
    commitSha,
    commitMessage,
    stripGps,
    pruneRemoved,
    dryRun,
    assets: mediaFiles.map((file, idx) => {
      const uploaded = uploadedBySha.get(file.sha256);
      return {
        filename: file.filename,
        sha256: file.sha256,
        bytes: file.bytes,
        mimeType: file.mimeType,
        order: idx,
        storageObjectKey: uploaded?.objectKey,
        publicUrl: uploaded?.publicUrl,
      };
    }),
    notes: notes.map((n, idx) => ({ ...n, order: mediaFiles.length + idx })),
  };

  const syncRes = await fetch(\`\${API_BASE}/api/git/sync\`, {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${TOKEN}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(manifest),
  });

  const syncData = await syncRes.json();
  if (!syncRes.ok) {
    console.error("Error en /api/git/sync:", syncData.error || syncRes.status);
    process.exit(1);
  }

  console.log("✓ Sincronización completada:", JSON.stringify(syncData, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;

  return new NextResponse(script, {
    status: 200,
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Content-Disposition": 'inline; filename="gitphoto-sync.mjs"',
      "Cache-Control": "public, max-age=300",
    },
  });
}
