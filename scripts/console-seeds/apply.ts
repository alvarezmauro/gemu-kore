import { loadEnvConfig } from "@next/env";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import { loadConsoleSeeds } from "./load";
import { disconnectDatabase } from "../../src/server/db/client";
import { withTransaction } from "../../src/server/db/transaction";
import { Prisma } from "../../src/server/db/generated/client";
import { lockCatalogWrites } from "../../src/server/repositories/catalog/management";
import { normalizedWebUrl } from "../../src/features/catalog/validation";

// Explicit local operator command. Never called by installation or app startup.
async function main() {
  const { values } = parseArgs({
    options: { email: { type: "string" }, "dry-run": { type: "boolean" } },
    strict: true,
  });
  const email = z.email().parse(values.email).trim().toLowerCase();
  const seeds = await loadConsoleSeeds(
    fileURLToPath(new URL("../../prisma/seed-data/", import.meta.url)),
  );
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
  const counts = { inserted: 0, preserved: 0 };
  const rollback = new Error("SEED_DRY_RUN");
  try {
    await withTransaction(
      async (tx) => {
        await lockCatalogWrites(tx);
        // Read current authority after obtaining the catalog lock. No identity,
        // verification, grant or browser session is manufactured by this command.
        const grant = await tx.accessGrant.findUnique({ where: { email } });
        const actor = await tx.user.findUnique({ where: { email } });
        if (!grant?.enabled || grant.role !== "ADMIN" || !actor?.emailVerified)
          throw new Error(
            "Seed import requires an enabled administrator with a verified existing identity.",
          );
        const ids = new Map<string, string>();
        function resolve(key: string) {
          const id = ids.get(key);
          if (!id) throw new Error(`Unresolved seed relationship: ${key}`);
          return id;
        }
        type Kind = "company" | "region" | "platform" | "model";
        for (const [kind, records] of [
          ["company", seeds.companies],
          ["region", seeds.regions],
          ["platform", seeds.platforms],
          ["model", seeds.models],
        ] as const) {
          for (const seed of records) {
            const existing =
              kind === "company"
                ? await tx.company.findUnique({
                    where: { seedKey: seed.seedKey },
                  })
                : kind === "region"
                  ? await tx.region.findUnique({
                      where: { seedKey: seed.seedKey },
                    })
                  : kind === "platform"
                    ? await tx.consolePlatform.findUnique({
                        where: { seedKey: seed.seedKey },
                      })
                    : await tx.consoleModel.findUnique({
                        where: { seedKey: seed.seedKey },
                      });
            if (existing) {
              ids.set(seed.seedKey, existing.id);
              counts.preserved++;
              continue;
            }
            // Slug/code collisions abort the whole transaction; never adopt manual rows.
            const collision =
              kind === "company"
                ? await tx.company.findUnique({ where: { slug: seed.slug } })
                : kind === "region"
                  ? await tx.region.findFirst({
                      where: {
                        OR: [
                          { slug: seed.slug },
                          { code: "code" in seed ? seed.code : "" },
                        ],
                      },
                    })
                  : kind === "platform"
                    ? await tx.consolePlatform.findUnique({
                        where: { slug: seed.slug },
                      })
                    : await tx.consoleModel.findUnique({
                        where: { slug: seed.slug },
                      });
            if (collision)
              throw new Error(
                `Catalog collision requires review: ${seed.seedKey}`,
              );
            const { provenance, ...fields } = seed;
            const data: Record<string, unknown> = { ...fields };
            for (const key of [
              "references",
              "manufacturerSeedKey",
              "platformSeedKey",
              "regionSeedKeys",
            ])
              delete data[key];
            if ("manufacturerSeedKey" in seed && seed.manufacturerSeedKey)
              data.manufacturerId = resolve(seed.manufacturerSeedKey);
            if ("platformSeedKey" in seed)
              data.platformId = resolve(seed.platformSeedKey);
            const row =
              kind === "company"
                ? await tx.company.create({
                    data: data as Prisma.CompanyUncheckedCreateInput,
                  })
                : kind === "region"
                  ? await tx.region.create({
                      data: data as Prisma.RegionUncheckedCreateInput,
                    })
                  : kind === "platform"
                    ? await tx.consolePlatform.create({
                        data: data as Prisma.ConsolePlatformUncheckedCreateInput,
                      })
                    : await tx.consoleModel.create({
                        data: data as Prisma.ConsoleModelUncheckedCreateInput,
                      });
            ids.set(seed.seedKey, row.id);
            const targetKey: Record<Kind, string> = {
              company: "companyId",
              region: "regionId",
              platform: "platformId",
              model: "consoleModelId",
            };
            const target = { [targetKey[kind]]: row.id };
            const refs = "references" in seed ? (seed.references ?? []) : [];
            for (const ref of refs)
              await tx.externalReference.create({
                data: {
                  ...target,
                  ...ref,
                  normalizedUrl: ref.url ? normalizedWebUrl(ref.url) : null,
                },
              });
            const regionIds =
              "regionSeedKeys" in seed
                ? (seed.regionSeedKeys ?? []).map(resolve).sort()
                : [];
            for (const regionId of regionIds)
              await tx.consoleModelRegion.create({
                data: { consoleModelId: row.id, regionId },
              });
            const recorded: Record<string, unknown> = { ...data };
            delete recorded.seedKey;
            if ("references" in seed) recorded.externalReferences = refs;
            if ("regionSeedKeys" in seed) recorded.regionIds = regionIds;
            for (const [fieldPath, after] of Object.entries(recorded)) {
              if (after === undefined) continue;
              await tx.metadataChange.create({
                data: {
                  ...target,
                  fieldPath,
                  rootRevision: row.revision,
                  origin: "SEED",
                  actorId: actor.id,
                  before: Prisma.JsonNull,
                  after:
                    after === null
                      ? Prisma.JsonNull
                      : JSON.parse(JSON.stringify(after)),
                  sourceSnapshot: {
                    schemaVersion: 1,
                    data: { seedKey: seed.seedKey, ...provenance },
                  },
                },
              });
            }
            counts.inserted++;
          }
        }
        if (values["dry-run"]) throw rollback;
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    if (error !== rollback) throw error;
  }
  console.info(
    JSON.stringify({ dryRun: Boolean(values["dry-run"]), ...counts }),
  );
}
void main()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error && !("code" in error)
        ? error.message
        : "Seed import failed; the transaction was rolled back.",
    );
    process.exitCode = 1;
  })
  .finally(disconnectDatabase);
