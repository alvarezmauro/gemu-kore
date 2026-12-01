import { createHash } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { z } from "zod";
import sharp from "sharp";
import { loadConsoleSeeds } from "./load";

const webUrl = z.url().refine((v) => {
  const u = new URL(v);
  return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password;
});
export const consoleImageManifest = z
  .strictObject({
    schemaVersion: z.literal(1),
    images: z
      .array(
        z.strictObject({
          key: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
          file: z.string().regex(/^files\/[a-z0-9-]+\.(jpg|png|webp|avif)$/),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
          originalFile: z
            .string()
            .regex(/^originals\/[a-z0-9-]+\.(jpg|png|webp|avif)$/)
            .optional(),
          originalSha256: z
            .string()
            .regex(/^[a-f0-9]{64}$/)
            .optional(),
          normalization: z.literal("contain-white-1200x800-v1").optional(),
          backgroundEdit: z.literal("foreground-matte-white-v1").optional(),
          mimeType: z.enum([
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/avif",
          ]),
          sourcePage: webUrl,
          sourceImage: webUrl,
          author: z.string().max(160).nullable(),
          licenseName: z.string().max(160).nullable(),
          licenseUrl: webUrl.nullable(),
          attribution: z.string().min(1).max(1000),
          retrievedOn: z.iso.date(),
        }),
      )
      .max(200),
    assignments: z
      .array(
        z.strictObject({
          modelSeedKey: z.string().regex(/^model:[a-z0-9.-]+$/),
          imageKey: z.string(),
          match: z.enum(["EXACT_MODEL", "REPRESENTATIVE"]),
          note: z.string().min(1).max(1000),
        }),
      )
      .max(200),
  })
  .superRefine((data, ctx) => {
    const keys = new Set(data.images.map((i) => i.key));
    if (
      keys.size !== data.images.length ||
      new Set(data.images.map((i) => i.file)).size !== data.images.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Duplicate image identity or path.",
      });
    if (
      new Set(data.assignments.map((a) => a.modelSeedKey)).size !==
      data.assignments.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Only one seeded preview per model.",
      });
    for (const a of data.assignments)
      if (!keys.has(a.imageKey))
        ctx.addIssue({
          code: "custom",
          message: "Unresolved image assignment.",
        });
  });

// Offline, bounded files only. The importer never fetches a remote URL.
export async function loadConsoleImageSeeds(seedDirectory: string) {
  const directory = await realpath(resolve(seedDirectory, "images"));
  const manifestPath = resolve(directory, "manifest.json");
  if ((await stat(manifestPath)).size > 2 * 1024 * 1024)
    throw new Error("Image manifest too large.");
  const manifest = consoleImageManifest.parse(
    JSON.parse(await readFile(manifestPath, "utf8")),
  );
  const models = new Set(
    (await loadConsoleSeeds(seedDirectory)).models.map((m) => m.seedKey),
  );
  for (const a of manifest.assignments)
    if (!models.has(a.modelSeedKey)) throw new Error("Unknown model seed key.");
  for (const image of manifest.images) {
    const path = await realpath(resolve(directory, image.file));
    if (!path.startsWith(directory + sep))
      throw new Error("Image escapes seed directory.");
    if ((await stat(path)).size > 25 * 1024 * 1024)
      throw new Error("Seed image too large.");
    const bytes = await readFile(path);
    if (createHash("sha256").update(bytes).digest("hex") !== image.sha256)
      throw new Error("Seed image checksum mismatch.");
    const decoder = sharp(bytes, {
      limitInputPixels: 64_000_000,
      failOn: "warning",
    });
    const metadata = await decoder.metadata();
    if (
      image.normalization &&
      (metadata.width !== 1200 || metadata.height !== 800)
    )
      throw new Error("Normalized preview must be 1200 by 800.");
    if (image.originalFile) {
      const originalPath = await realpath(
        resolve(directory, image.originalFile),
      );
      if (
        !originalPath.startsWith(directory + sep) ||
        (await stat(originalPath)).size > 25 * 1024 * 1024
      )
        throw new Error("Invalid original image location or size.");
      const original = await readFile(originalPath);
      if (
        createHash("sha256").update(original).digest("hex") !==
        image.originalSha256
      )
        throw new Error("Original image checksum mismatch.");
    }
    const formats = {
      "image/jpeg": "jpeg",
      "image/png": "png",
      "image/webp": "webp",
      "image/avif": "heif",
    };
    if (
      metadata.format !== formats[image.mimeType] ||
      !metadata.width ||
      !metadata.height ||
      (metadata.pages ?? 1) !== 1
    )
      throw new Error("Invalid seed image content.");
    await decoder.resize(1, 1).timeout({ seconds: 10 }).toBuffer();
  }
  return { directory, ...manifest };
}
