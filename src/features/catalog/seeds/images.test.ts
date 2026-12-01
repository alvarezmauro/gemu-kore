import { expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import {
  consoleImageManifest,
  loadConsoleImageSeeds,
} from "../../../../scripts/console-seeds/image-data";

it("retains decodable checked files and an explicit image match for every Mega Drive entry", async () => {
  const directory = fileURLToPath(
    new URL("../../../../prisma/seed-data/", import.meta.url),
  );
  const data = await loadConsoleImageSeeds(directory);
  expect(data.assignments).toHaveLength(57);
  expect(
    data.images.every(
      (image) => image.normalization === "contain-white-1200x800-v1",
    ),
  ).toBe(true);
  expect(data.assignments.some((a) => a.match === "REPRESENTATIVE")).toBe(true);
  expect(
    data.images.every((i) => i.sourcePage && i.sourceImage && i.attribution),
  ).toBe(true);
  expect(new Set(data.assignments.map((a) => a.imageKey))).toEqual(
    new Set(data.images.map((i) => i.key)),
  );
});

it("rejects missing matches, duplicate models, executable URLs and path traversal", () => {
  const image = {
    key: "example",
    file: "files/example.jpg",
    sha256: "a".repeat(64),
    mimeType: "image/jpeg",
    sourcePage: "https://example.com/console",
    sourceImage: "https://example.com/photo.jpg",
    author: null,
    licenseName: null,
    licenseUrl: null,
    attribution: "Example source",
    retrievedOn: "2026-12-01",
  };
  const assignment = {
    modelSeedKey: "model:sega.mega-drive.haa-2500",
    imageKey: "example",
    match: "REPRESENTATIVE",
    note: "Family image; exact code unverified.",
  };
  const valid = {
    schemaVersion: 1,
    images: [image],
    assignments: [assignment],
  };
  expect(consoleImageManifest.safeParse(valid).success).toBe(true);
  for (const images of [
    [{ ...image, file: "../secret.jpg" }],
    [{ ...image, sourceImage: "javascript:alert(1)" }],
    [{ ...image, sourcePage: "https://user:password@example.com/" }],
  ])
    expect(consoleImageManifest.safeParse({ ...valid, images }).success).toBe(
      false,
    );
  expect(
    consoleImageManifest.safeParse({
      ...valid,
      assignments: [assignment, assignment],
    }).success,
  ).toBe(false);
  expect(
    consoleImageManifest.safeParse({
      ...valid,
      assignments: [{ ...assignment, imageKey: "missing" }],
    }).success,
  ).toBe(false);
});
