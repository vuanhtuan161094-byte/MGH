# MGH screen-by-screen visual review — corrective pass 1
Owner reopened visual acceptance; preserve technical baseline 3b27b9806769d4ced565147bd3131c783ef4ba4c, R20 gameplay and save. BEFORE CI53267276225 success, artifact18453406938: 138 full-viewport PNGs, desktop1280x720/mobile430x900, fresh (15 visible primary including login and battle), isolated level120 (23 including login and all 22 primary). All 20 primary contact sheets visually reviewed. Two advanced result captures timed out, not treated as completed combat. Raw popup/bottom screenshots retained; not every possible popup or scroll position reviewed yet.
## Screen findings and concrete corrections
- Login: retain source illustration and button; clarify release label (not ART LOCK).
- Home: cropped P1 art/name ellipses; use same identity artwork fitted without extra zoom, name wraps. Shared header's baked empty plaques and unreadable bitmap force: reuse current theme material and decorative source trim, exact force text and tabular currencies.
- Campaign: desktop cuts current Trừ Gian node off bottom; scroll existing node into view, retain map artwork/geometry and route rules, use existing ring contrast.
- Heroes: small horizontal menu art and truncated names; resize menu UI image box only, readable names.
- Hero detail: growth actions buried after redundant information; move actual existing growth controls before optional info, retain all five equipment slots and 14 exact stats, skill popup, native P1.
- Formation: native stage pedestal was behind text; move decoration behind character art, wrap exact names/skill info.
- Equip: gray background and huge space-between gaps; use existing theme material, align controls and compact native item title, maintain all three routes.
- Train: gray backing and fully green track at zero progress; restore neutral existing empty track, original filled texture only at actual progress, clearer quantities. Also fixes book, guild and settings bars.
- Break: UI erroneously advertises +61 at cap60 and zero price; cap-aware disabled label and capped preview only, transaction unchanged.
- Skillup: shared roster labels and card hierarchy; preserve source skill quotes and handlers.
- Trumps: gold/pale text on source jade frame unreadable; dark ink over actual light artwork, clear search/collection and controls.
- Pets: desktop advanced and mobile fresh blank stage during asset decode; use same-identity P1/P3 fallback until canvas draws actual frame, keep aspect and fit source extents only, no arbitrary enlargement; tab/button spacing.
- Gacha: repeated same 3-door artwork twice; display each original door asset once; preserve exact transactions.
- Kyngo: small tab text and content leading; shared panel spacing; no reward changes.
- Shop: small truncated name text and cramped controls; wrap names and space exchange controls.
- Bag: unlabeled icons, text-only native records; label every item, exact quantity, no fake icon for unsupported identities.
- Book: stale 24/32 tab counts vs native catalogue, false full green progress at 3%; compute tab counts from actual catalogues, correct track, wrap names.
- PVE: tiny compressed description and oversized card blanks; readable banner list, source art preserved.
- Tower: pale jade cards with pale text; dark ink readability.
- Arena: source logo was directly behind heading/reward; separate logo from text, dark ink rival cards.
- Guild: loose buttons and note inline; place actual controls in normal flow, separate note, correct boss bar track.
- Settings: inconsistent progress and slider colors; true empty track and existing gold accent; preserve Save and settings logic.
- Battle: blue deck unrelated to field palette, portrait obscured under status; use existing theme panel, fit source avatar to visible area, explicit Auto/Manual. Name art tiny within existing cut-in banner: fit available width preserving aspect (Web localization adaptation). Exact atlas, native formation coordinates, combat engine, VFX sources and timing unchanged. Residual physical overlap inherent in original large aura sprites is not resolved by arbitrary scaling.
## Evidence and limits
Reuse existing inventory and portable harness. Capture AFTER for both profiles/viewports and pair matching raw screenshots from BEFORE artifact. Extra non-spending subviews. Preserve all assets, core, main, battle-engine and particles byte-for-byte. Presentation-only changes in UI renderer and CSS; R20 interaction acceptance retained. No new factories/extraction, no main merge. A successful technical run does not establish aesthetic approval. Native client parity not claimed.

## Second corrective pass
Pass 1 CI 53268646155 completed; 198 full-resolution AFTER captures, 136 paired views (76 primary), artifact 18453821632. Reviewed all four contact-sheet sets. New visible defects: standalone recruitment door images are empty masks (restore the composite painting as one hall layer only); arena atlas presented as tiny unreadable decoration (remove the redundant layer); long Vietnamese battle card names clipped (reserve three lines); old labels baked into management plaques conflict with live destinations (crop pictogram, retain accurate live label). No asset, stat, formation coordinate, Save or engine changes. Two advanced mission-result captures timed out in inventory; portable early mission still passed. Native portrait shell remains intact. User review is required before any art lock.
