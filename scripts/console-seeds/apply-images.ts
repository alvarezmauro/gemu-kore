import { loadEnvConfig } from "@next/env";
import { createReadStream } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { parseArgs } from "node:util";
import { loadConsoleImageSeeds } from "./image-data";
import {
  prepareUpload,
  uploadDescription,
} from "../../src/server/assets/processing";
import { getDatabase, disconnectDatabase } from "../../src/server/db/client";
import {
  withTransaction,
  type TransactionClient,
} from "../../src/server/db/transaction";
import { Prisma } from "../../src/server/db/generated/client";
import { lockCatalogWrites } from "../../src/server/repositories/catalog/management";
import { getObjectStorage } from "../../src/server/storage";
import { createObjectLocator } from "../../src/server/storage/objects";

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      "dry-run": { type: "boolean" },
      "replace-seeded": { type: "boolean" },
      validate: { type: "boolean" },
    },
  });
  const manifest = await loadConsoleImageSeeds("prisma/seed-data");
  if (values.validate) {
    console.info(
      `Image seeds valid: ${manifest.images.length} files, ${manifest.assignments.length} model previews. No database or network access.`,
    );
    return;
  }
  if (!values.email)
    throw new Error("Provide the verified administrator email.");
  // Next sets NODE_ENV itself; this explicit operator CLI must supply its local default.
  if (!process.env.NODE_ENV)
    Object.assign(process.env, { NODE_ENV: "development" });
  loadEnvConfig(process.cwd(), process.env.NODE_ENV === "development");
  const email = values.email.trim().toLowerCase();
  async function authorize(tx: TransactionClient) {
    const user = await tx.user.findUnique({ where: { email } });
    const grant = await tx.accessGrant.findUnique({ where: { email } });
    if (!user?.emailVerified || !grant?.enabled || grant.role !== "ADMIN")
      throw new Error("A current verified administrator is required.");
    return user;
  }
  // Review all targets before uploading bytes; never replace an existing preview.
  await withTransaction(async (tx) => {
    await lockCatalogWrites(tx);
    await authorize(tx);
    for (const a of manifest.assignments) {
      const model = await tx.consoleModel.findUnique({
        where: { seedKey: a.modelSeedKey },
        include: {
          assets: {
            where: { role: { in: ["PREVIEW", "COVER", "GALLERY"] } },
            include: { asset: true },
          },
        },
      });
      if (!model || model.archivedAt)
        throw new Error(`Model unavailable: ${a.modelSeedKey}`);
      const expectedHash = manifest.images.find(
        (image) => image.key === a.imageKey,
      )!.sha256;
      for (const use of model.assets) {
        const data = use.asset.metadata as {
          data?: { sourceSha256?: string };
        } | null;
        if (
          use.publicApproved ||
          (!values["replace-seeded"] &&
            data?.data?.sourceSha256 !== expectedHash)
        )
          throw new Error(
            "Existing preview replacement requires explicit review.",
          );
      }
      if (
        model.assets.some(
          (use) =>
            (
              use.asset.metadata as {
                data?: { consoleSeedImageKey?: string };
              } | null
            )?.data?.consoleSeedImageKey !== a.imageKey,
        )
      )
        throw new Error(`Existing preview requires review: ${model.name}`);
    }
  });
  if (values["dry-run"]) {
    console.info(
      `Dry run: ${manifest.images.length} image files validated; ${manifest.assignments.length} targets checked. No changes.`,
    );
    return;
  }
  const displayIds = new Map<string, string>();
  const storage = getObjectStorage();
  for (const image of manifest.images) {
    const existing = await getDatabase().asset.findFirst({
      where: {
        deliveryClass: "DISPLAY",
        state: "READY",
        AND: [
          {
            metadata: {
              path: ["data", "consoleSeedImageKey"],
              equals: image.key,
            },
          },
          {
            metadata: { path: ["data", "sourceSha256"], equals: image.sha256 },
          },
        ],
        transformMetadata: { path: ["data", "variant"], equals: "display" },
      },
    });
    if (existing) {
      const data = existing.metadata as { data?: { sourceSha256?: string } };
      if (data.data?.sourceSha256 !== image.sha256)
        throw new Error(
          "Changed seed image requires explicit replacement review.",
        );
      displayIds.set(image.key, existing.id);
      continue;
    }
    const id = randomUUID();
    const prepared = await prepareUpload(
      Readable.toWeb(
        createReadStream(resolve(manifest.directory, image.file)),
      ) as ReadableStream<Uint8Array>,
      uploadDescription(
        image.mimeType,
        encodeURIComponent(image.file.split("/").at(-1)!),
      ),
      id,
      AbortSignal.timeout(60_000),
    );
    if (prepared.artifacts[0].sha256 !== image.sha256) {
      await prepared.cleanup();
      throw new Error("Seed image changed after validation.");
    }
    const artifacts = prepared.artifacts.map((a) => ({
      ...a,
      ...createObjectLocator(a.id, a.mimeType),
    }));
    const metadata = {
      schemaVersion: 1,
      data: {
        consoleSeedImageKey: image.key,
        sourceSha256: image.sha256,
        sourceImage: image.sourceImage,
        normalization: image.normalization ?? null,
        originalSourceSha256: image.originalSha256 ?? image.sha256,
        backgroundEdit: image.backgroundEdit ?? null,
      },
    };
    const created: typeof artifacts = [];
    try {
      await withTransaction(async (tx) => {
        const actor = await authorize(tx);
        for (const a of artifacts)
          await tx.asset.create({
            data: {
              id: a.id,
              kind: "IMAGE",
              scope: "CATALOG",
              state: "PENDING",
              deliveryClass: a.variant === "original" ? "ORIGINAL" : "DISPLAY",
              storageNamespace: a.storageNamespace,
              objectKey: a.objectKey,
              mimeType: a.mimeType,
              sizeBytes: BigInt(a.sizeBytes),
              sha256: a.sha256,
              width: a.width,
              height: a.height,
              originalFilename: image.file.split("/").at(-1),
              sourceType: image.backgroundEdit ? "AI_ASSISTED" : "CURATED",
              provider: new URL(image.sourcePage).hostname,
              sourceUrl: image.sourcePage,
              author: image.author,
              licenseName: image.licenseName,
              licenseUrl: image.licenseUrl,
              attribution: image.attribution,
              usageRestrictions:
                "Private catalog reference. Public use requires a separate rights review.",
              retrievedAt: new Date(image.retrievedOn + "T00:00:00Z"),
              rightsStatus: "UNKNOWN",
              publicSafe: false,
              uploadedById: actor.id,
              metadata,
              transformMetadata: {
                schemaVersion: 1,
                data: {
                  variant: a.variant,
                  operation:
                    a.variant === "original"
                      ? "original"
                      : "metadata-stripped-webp",
                },
              },
            },
          });
      });
      created.push(...artifacts);
      for (const a of artifacts)
        await storage.put({
          locator: a,
          openBody: () => createReadStream(a.path),
          sizeBytes: a.sizeBytes,
          contentType: a.mimeType,
          metadata: { assetId: a.id, sha256: a.sha256 },
        });
      await withTransaction(async (tx) => {
        await authorize(tx);
        for (const a of artifacts) {
          if (a.variant !== "original")
            await tx.assetDependency.create({
              data: {
                derivedAssetId: a.id,
                sourceAssetId: id,
                purpose: "RESIZE",
              },
            });
          await tx.asset.update({
            where: { id: a.id },
            data: { state: "READY" },
          });
        }
      });
      displayIds.set(
        image.key,
        artifacts.find((a) => a.variant === "display")!.id,
      );
    } catch (error) {
      // Leave explicit failed reservations for normal reference-aware cleanup.
      if (created.length)
        await getDatabase().asset.updateMany({
          where: { id: { in: created.map((a) => a.id) }, state: "PENDING" },
          data: { state: "FAILED" },
        });
      throw error;
    } finally {
      await prepared.cleanup();
    }
  }
  let attached = 0;
  await withTransaction(
    async (tx) => {
      await lockCatalogWrites(tx);
      const actor = await authorize(tx);
      for (const a of manifest.assignments) {
        const model = await tx.consoleModel.findUnique({
          where: { seedKey: a.modelSeedKey },
          include: {
            assets: {
              where: { role: { in: ["PREVIEW", "COVER", "GALLERY"] } },
              include: { asset: true },
            },
          },
        });
        if (!model || model.archivedAt) throw new Error("Model unavailable.");
        const assetId = displayIds.get(a.imageKey)!;
        const previous = model.assets[0];
        if (model.assets.length > 1)
          throw new Error("Multiple preview uses require review.");
        if (previous?.assetId === assetId) continue;
        if (previous) {
          const data = previous.asset.metadata as {
            data?: { consoleSeedImageKey?: string };
          } | null;
          if (
            !values["replace-seeded"] ||
            previous.publicApproved ||
            previous.role !== "PREVIEW" ||
            data?.data?.consoleSeedImageKey !== a.imageKey
          )
            throw new Error("Concurrent preview change requires review.");
        }
        const caption =
          (a.match === "REPRESENTATIVE"
            ? "Representative image — "
            : "Model reference — ") + a.note;
        const use = previous
          ? await tx.catalogAsset.update({
              where: { id: previous.id },
              data: { assetId },
            })
          : await tx.catalogAsset.create({
              data: {
                consoleModelId: model.id,
                assetId,
                role: "PREVIEW",
                isPrimary: true,
                caption,
                altText: caption,
                publicApproved: false,
              },
            });
        await tx.consoleModel.update({
          where: { id: model.id, revision: model.revision },
          data: { revision: { increment: 1 } },
        });
        await tx.metadataChange.create({
          data: {
            consoleModelId: model.id,
            fieldPath: "preview",
            before: previous
              ? { catalogAssetId: previous.id, assetId: previous.assetId }
              : Prisma.JsonNull,
            after: { catalogAssetId: use.id, assetId, match: a.match },
            rootRevision: model.revision + 1,
            actorId: actor.id,
            origin: "SEED",
            sourceSnapshot: {
              schemaVersion: 1,
              data: {
                assignment: a,
                image: manifest.images.find((i) => i.key === a.imageKey)!,
              },
            },
          },
        });
        attached++;
      }
    },
    { timeout: 30_000 },
  );
  console.info(
    `Image import complete: ${attached} previews attached; ${manifest.assignments.length - attached} preserved.`,
  );
}
void main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error && !("code" in error)
        ? error.message
        : "Image seed import failed.",
    );
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
