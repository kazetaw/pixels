# Session Planner — Code Review

## Evidence read

- `git log --oneline -5` and `git show HEAD --stat` — commit `03075e8`, message records `npx tsc --noEmit → 0 errors`.
- Full source: `SessionPlanner.tsx` (513 lines), `SessionPlanner.css` (178 lines), `types/index.ts` (new types section), `App.tsx` (render block and nav wiring confirmed at offsets 1244+).

---

## Checklist pass

| Requirement | Status |
|---|---|
| 3-step wizard (config → goal/explore → result) | ✅ Present |
| Step titles in Thai | ✅ |
| Dual mode: Goal with recipe picker + qty, Exploration with machine list | ✅ |
| Machine list grouped by occupation filter chips | ✅ |
| BOM expansion by depth | ✅ `expandBom` recurses with `currentDepth + 1` |
| Layer scheduling, deepest layers first (raw materials → final) | ✅ `layers.reverse()` |
| Formula `floor((hours * 60) / time_per_unit) * slot_count` | ✅ in both paths |
| `useExistingStock` checkbox honours its state | ❌ — see Blocker 1 |
| Goal shortfall suggests extra hours / extra machines | ❌ — see Blocker 2 |
| Bottleneck detection compares stock vs required | ✅ |
| Navigation wired: type, ADMIN_VIEWS, NAV_ITEMS | ✅ |
| Render block restricted to admin | ❌ — see Blocker 3 |
| Ant Design components: Steps, Card, Button, Select, InputNumber, Tag, Alert | ✅ |
| TypeScript `npx tsc --noEmit` passed (recorded in commit) | ✅ |
| Thai UI throughout | ✅ |

---

## Blockers

### Blocker 1 — `useExistingStock` checkbox has no effect

**File:** `SessionPlanner.tsx`, `calculateSession` function (goal-mode branch, ~line 83)  
**Evidence:** `const inventory = { ...stocks }` — always copies the full stock regardless of `input.useExistingStock`.  
**Consequence:** Unchecking "ใช้สต็อกที่มีอยู่" does not change the calculation. The bottleneck comparisons always reference current stock, so the checkbox misleads the user.  
**Correction:** Add a branch before constructing `inventory`:
```ts
const inventory: Record<string, number> = input.useExistingStock ? { ...stocks } : {};
```

---

### Blocker 2 — `suggestExtraHours` and `suggestExtraMachines` are never populated

**File:** `SessionPlanner.tsx`, goal-mode return block (~line 161) and `types/index.ts` `SessionResult` interface  
**Evidence:** The function returns `{ rounds, bottlenecks, totalOutput, goalMet, shortfallQty }` only. The fields `suggestExtraHours` and `suggestExtraMachines` are declared in the type and listed in the commit message as implemented, but no code assigns them.  
**Consequence:** The result card shows "ยังขาดอีก X ชิ้น" with no actionable suggestion, which is the core value-add of Goal mode described in the spec ("extra hours or extra machines").  
**Correction:** When `!goalMet`, compute and attach suggestions, e.g.:
```ts
// extra hours: time needed to produce shortfallQty more units on current slots
const targetRecipe = recipes.find(r => r.id === input.targetRecipeId);
if (targetRecipe && shortfallQty > 0) {
  const tpm = parseTimeToMinutes(targetRecipe.time_per_unit);
  const slots = input.machineSlots[targetRecipe.machine_id ?? ''] || 1;
  suggestExtraHours = (shortfallQty / slots) * tpm / 60;
  suggestExtraMachines = Math.ceil(shortfallQty / Math.max(unitsPerSlot, 1));
}
```
Values should also be rendered in the results card.

---

### Blocker 3 — `session-planner` render block is not guarded by `isAdmin`

**File:** `App.tsx`, render block at offset ~1244  
**Evidence:**
```tsx
{view === 'session-planner' && (
  <div className="page-content">
    <SessionPlanner recipes={recipes} machines={_machines} stocks={stocks} />
  </div>
)}
```
Every other admin-only view in the same file is prefixed `{isAdmin && view === '…'` (machine-layout, withdrawal-admin, character-tracker, contributor-returns). The nav filter keeps the item out of the public sidebar, but `savedNavigation` reads localStorage, so a public user whose `app-view` key was set to `'session-planner'` on a previous admin session would render it on the public route.  
**Consequence:** Partial admin-data exposure (recipes, machines, stocks) on the public URL.  
**Correction:**
```tsx
{isAdmin && view === 'session-planner' && (
  <div className="page-content">
    <SessionPlanner recipes={recipes} machines={_machines} stocks={stocks} />
  </div>
)}
```

---

## Non-blocker (informational)

**Bottleneck item names are raw IDs.** In `calculateSession` both the goal-mode `bottlenecks.push` and the exploration-mode loop set `itemName: ingId` (the recipe key string). The `itemNames` lookup table is not passed to `calculateSession`, so display shows internal IDs instead of human names. No functional breakage — excluded from blockers per scope.
