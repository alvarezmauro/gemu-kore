# Mega Drive / Genesis preview images

The checked-in files are the reusable seed inputs: **27 normalized previews / 57 model assignments**, plus source originals for unmodified references. Importing uses these local bytes and never fetches the source websites. Source pages, original image URLs, retrieval dates, SHA-256 hashes and attribution are retained in `manifest.json` and in imported Asset metadata/history.

## Identity matching

- **18 model-specific references**: the source gallery identifies the named physical model, such as HLP-0001, RG-M2, RG-M10BU, CSD-GM1, CDX and Multi-Mega. This is a source attribution, not a claim that an underside label is visible in every photograph.
- **39 representative references**: shared exterior/family photos where an exact regional code, underside label or configuration is unverified. Each assignment states that limitation. The Add console preview displays this caption below the image, including its representative status.
- Samsung subcodes retain their own catalog identities even when a family reference is shared. TeraDrive configurations are not asserted from a family photo. The HiCom image shows Korean retail packaging and its console illustration, explicitly labeled as such.
- These are reference images, not photographs of the user's owned copies. No console identity is promoted to Confirmed by attaching a photo.

## Reuse

From the project root:

```sh
pnpm seed:apply --email <verified-admin-email>
pnpm seed:images:validate
pnpm seed:images:apply --email <verified-admin-email> --dry-run
pnpm seed:images:apply --email <verified-admin-email>
```

The catalog identities must exist first. Validation checks the manifest, model relationships, file locations, hashes, declared formats and decoded image content. The importer checks the current verified administrator, reserves generated object keys, reuses the existing image validation/normalization and private storage adapter, keeps the source file plus metadata-free thumbnail/display derivatives, then attaches all model uses in a catalog-locked transaction with SEED history. Exact source bytes remain checked in for future environments.

Reruns preserve existing seeded previews. An unrelated preview or a changed file under an existing image key requires review and is never silently replaced. Interrupted imports may leave FAILED reservations or READY unlinked assets; normal reference-aware asset cleanup applies. A rerun reuses successfully stored display images. The importer is an explicit operator command and is never called during app startup.

## Sources and rights

Most references come from the [Mega-Drive.net hardware galleries](https://www.mega-drive.net/hardware.htm) and [Mega-CD.de model galleries](https://www.mega-cd.de/japmcd2.htm). Additional images come from a [French collector's 1601-09 page](https://retroordenadoresorty.blogspot.com/2021/02/sega-mega-drive-rgb-1991-modelo-1601-09.html), the [MegaBites Korean hardware article](https://megabitesblog.wordpress.com/2014/07/19/the-korean-console-conundrum/) and the [TecToy 2017 promotional listing](https://www.ebay.com/itm/254215562301). Exact URLs are per-file in the manifest.

These source photographs are **not assumed to be openly licensed**. Photographer/license fields remain unknown where not established. Imported assets retain UNKNOWN rights, `publicSafe: false`, and unapproved public uses. This request adds private catalog references; it does not approve public redistribution. Review each source's rights separately before publishing or redistributing an image collection.

## Consistent preview canvas

All files under `files/` are **1200 × 800 WebP** previews, with centered contained content and white padding. No device is cropped or stretched. Source bytes for unmodified references are retained under `originals/`, with hashes in the manifest. For the two white-background replacements, only the current white-background file is retained in the seed data, as requested. The normalization marker is `contain-white-1200x800-v1`.

`pnpm exec tsx scripts/console-seeds/normalize-images.ts` normalizes new seed images and preserves their originals. It skips already normalized files. To explicitly replace an earlier seeded preview with reviewed new bytes, run `pnpm seed:images:apply --email <verified-admin-email> --replace-seeded --dry-run`, then repeat without `--dry-run`. The flag only permits replacement of a matching private seeded preview; manual/unrelated and publicly approved uses still require separate review. Old stored assets are retained.

Background cleanup: the late PAL Model 1 reference and Korean package reference have white surrounding backgrounds. Foreground source pixels were composited through a segmentation matte rather than using regenerated product artwork. Existing representative captions remain unchanged; there is no extra editing badge in the console picker. The manifest and technical import history retain the transformation record.
