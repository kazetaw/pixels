import { useState, useMemo } from 'react';
import { Steps, Card, Button, Input, Select, InputNumber, Checkbox, Tag, Alert } from 'antd';
import type { Recipe, Machine, StockMap, SessionInput, SessionResult, SessionRound, SessionBottleneck } from '../../types';
import './SessionPlanner.css';

interface Props {
  recipes: Recipe[];
  machines: Machine[];
  stocks: StockMap;
}

// Parse "HH:MM:SS" to minutes
function parseTimeToMinutes(timeStr: string | null): number {
  if (!timeStr) return 0;
  const [h, m, s] = timeStr.split(':').map(Number);
  return h * 60 + m + (s || 0) / 60;
}

// Build BOM tree with depth
interface BomNode {
  itemId: string;
  itemName: string;
  quantity: number;
  depth: number;
  recipeId: string;
  machineId: string | null;
  timePerUnit: number; // minutes
}

function expandBom(
  targetRecipeId: string,
  targetQty: number,
  recipes: Recipe[],
  currentDepth: number = 0,
  nodes: BomNode[] = []
): BomNode[] {
  const recipe = recipes.find(r => r.id === targetRecipeId);
  if (!recipe) return nodes;

  // Add this node
  nodes.push({
    itemId: recipe.id,
    itemName: recipe.name,
    quantity: targetQty,
    depth: currentDepth,
    recipeId: recipe.id,
    machineId: recipe.machine_id,
    timePerUnit: parseTimeToMinutes(recipe.time_per_unit),
  });

  // Expand ingredients recursively
  for (const [ingId, ingQty] of Object.entries(recipe.ingredients)) {
    const ingRecipe = recipes.find(r => r.id === ingId);
    if (ingRecipe) {
      expandBom(ingId, targetQty * ingQty, recipes, currentDepth + 1, nodes);
    } else {
      // Raw material
      nodes.push({
        itemId: ingId,
        itemName: ingId,
        quantity: targetQty * ingQty,
        depth: currentDepth + 1,
        recipeId: '',
        machineId: null,
        timePerUnit: 0,
      });
    }
  }

  return nodes;
}

