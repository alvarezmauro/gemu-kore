import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { loadConsoleImageSeeds } from "./image-data";

async function main() {
  const manifest = await loadConsoleImageSeeds("prisma/seed-data");
  await mkdir(resolve(manifest.directory, "originals"), { recursive: true });
  const obsolete: string[] = [];
  for (const image of manifest.images) {
    if (image.normalization === "contain-white-1200x800-v1") continue;
    const bytes = await readFile(resolve(manifest.directory, image.file));
    const originalFile = `originals/${image.key}.${image.file.split(".").at(-1)}`;
    await writeFile(resolve(manifest.directory, originalFile), bytes);
    const normalized = await sharp(bytes, { limitInputPixels: 64_000_000 })
      .autoOrient()
      .flatten({ background: "#ffffff" })
      .resize(1200, 800, { fit: "contain", background: "#ffffff" })
      .webp({ quality: 90 })
      .toBuffer();
    const file = `files/${image.key}.webp`;
    await writeFile(resolve(manifest.directory, file), normalized);
    if (file !== image.file) obsolete.push(image.file);
    image.originalFile = originalFile;
    image.originalSha256 = image.sha256;
    image.normalization = "contain-white-1200x800-v1";
    image.file = file;
    image.mimeType = "image/webp";
    image.sha256 = createHash("sha256").update(normalized).digest("hex");
  }
  const path = resolve(manifest.directory, "manifest.json");
  await writeFile(
    path + ".tmp",
    JSON.stringify(
      {
        schemaVersion: manifest.schemaVersion,
        images: manifest.images,
        assignments: manifest.assignments,
      },
      null,
      2,
    ) + "\n",
  );
  await rename(path + ".tmp", path);
  for (const file of obsolete) await unlink(resolve(manifest.directory, file));
  await loadConsoleImageSeeds("prisma/seed-data");
  console.info(
    `Validated ${manifest.images.length} normalized 1200×800 previews; source originals retained.`,
  );
}
void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Normalization failed.",
  );
  process.exitCode = 1;
});
