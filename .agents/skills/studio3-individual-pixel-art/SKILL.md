---
name: studio3-individual-pixel-art
description: Create and integrate a single RPG pixel-art asset for Studio3 or ESP32, including character walk sheets, monsters, battle backgrounds and map objects. Use when adding or replacing sample artwork; preserve existing approved portraits and standing illustrations.
---

# Studio3 individual artwork workflow

1. Inspect the actual project asset IDs, existing character design and map/game role before creating art. Keep approved face graphics and large standing illustrations unchanged unless explicitly requested.
2. Generate one independent image per asset. Never use a collage, infographic, UI mockup or screenshot as a production source.
   - Walking: one character, 3 columns × 4 rows, rows down/left/right/up, columns left step/idle/right step. Same clothing, proportions and full-body framing, uniform magenta chroma key or transparent background. No text, UI, border or shadow.
   - Enemy: one enemy with complete silhouette, 16-bit pixel art, transparent or magenta background, 96×96 target, no UI/labels.
   - Battle background: one location, 3:2 composition, clear space for combat, no characters, text or UI, 240×160.
   - Prop: one top-down RPG object; preserve the foot/base anchor and appropriate tile footprint.
3. Remove chroma key without removing intentional character colors. Split walking sheets into 12 equal cells, identify each opaque bounding rectangle, use one common scale for all frames, center horizontally, and align feet one pixel above each cell bottom. Target 24×32 per frame, 72×128 sheet, directionRows [0,1,2,3]. Avoid independent rescaling that makes characters jitter.
4. Quantize to SDOT1 indexed8 with little-endian RGB565 palette (512 bytes), one index byte per pixel, transparent index 0 (opaque backgrounds use -1). Preserve sourceFrame and artOrigin. Use full-color RGB565 if palette quantization is visibly unacceptable.
5. Inspect the actual decoded native image at 1× and enlarged, check magenta fringes, clipping, empty frames, direction order, unique 12 frames, bottom alignment, dimensions, palette and decoded lengths. Reject malformed generation rather than passing it off as complete. Code checks do not substitute for visual inspection.
6. Package assets as studio3-artpack-v1 JSON with explicit replaceIds. Keep existing assets, IDs, custom bindings, stats, events, portraits and standing art. Add new IDs and remap only matching legacy asset references. Unplaced assets must be labeled unplaced.
7. Embed validated pack into public/hero-ai-pack-*.js, import it from hero-ai-install.js, include automatic assignment in the new ESP32 sample AND an explicit update operation for already-open/saved projects. Check both actor and NPC/event references. Do not stop at a downloadable pack when the task requests automatic integration.
8. Test real pack decode, actual asset references, idempotence, legacy preservation and JS syntax. When possible, verify public deployment and test play; report unverified stages explicitly. Update docs/ROADMAP.md and docs/ESP32-RPG-HANDOFF.md.

Reference: public/character-designer.js, public/sdot.js, public/hero-ai-install.js, public/ai-art-workflow.js.
