# Crafting Guide: Raw Materials Feature

## สิ่งที่เพิ่มเข้ามา

เพิ่ม **Step 5: "ต้นทุนดิบ"** ใน CraftingGuide เพื่อแสดง **bill of raw materials** — วัตถุดิบดิบ (ของที่ไม่มี recipe) ที่ต้องใช้ในการผลิตสินค้าชิ้นนั้น

---

## Features

### 1. **Per-Unit Cost** (ด้านบน)
แสดงว่า **สินค้า 1 ชิ้นใช้วัตถุดิบดิบอะไรบ้าง**

ตัวอย่าง:
```
เซมิคอนดักเตอร์ 1 ชิ้น ใช้วัตถุดิบดิบ:
  แร่ทองแดง    12.34
  แร่ตะกั่ว     9.80
  กระดาษ        4.50
  แร่ซิลิคอน    2.00
  แร่หินชนวน    1.50
  แร่ถ่านหิน    0.75
```

### 2. **Total Cost** (ด้านล่าง)
แสดงว่า **สั่งผลิต ×N ชิ้น รวมใช้วัตถุดิบดิบเท่าไหร่**

พร้อมแสดง:
- จำนวนรวมที่ต้องการ
- จำนวนที่มีในสต็อก
- จำนวนที่ขาด
- Progress bar (เขียว = เพียงพอ, ส้ม = ขาด)

ตัวอย่าง:
```
สั่งผลิต ×100 ชิ้น รวมใช้:
  แร่ทองแดง    1,234 ชิ้น
    ต้องการ 1,234 · มี 500 · ขาด 734
    [████░░░░░░] 40%
```

### 3. **Expandable Path Tree** (optional)
คลิกขยายดูว่า วัตถุดิบดิบตัวนั้นไปเป็นอะไรบ้าง

ตัวอย่าง:
```
▼ แร่ทองแดง (1,234)
  8.00 → แร่ทองแดง → ทองแดง → สายไฟ → วงจรไฟฟ้า → เซมิคอนดักเตอร์
  4.34 → แร่ทองแดง → ทองแดง → ตัวเก็บประจุ → วงจรรวม → เซมิคอนดักเตอร์
```

### 4. **คัดลอกเป็น Sheet**
คัดลอกเป็น TSV (tab-separated) วางใน Google Sheet ได้เลย

---

## การทำงาน

### Algorithm: Recursive BOM Calculation

```typescript
function collectRawMaterials(
  recipeId: string,
  multiplier: number,
  recipes: Recipe[],
  itemNames: Record<string, string>,
  acc: Map<string, RawMatEntry>,
  chain: string[],
): void
```

**Logic:**
1. เริ่มจาก recipe เป้าหมาย (เช่น เซมิคอนดักเตอร์)
2. วนลูป ingredients แต่ละตัว:
   - **ถ้ามี recipe** → recursive เดินลงไปใน ingredient นั้น (เช่น ทองแดง → แร่ทองแดง)
   - **ถ้าไม่มี recipe** → เป็น **raw material** (แร่) → เก็บลง `acc`
3. aggregate ตาม `itemId` (ถ้าแร่ตัวเดิมปรากฎหลายจุด รวมยอดเข้าด้วยกัน)
4. เรียง descending ตามปริมาณ (มากสุด → น้อยสุด)

---

## UI Flow

```
Step 1: เลือกสูตร
Step 2: กำหนดจำนวน (1, 5, 10, 20, 50, custom)
Step 3: วัตถุดิบ (flat list — intermediate + raw)
Step 4: ขั้นตอน (dependency chain — ทำตามลำดับ)
Step 5: ต้นทุนดิบ (raw materials only — per unit + total)  ← ใหม่
```

---

## ไฟล์ที่แก้

### `/frontend/src/components/CraftingGuide/CraftingGuide.tsx`