// Calculate session result
function calculateSession(input: SessionInput, recipes: Recipe[], stocks: StockMap): SessionResult {
  const rounds: SessionRound[] = [];
  const bottlenecks: SessionBottleneck[] = [];
  const totalOutput: Record<string, number> = {};

  if (input.mode === 'goal' && input.targetRecipeId && input.targetQuantity) {
    // Goal mode: expand BOM and schedule by depth
    const nodes = expandBom(input.targetRecipeId, input.targetQuantity, recipes);
    
    // Group by depth (ascending = raw materials first)
    const maxDepth = Math.max(...nodes.map(n => n.depth), 0);
    const layers: BomNode[][] = [];
    for (let d = 0; d <= maxDepth; d++) {
      layers.push(nodes.filter(n => n.depth === d));
    }
    
    // Reverse so we craft from raw materials up to final product
    layers.reverse();

    let currentTime = 0;
    // Fix #1: respect useExistingStock — when false, treat available stock as 0
    const inventory: StockMap = input.useExistingStock ? { ...stocks } : {};

    // Track bottleneck machine for suggestions
    let bottleneckMachineId: string | null = null;
    let bottleneckNodeTimePerUnit = 0;

    layers.forEach((layer, layerIdx) => {
      const roundNumber = layerIdx + 1;
      const roundRecipes: SessionRound['recipes'] = [];
      let roundDuration = 0;

      layer.forEach(node => {
        if (!node.machineId || !node.recipeId) return;

        const slotsAvailable = input.machineSlots[node.machineId] || 0;
        if (slotsAvailable === 0) return;

        const recipe = recipes.find(r => r.id === node.recipeId);
        if (!recipe) return;

        // Check ingredients
        let canProduce = node.quantity;
        for (const [ingId, ingQty] of Object.entries(recipe.ingredients)) {
          const have = inventory[ingId] || 0;
          const need = node.quantity * ingQty;
          if (have < need) {
            bottlenecks.push({
              itemId: ingId,
              itemName: ingId,
              requiredQty: need,
              haveQty: have,
              shortfall: need - have,
              suggestion: `ต้องการ ${ingId} เพิ่ม ${need - have} ชิ้น`,
            });
            canProduce = Math.floor(have / ingQty);
          }
        }

        if (canProduce === 0) return;

        // Calculate production
        const unitsPerSlot = Math.floor((input.hoursAvailable * 60) / node.timePerUnit);
        const totalUnits = Math.min(unitsPerSlot * slotsAvailable, canProduce);
        const timeNeeded = (totalUnits / slotsAvailable) * node.timePerUnit / 60;

        // Consume materials
        const materialsConsumed: Record<string, number> = {};
        for (const [ingId, ingQty] of Object.entries(recipe.ingredients)) {
          const consumed = totalUnits * ingQty;
          materialsConsumed[ingId] = consumed;
          inventory[ingId] = (inventory[ingId] || 0) - consumed;
        }

        // Add to inventory
        inventory[node.itemId] = (inventory[node.itemId] || 0) + totalUnits;
        totalOutput[node.itemId] = (totalOutput[node.itemId] || 0) + totalUnits;

        roundRecipes.push({
          recipeId: recipe.id,
          recipeName: recipe.name,
          machineId: node.machineId,
          machineName: node.machineId,
          slotsUsed: slotsAvailable,
          unitsProduced: totalUnits,
          materialsConsumed,
        });

        roundDuration = Math.max(roundDuration, timeNeeded);

        // Track the bottleneck machine (the one producing the target item)
        if (node.recipeId === input.targetRecipeId) {
          bottleneckMachineId = node.machineId;
          bottleneckNodeTimePerUnit = node.timePerUnit;
        }
      });

      if (roundRecipes.length > 0) {
        rounds.push({
          roundNumber,
          timeStart: currentTime,
          timeEnd: currentTime + roundDuration,
          recipes: roundRecipes,
        });
        currentTime += roundDuration;
      }
    });

    // Check if goal met
    const finalQty = totalOutput[input.targetRecipeId] || 0;
    const goalMet = finalQty >= input.targetQuantity;
    const shortfallQty = goalMet ? 0 : input.targetQuantity - finalQty;

    // Fix #2: compute suggestions when goal is not met
    let suggestExtraHours: number | undefined;
    let suggestExtraMachines: number | undefined;
    if (!goalMet && shortfallQty > 0 && bottleneckMachineId && bottleneckNodeTimePerUnit > 0) {
      const currentSlots = input.machineSlots[bottleneckMachineId] || 1;
      // Extra hours needed with current machines to cover shortfall
      const extraMinutesNeeded = (shortfallQty / currentSlots) * bottleneckNodeTimePerUnit;
      suggestExtraHours = Math.ceil((extraMinutesNeeded / 60) * 10) / 10;
      // Extra machines needed with current hours to cover shortfall
      const unitsPerSlotPerSession = (input.hoursAvailable * 60) / bottleneckNodeTimePerUnit;
      const totalSlotsNeeded = Math.ceil(input.targetQuantity / unitsPerSlotPerSession);
      const extraMachines = Math.max(0, totalSlotsNeeded - currentSlots);
      suggestExtraMachines = extraMachines;
    }

    return {
      rounds,
      bottlenecks,
      totalOutput,
      goalMet,
      shortfallQty,
      suggestExtraHours,
      suggestExtraMachines,
    };
  }

  // Exploration mode: show what can be produced with available machines
  const machinesWithSlots = Object.entries(input.machineSlots).filter(([, slots]) => slots > 0);
  
  machinesWithSlots.forEach(([machineId, slots]) => {
    const machineRecipes = recipes.filter(r => r.machine_id === machineId);
    
    machineRecipes.forEach(recipe => {
      const timePerUnit = parseTimeToMinutes(recipe.time_per_unit);
      if (timePerUnit === 0) return;

      const unitsPerSlot = Math.floor((input.hoursAvailable * 60) / timePerUnit);
      const totalUnits = unitsPerSlot * slots;

      totalOutput[recipe.id] = (totalOutput[recipe.id] || 0) + totalUnits;
    });
  });

  return {
    rounds,
    bottlenecks,
    totalOutput,
  };
}

