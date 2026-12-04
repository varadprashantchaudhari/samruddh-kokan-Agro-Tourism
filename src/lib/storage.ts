import "server-only";
import { v2 as cloudinary } from "cloudinary";
import sharp from "sharp";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const TARGET_BYTES = 1024 * 1024; // 1 MB
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB raw upload limit before compression

export function cloudinaryEnabled() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Auto-compresses an image buffer so the output is guaranteed <= 1 MB (WebP).
 */
async function compressUnder1MB(input: Buffer): Promise<Buffer> {
  const steps = [
    { width: 1920, quality: 82 },
    { width: 1920, quality: 70 },
    { width: 1600, quality: 65 },
    { width: 1280, quality: 58 },
    { width: 1080, quality: 50 },
    { width: 900, quality: 42 },
  ];

  let out = input;
  for (const step of steps) {
    out = await sharp(input)
      .rotate()
      .resize({ width: step.width, withoutEnlargement: true })
      .webp({ quality: step.quality })
      .toBuffer();
    if (out.length <= TARGET_BYTES) return out;
  }
  return out;
}

function uploadToCloudinary(buf: Buffer, folder: string): Promise<string> {
  configureCloudinary();
  const root = process.env.CLOUDINARY_FOLDER?.trim() || "samruddh-kokan-agro";
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${root}/${folder}`,
        resource_type: "image",
        format: "webp",
      },
      (err, result) => {
        if (err || !result?.secure_url) {
          reject(err ?? new Error("Cloudinary upload failed"));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(buf);
  });
}

/**
 * Compresses any uploaded image to <= 1 MB and uploads it to Cloudinary.
 * In local dev without Cloudinary env vars, saves the compressed image into public/uploads.
 */
export async function saveImage(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!file.type.startsWith("image/")) throw new Error("Only image files are allowed");
  if (file.size > MAX_INPUT_BYTES) throw new Error("Each raw image must be under 15 MB");

  const raw = Buffer.from(await file.arrayBuffer());
  const compressed = await compressUnder1MB(raw);

  if (cloudinaryEnabled()) {
    return uploadToCloudinary(compressed, folder);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Cloudinary storage is not configured (CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET missing)");
  }

  const name = `${folder}/${Date.now()}-${randomBytes(4).toString("hex")}.webp`;
  const dest = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, compressed);
  return `/uploads/${name}`;
}

function extractCloudinaryPublicId(url: string): string | null {
  const marker = "/upload/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  let rest = url.slice(idx + marker.length);
  rest = rest.replace(/^v\d+\//, ""); // strip optional version prefix e.g. v1700000000/
  const dot = rest.lastIndexOf(".");
  return dot === -1 ? rest : rest.slice(0, dot);
}

export async function deleteImage(url: string | null | undefined) {
  if (!url) return;
  try {
    if (url.startsWith("/uploads/")) {
      await unlink(path.join(process.cwd(), "public", url));
    } else if (url.includes("res.cloudinary.com") && cloudinaryEnabled()) {
      const publicId = extractCloudinaryPublicId(url);
      if (publicId) {
        configureCloudinary();
        await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
      }
    }
  } catch {
    // ignore missing files
  }
}