**เพิ่ม:**
1. `RawMatEntry` type — เก็บ raw material + paths
2. `collectRawMaterials()` — recursive function
3. `calcRawMaterials()` — entry point สำหรับ step 5
4. `RawMaterialView` component — UI สำหรับแสดง raw materials
5. `rawMaterials` useMemo hook
6. Tab "ต้นทุนดิบ" ใน step indicator
7. Step 5 render block

---

## ตัวอย่าง Use Case

### Case 1: ผลิตเซมิคอนดักเตอร์ 100 ชิ้น

**Step 5 จะแสดง:**
```
เซมิคอนดักเตอร์ 1 ชิ้น ใช้:
  แร่ทองแดง    12.34
  แร่ตะกั่ว     9.80
  กระดาษ        4.50

สั่งผลิต ×100 รวม:
  แร่ทองแดง    1,234  [มี 500 / ขาด 734] ❌
  แร่ตะกั่ว      980  [มี 1,000 / เพียงพอ] ✅
  กระดาษ         450  [มี 0 / ขาด 450] ❌
```

**ผู้ใช้จะรู้ได้ทันทีว่า:**
- ต้องซื้อแร่ทองแดงเพิ่ม 734
- ต้องซื้อกระดาษ 450
- แร่ตะกั่วมีพอ ไม่ต้องซื้อเพิ่ม

---

## การทดสอบ

1. เปิด dev server: `http://localhost:5178`
2. ไปที่ **"ไกด์การคราฟ"**
3. เลือก recipe ที่มี nested ingredients (เช่น เซมิคอนดักเตอร์)
4. กำหนดจำนวน (เช่น 100)
5. คลิก tab **"4. ต้นทุนดิบ"**
6. ตรวจสอบว่า:
   - Per-unit แสดงทศนิยม 2 ตำแหน่ง
   - Total แสดงจำนวนรวม (integer)
   - Stock check ถูกต้อง (เขียว/แดง)
   - Expand paths ใช้งานได้ (ถ้ามีหลาย path)
   - คัดลอกเป็น Sheet ได้

---

## Notes

- **Raw material** = item ที่ไม่มี recipe (เช่น แร่ทองแดง, กระดาษ, ถุงพลาสติก)
- **Intermediate** = item ที่มี recipe (เช่น ทองแดง, วงจรไฟฟ้า)
- Algorithm นี้เดิน **depth-first** เพื่อ aggregate raw materials จากทุก branch
- ถ้า recipe มี circular dependency (A → B → A) จะ infinite loop — แต่ระบบไม่ควรมี circular recipe

---

## ข้อจำกัด

- ไม่แสดง GUID บนหน้าจอ (ซ่อนอยู่ใน itemId) — ถ้าต้องการดูต้องเพิ่ม tooltip/modal
- ถ้า recipe tree ลึกมาก (> 10 levels) อาจช้า — แต่ปกติ crafting tree ไม่ลึกขนาดนั้น
- Path tree แสดงแค่ตอน expand — ไม่ default open (เพื่อไม่ให้ UI รก)

---

## ต่อไปสามารถเพิ่ม

1. **GUID viewer** — คลิกที่ item แสดง modal ที่มี GUID, description, recipe path
2. **Cost calculator** — ถ้ามี price data สามารถคำนวณต้นทุนเป็นเงินได้
3. **Shopping cart** — เพิ่มปุ่ม "เพิ่มใน Shopping List" เพื่อสั่งซื้อของที่ขาด
4. **Export to Excel** — นอกจาก TSV อาจ export เป็น .xlsx ที่มี formatting

---

**สรุป:** ตอนนี้ใน CraftingGuide มี 5 steps แล้ว — step 5 จะบอกว่า **สินค้า 1 ชิ้นใช้แร่อะไรบ้าง กี่ชิ้น** และ **ถ้าสั่งผลิต N ชิ้น รวมใช้แร่เท่าไหร่ มีในสต็อกพอไหม**