export function SessionPlanner({ recipes, machines, stocks }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const [input, setInput] = useState<SessionInput>({
    sessionName: '',
    hoursAvailable: 15,
    mode: 'goal',
    machineSlots: {},
  });
  const [result, setResult] = useState<SessionResult | null>(null);

  const occupations = useMemo(() => {
    const occ = new Set<string>();
    machines.forEach(m => {
      if (m.occupation) occ.add(m.occupation);
    });
    return Array.from(occ);
  }, [machines]);

  const [occFilter, setOccFilter] = useState<string>('ทั้งหมด');

  const filteredMachines = useMemo(() => {
    if (occFilter === 'ทั้งหมด') return machines;
    return machines.filter(m => m.occupation === occFilter);
  }, [machines, occFilter]);

  const handleCalculate = () => {
    const res = calculateSession(input, recipes, stocks);
    setResult(res);
    setCurrentStep(2);
  };

  const steps = [
    { title: 'ตั้งค่า Session' },
    { title: input.mode === 'goal' ? 'กำหนดเป้าหมาย' : 'เลือกเครื่อง' },
    { title: 'ผลลัพธ์' },
  ];

  return (
    <div className="sp-container">
      <div className="sp-header">
        <h1>วางแผน Session</h1>
        <p>วันนี้มีเครื่อง X เครื่อง ทำงานได้ Y ชั่วโมง จะผลิตอะไรได้บ้าง?</p>
      </div>

      <Steps current={currentStep} items={steps} className="sp-steps" />

      {currentStep === 0 && (
        <Card className="sp-card">
          <div className="sp-field">
            <label>ชื่อ Session (ไม่จำเป็น)</label>
            <Input
              placeholder="เช่น: Session วันจันทร์"
              value={input.sessionName}
              onChange={e => setInput({ ...input, sessionName: e.target.value })}
            />
          </div>

          <div className="sp-field">
            <label>จำนวนชั่วโมงที่มี</label>
            <div className="sp-preset-row">
              {[1, 5, 10, 15, 24].map(h => (
                <Button
                  key={h}
                  type={input.hoursAvailable === h ? 'primary' : 'default'}
                  onClick={() => setInput({ ...input, hoursAvailable: h })}
                >
                  {h} ชม.
                </Button>
              ))}
              <InputNumber
                min={1}
                value={input.hoursAvailable}
                onChange={v => setInput({ ...input, hoursAvailable: v || 1 })}
                addonAfter="ชม."
              />
            </div>
          </div>

          <div className="sp-field">
            <label>โหมดการวางแผน</label>
            <div className="sp-mode-toggle">
              <Button
                type={input.mode === 'goal' ? 'primary' : 'default'}
                onClick={() => setInput({ ...input, mode: 'goal' })}
              >
                กำหนดเป้าหมาย
              </Button>
              <Button
                type={input.mode === 'exploration' ? 'primary' : 'default'}
                onClick={() => setInput({ ...input, mode: 'exploration' })}
              >
                สำรวจว่าได้อะไร
              </Button>
            </div>
          </div>

          <Button type="primary" block onClick={() => setCurrentStep(1)}>
            ถัดไป
          </Button>
        </Card>
      )}

      {currentStep === 1 && input.mode === 'goal' && (
        <Card className="sp-card">
          <div className="sp-field">
            <label>เลือกสูตรที่ต้องการผลิต</label>
            <Select
              showSearch
              placeholder="ค้นหาสูตร"
              style={{ width: '100%' }}
              value={input.targetRecipeId}
              onChange={v => setInput({ ...input, targetRecipeId: v })}
              filterOption={(inputValue, option) =>
                (option?.label ?? '').toLowerCase().includes(inputValue.toLowerCase())
              }
              options={recipes.map(r => ({ label: r.name, value: r.id }))}
            />
          </div>

          <div className="sp-field">
            <label>จำนวนที่ต้องการ</label>
            <div className="sp-preset-row">
              {[10, 50, 100, 500].map(q => (
                <Button
                  key={q}
                  type={input.targetQuantity === q ? 'primary' : 'default'}
                  onClick={() => setInput({ ...input, targetQuantity: q })}
                >
                  {q}
                </Button>
              ))}
              <InputNumber
                min={1}
                value={input.targetQuantity}
                onChange={v => setInput({ ...input, targetQuantity: v || 1 })}
                addonAfter="ชิ้น"
              />
            </div>
          </div>

          <div className="sp-field">
            <Checkbox
              checked={input.useExistingStock}
              onChange={e => setInput({ ...input, useExistingStock: e.target.checked })}
            >
              ใช้สต็อกที่มีอยู่
            </Checkbox>
          </div>

          <div className="sp-field">
            <label>เครื่องที่มีใช้งานได้</label>
            <div className="sp-filter-chips">
              <Tag
                color={occFilter === 'ทั้งหมด' ? 'blue' : 'default'}
                onClick={() => setOccFilter('ทั้งหมด')}
                style={{ cursor: 'pointer' }}
              >
                ทั้งหมด
              </Tag>
              {occupations.map(occ => (
                <Tag
                  key={occ}
                  color={occFilter === occ ? 'blue' : 'default'}
                  onClick={() => setOccFilter(occ)}
                  style={{ cursor: 'pointer' }}
                >
                  {occ}
                </Tag>
              ))}
            </div>

            <div className="sp-machine-list">
              {filteredMachines.map(m => (
                <div key={m.machine_id} className="sp-machine-row">
                  <span>{m.machine_name}</span>
                  <InputNumber
                    min={0}
                    value={input.machineSlots[m.machine_id] || 0}
                    onChange={v => setInput({
                      ...input,
                      machineSlots: { ...input.machineSlots, [m.machine_id]: v || 0 },
                    })}
                    addonAfter="เครื่อง"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="sp-actions">
            <Button onClick={() => setCurrentStep(0)}>ย้อนกลับ</Button>
            <Button type="primary" onClick={handleCalculate}>
              คำนวณ
            </Button>
          </div>
        </Card>
      )}

      {currentStep === 1 && input.mode === 'exploration' && (
        <Card className="sp-card">
          <div className="sp-field">
            <label>เครื่องที่มีใช้งานได้</label>
            <div className="sp-filter-chips">
              <Tag
                color={occFilter === 'ทั้งหมด' ? 'blue' : 'default'}
                onClick={() => setOccFilter('ทั้งหมด')}
                style={{ cursor: 'pointer' }}
              >
                ทั้งหมด
              </Tag>
              {occupations.map(occ => (
                <Tag
                  key={occ}
                  color={occFilter === occ ? 'blue' : 'default'}
                  onClick={() => setOccFilter(occ)}
                  style={{ cursor: 'pointer' }}
                >
                  {occ}
                </Tag>
              ))}
            </div>

            <div className="sp-machine-list">
              {filteredMachines.map(m => (
                <div key={m.machine_id} className="sp-machine-row">
                  <span>{m.machine_name}</span>
                  <InputNumber
                    min={0}
                    value={input.machineSlots[m.machine_id] || 0}
                    onChange={v => setInput({
                      ...input,
                      machineSlots: { ...input.machineSlots, [m.machine_id]: v || 0 },
                    })}
                    addonAfter="เครื่อง"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="sp-actions">
            <Button onClick={() => setCurrentStep(0)}>ย้อนกลับ</Button>
            <Button type="primary" onClick={handleCalculate}>
              คำนวณ
            </Button>
          </div>
        </Card>
      )}

      {currentStep === 2 && result && (
        <div className="sp-results">
          {result.bottlenecks.length > 0 && (
            <Card title="⚠️ ปัญหาที่พบ" className="sp-card">
              {result.bottlenecks.map((b, idx) => (
                <Alert
                  key={idx}
                  type="warning"
                  message={`ขาดแคลน: ${b.itemName}`}
                  description={`ต้องการ ${b.requiredQty} ชิ้น มีอยู่ ${b.haveQty} ชิ้น ขาดอีก ${b.shortfall} ชิ้น`}
                  style={{ marginBottom: 8 }}
                />
              ))}
            </Card>
          )}

          {result.rounds.length > 0 && (
            <Card title="⏱️ Timeline การผลิต" className="sp-card">
              {result.rounds.map(round => (
                <div key={round.roundNumber} className="sp-round">
                  <h3>รอบที่ {round.roundNumber}</h3>
                  <p>ชม. {round.timeStart.toFixed(1)} – {round.timeEnd.toFixed(1)}</p>
                  {round.recipes.map((r, idx) => (
                    <div key={idx} className="sp-round-recipe">
                      <strong>{r.recipeName}</strong>: ผลิต {r.unitsProduced} ชิ้น ({r.slotsUsed} เครื่อง)
                    </div>
                  ))}
                </div>
              ))}
            </Card>
          )}

          <Card title="📦 ผลผลิตรวม" className="sp-card">
            {Object.entries(result.totalOutput).map(([itemId, qty]) => (
              <div key={itemId} className="sp-output-row">
                <span>{recipes.find(r => r.id === itemId)?.name || itemId}</span>
                <strong>{qty} ชิ้น</strong>
              </div>
            ))}
            {result.goalMet !== undefined && (
              <>
                <Alert
                  type={result.goalMet ? 'success' : 'warning'}
                  message={result.goalMet ? 'บรรลุเป้าหมาย!' : `ยังขาดอีก ${result.shortfallQty} ชิ้น`}
                  style={{ marginTop: 12 }}
                />
                {!result.goalMet && result.suggestExtraHours !== undefined && (
                  <Alert
                    type="info"
                    message={`ต้องเพิ่มอีก ${result.suggestExtraHours} ชั่วโมงเพื่อผลิตให้ครบเป้า (ด้วยจำนวนเครื่องเดิม)`}
                    style={{ marginTop: 8 }}
                  />
                )}
                {!result.goalMet && result.suggestExtraMachines !== undefined && result.suggestExtraMachines > 0 && (
                  <Alert
                    type="info"
                    message={`ต้องเพิ่มอีก ${result.suggestExtraMachines} เครื่องเพื่อผลิตให้ครบเป้า (ด้วยเวลาเดิม)`}
                    style={{ marginTop: 8 }}
                  />
                )}
              </>
            )}
          </Card>

          <Button block onClick={() => { setCurrentStep(0); setResult(null); }}>
            วางแผนใหม่
          </Button>
        </div>
      )}
    </div>
  );
}
