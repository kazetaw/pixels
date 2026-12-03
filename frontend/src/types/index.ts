// frontend/src/types/index.ts

export interface Recipe {
  id: string;
  name: string;
  machine_id: string | null;     // null = ยังไม่กำหนดเครื่องจักร
  time_per_unit: string | null;
  ingredients: Record<string, number>;
  image?: string;
}

export interface Machine {
  machine_id: string;
  machine_name: string;
  floor_number: number;
  max_hours_limit: number;
  image?: string;
  occupation?: 'วิศวะกร' | 'หมอ' | 'เชฟ' | 'ไอดอล' | 'เกษตร' | 'ทุกอาชีพ';
}

export type StockMap = Record<string, number>;      // item_id → quantity
export type StockImageMap = Record<string, string>; // item_id → URL

export type Currency = 'THB' | 'G';

export interface Budget {
  currency: Currency;
  limit_amount: number;
}

export interface StockPurchase {
  id: string;
  item_id: string;
  quantity: number;
  total_amount: number;
  currency: Currency;
  source?: string;
  contributor?: string;  // ผู้ให้งบ / ผู้จ่ายเงิน
  purchased_at: string;
}

export interface TargetItem {
  target_item_id: string;
  target_quantity: number;
}

export interface ShoppingListEntry {
  item_id: string;
  item_name: string;
  total_needed: number;  // gross quantity before stock deduction
  net_required: number;  // quantity still needed after stock deduction
}

export interface MachineWorkloadEntry {
  machine_id: string;
  machine_name: string;
  floor_number: number;
  hours_required: number;
  max_hours_limit: number;
}

export interface CalculateResponse {
  shopping_list: ShoppingListEntry[];
  machine_workloads: MachineWorkloadEntry[];
}

export interface AppData {
  recipes: Recipe[];
  machines: Machine[];
  stocks: StockMap;
  stockImages: StockImageMap;
  itemNames: Record<string, string>;
}

// ── Factory floor timers ─────────────────────────────────────────────────────
export type FloorDisplayStatus = 'idle' | 'running' | 'completed' | 'floating';

export interface FloorTimer {
  name?: string;
  character_name?: string;
  floor_number: number;
  profession?: string;
  machine_id: string | null;
  recipe_id: string | null;
  status: 'idle' | 'running';
  start_time: string | null;
  estimated_duration_seconds: number;
  completed_at: string | null;
}

// ── Production Planner types ──────────────────────────────────────────────────

export interface FloorAssignment {
  floor_number: number;
  recipe_id: string;
}

export interface PlanRequest {
  event_days: number;
  event_hours?: number;
  event_minutes?: number;
  slots_per_floor: number;
  floor_assignments: FloorAssignment[];
}

export interface PlannerFloorRow {
  floor_number: number;
  occupation: string;
  machine_id?: string;
  recipe_id: string;
}

export interface SharedPlannerPlan {
  event_days: number;
  event_hours: number;
  event_minutes: number;
  floors: PlannerFloorRow[];
  updated_at?: string;
}

export interface BomTreeNode {
  item_id: string;
  item_name: string;
  quantity_needed: number;
  is_raw: boolean;
  produced_by_floor?: number;
  children: BomTreeNode[];
}

export interface FloorPlanResult {
  floor_number: number;
  recipe_id: string;
  recipe_name: string;
  time_per_unit: string;    // "HH:MM:SS"
  cycles: number;
  output_qty: number;
  bom_tree: BomTreeNode;
}

export interface RawMaterialEntry {
  item_id: string;
  item_name: string;
  total_needed: number;
  in_stock: number;
  net_required: number;
  sufficient: boolean;
}

export interface IntermediateSupplyEntry {
  item_id: string;
  item_name: string;
  needed: number;
  produced: number;
  sufficient: boolean;
  shortfall: number;
}

export interface PlanResponse {
  event_total_hours: number;
  floor_results: FloorPlanResult[];
  intermediate_supply: IntermediateSupplyEntry[];
  raw_materials: RawMaterialEntry[];
}

// ── Contributor returns ───────────────────────────────────────────────────────

export interface ContributorReturn {
  id: string;
  contributor: string;
  item_id: string;
  qty: number;
  note: string;
  returned_at: string;
  item_name: string;
  image_url: string | null;
  craft_done: boolean;
  craft_done_at: string | null;
}

export interface ContributorSummaryItem {
  item_id: string;
  item_name: string;
  image_url: string | null;
  contributed_qty: number;
  returned_qty: number;
  pending_qty: number;
}

export interface ContributorSummary {
  contributor: string;
  items: ContributorSummaryItem[];
  total_contributed: number;
  total_returned: number;
  total_pending: number;
}

// ── Session Planner types ─────────────────────────────────────────────────────

export type SessionMode = 'goal' | 'exploration';

export interface SessionInput {
  sessionName: string;
  hoursAvailable: number;
  mode: SessionMode;
  // Goal mode
  targetRecipeId?: string;
  targetQuantity?: number;
  useExistingStock?: boolean;
  // Machine availability: machine_id → slot count
  machineSlots: Record<string, number>;
}

export interface SessionRound {
  roundNumber: number;
  timeStart: number; // hours from session start
  timeEnd: number;
  recipes: Array<{
    recipeId: string;
    recipeName: string;
    machineId: string;
    machineName: string;
    slotsUsed: number;
    unitsProduced: number;
    materialsConsumed: Record<string, number>;
  }>;
}

export interface SessionBottleneck {
  itemId: string;
  itemName: string;
  requiredQty: number;
  haveQty: number;
  shortfall: number;
  suggestion: string;
}

export interface SessionResult {
  rounds: SessionRound[];
  bottlenecks: SessionBottleneck[];
  totalOutput: Record<string, number>; // item_id → qty produced
  goalMet?: boolean;
  shortfallQty?: number;
  suggestExtraHours?: number;
  suggestExtraMachines?: number;
}
