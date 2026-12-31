# R6 — Source-backed gameplay assessment (2026-12-31)

Baseline ef130a75a72d1f7e78be44c1693ab45d8f29918a; game tree 973acf19ab796a0c191fb3de139d698c86452d35, 1951 blobs, no submodules. R5.2 CI52899483843 both import and local login smoke succeeded. No production game changes in R6. Source review is not equivalent to browser acceptance.

| System | Source status | Evidence / gap |
|---|---|---|
| Recruitment | Implemented local, partial balance | world-screens.js 409–459: tickets/gold/KNB, random pools, 10-pull last guaranteed UR, duplicate +80 essence via state.js 270–287. Full roster fallback includes UR, so advertised thresholds are not exact odds. |
| Hero progression | Implemented local | heroes-screens.js 254–304, 492–645; lv120, stars7, break15, skill5; resource deductions. state.js 299–413 applies stats and skill multiplier. Training recovery stat has no corresponding stat calculation. |
| Formation/bonds | Implemented, partial | heroes-screens.js 338–432 swaps five slots; state.js 289–298, 363–376 checks entire bond sets. Leader bonus fixed +15% ATK/+10% HP regardless leader. |
| Equipment/gems | Partial, P0 | gear-inventory.js 175–249: upgrades consume resources; swap grants unowned gear free; gems assigned by ID, no instance consumption. |
| Artifacts/pets | Partial | gear-inventory.js 253–405: 200 KNB direct acquisition and equip; pet level consumes gold; all 4 skins unlocked by default. state.js 299–413 stat effects. |
| Combat | Implemented local, reconstructed | battle-engine.js 574–760 action events; 770–945 randomized damage/buffs, waves, end; not original native formulas. |
| Campaign | Partial, P0 | world-screens.js 67–221/786–835: gated 49 stages, rewards, 6-star chests, but food<6 still starts combat; retry uses stored config directly (758–771). |
| Shop/bag | Implemented local, partial | gear-inventory.js 430–595: purchase and grant, chest, gems; acquisition and ownership not instance-based. |
| Arena/tower | Simulated / partial | world-screens.js 250–365: generated local rivals, tower boss by index; no network PvP. |
| Activities/guild | Simulated / partial | world-screens.js 477–649: local flags and donation/boss; dispatch grants rewards repeatedly without guard; daily sign flag no date in handler. |
| Economy | Partial, demo | state.js 80–165: starts lv30 VIP15 888888 gold 88888 KNB 15 tickets, upgraded gear, all skins. gm enabled by default 168–179. |
| Save | Implemented local, partial assurance | state.js 188–259, 434–449: localStorage then IDB fallback, JSON import function, integrity partial; settings 340–369 export/reset UI, not full import UI. Browser restart/offline SW acceptance separate. |

Priority: P0 resource gating/ownership/repeat reward/GM vs normal saves. P1 authentic progression and balance; P2 targeted native data recovery for demonstrably missing mechanics; P3 expand campaign and long-term activities. Preserve original art and game tree in R6. Runtime evidence from separate R6 browser receipt only when available.
