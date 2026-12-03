import { useState, useMemo, useEffect } from 'react';
import { Input, InputNumber, Select } from 'antd';
import type { Recipe, Machine, StockMap, SessionResult, SessionRound } from '../../types';
import { ItemThumbnail } from '../shared/ItemVisual';
import './SessionPlanner.css';

interface Props {
  recipes: Recipe[];
  machines: Machine[];
  stocks: StockMap;
  itemNames: Record<string, string>;
}

// ── helpers ───────────────────────────────────────────────────────────────────

function parseTimeToMinutes(t: string | null): number {
  if (!t) return 0;
  const [h, m, s] = t.split(':').map(Number);
  return h * 60 + m + (s || 0) / 60;
}

function fmt(n: number) { return n.toLocaleString('th-TH'); }

function fmtPile(n: number): string {
  const piles = Math.floor(n / 99);
  const rem = n % 99;
  if (piles > 0 && rem > 0) return `${fmt(piles)} กอง ${rem} ชิ้น`;
  if (piles > 0) return `${fmt(piles)} กอง`;
  return `${rem} ชิ้น`;
}

function fmtTime(hours: number): string {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h > 0 && m > 0) return `${h} ชม. ${m} น.`;
  if (h > 0) return `${h} ชม.`;
  return `${m} น.`;
}

// ── types ─────────────────────────────────────────────────────────────────────

interface MachineAssignment {
  machineId: string;
  recipeId: string;
  count: number;
}

interface LocalInput {
  sessionName: string;
  hours: number;
  useStock: boolean;
  assignments: MachineAssignment[];
}

const DEFAULT_INPUT: LocalInput = {
  sessionName: '',
  hours: 15,
  useStock: false,
  assignments: [],
};

// ── session calculation ───────────────────────────────────────────────────────

function calcSession(
  hours: number,
  assignments: MachineAssignment[],
  recipes: Recipe[],
): SessionResult {
  const rounds: SessionRound[] = [];
  const bottlenecks: { itemId: string; itemName: string; requiredQty: number; haveQty: number; shortfall: number; suggestion: string }[] = [];
  const totalOutput: Record<string, number> = {};

  assignments.forEach((asgn, idx) => {
    if (!asgn.recipeId || asgn.count === 0) return;
    const recipe = recipes.find(r => r.id === asgn.recipeId);
    if (!recipe) return;

    const timePerUnit = parseTimeToMinutes(recipe.time_per_unit);
    if (timePerUnit === 0) return;

    const unitsPerMachine = Math.floor((hours * 60) / timePerUnit);
    const totalUnits = unitsPerMachine * asgn.count;

    // materials consumed (for display only — no stock check)
    const materialsConsumed: Record<string, number> = {};
    for (const [ingId, ingQty] of Object.entries(recipe.ingredients)) {
      materialsConsumed[ingId] = totalUnits * ingQty;
    }

    totalOutput[asgn.recipeId] = (totalOutput[asgn.recipeId] ?? 0) + totalUnits;

    const startTime = idx === 0 ? 0 : (rounds[rounds.length - 1]?.timeEnd ?? 0);
    rounds.push({
      roundNumber: idx + 1,
      timeStart: startTime,
      timeEnd: startTime + (timePerUnit * unitsPerMachine) / 60,
      recipes: [{
        recipeId: asgn.recipeId,
        recipeName: recipe.name,
        machineId: asgn.machineId,
        machineName: asgn.machineId,
        slotsUsed: asgn.count,
        unitsProduced: totalUnits,
        materialsConsumed,
      }],
    });
  });

  return { rounds, bottlenecks, totalOutput };
}

// ── localStorage helpers ──────────────────────────────────────────────────────

function loadLS<T>(key: string, fallback: T): T {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : fallback;
  } catch { return fallback; }
}
function saveLS(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
}
function clearLS(...keys: string[]) {
  keys.forEach(k => { try { localStorage.removeItem(k); } catch { /* ignore */ } });
}

// ── component ─────────────────────────────────────────────────────────────────

export function SessionPlanner({ recipes, machines, itemNames }: Props) {
  const [step, setStep] = useState(() => loadLS('sp-step', 0));
  const [input, setInput] = useState<LocalInput>(() => loadLS('sp-input', DEFAULT_INPUT));
  const [result, setResult] = useState<SessionResult | null>(() => loadLS('sp-result', null));

  useEffect(() => { saveLS('sp-step', step); }, [step]);
  useEffect(() => { saveLS('sp-input', input); }, [input]);
  useEffect(() => { result ? saveLS('sp-result', result) : clearLS('sp-result'); }, [result]);

  const machineMap = useMemo(() => new Map(machines.map(m => [m.machine_id, m])), [machines]);

  const occupations = useMemo(() => {
    const s = new Set(machines.map(m => m.occupation).filter(Boolean) as string[]);
    return Array.from(s).sort();
  }, [machines]);

  const [occFilter, setOccFilter] = useState('ทั้งหมด');

  const filteredMachines = useMemo(() =>
    occFilter === 'ทั้งหมด' ? machines : machines.filter(m => m.occupation === occFilter),
    [machines, occFilter]);

  // ── assignment helpers ────────────────────────────────────────────────────

  const getAssignment = (machineId: string): MachineAssignment =>
    input.assignments.find(a => a.machineId === machineId) ?? { machineId, recipeId: '', count: 0 };

  const setAssignment = (machineId: string, field: 'recipeId' | 'count', val: string | number) => {
    setInput(prev => {
      const exists = prev.assignments.find(a => a.machineId === machineId);
      if (exists) {
        return { ...prev, assignments: prev.assignments.map(a => a.machineId === machineId ? { ...a, [field]: val } : a) };
      }
      return { ...prev, assignments: [...prev.assignments, { machineId, recipeId: '', count: 0, [field]: val }] };
    });
  };

  // ── actions ───────────────────────────────────────────────────────────────

  const activeAssignments = input.assignments.filter(a => a.recipeId && a.count > 0);

  const handleCalc = () => {
    const res = calcSession(input.hours, activeAssignments, recipes);
    setResult(res);
    setStep(2);
  };

  const handleReset = () => {
    setStep(0); setResult(null); setInput(DEFAULT_INPUT);
    clearLS('sp-step', 'sp-result', 'sp-input');
  };

  const STEPS = ['ตั้งค่า Session', 'กำหนดเครื่องและ Recipe', 'ผลลัพธ์'];

  return (
    <div className="sp-wrap">

      {/* header */}
      <div className="sp-header">
        <h1>วางแผน Session</h1>
        <p>กำหนดเครื่องจักร เวลา และ recipe — ระบบจะคำนวณผลผลิตและวัตถุดิบที่ต้องเตรียม</p>
      </div>

      {/* tab bar */}
      <div className="sp-step-bar">
        {STEPS.map((label, i) => {
          const state = i < step ? 'done' : i === step ? 'active' : 'todo';
          return (
            <button
              key={i}
              className={`sp-step-tab sp-step-tab--${state}`}
              onClick={() => i < step && setStep(i)}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* ── Step 0 ── */}
      {step === 0 && (
        <div className="sp-body">
          <div className="sp-config-grid">
            <div className="sp-field">
              <label>ชื่อ Session <span className="sp-opt">(ไม่จำเป็น)</span></label>
              <Input
                placeholder="เช่น วันจันทร์เช้า"
                value={input.sessionName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setInput({ ...input, sessionName: e.target.value })}
              />
            </div>
            <div className="sp-field">
              <label>เวลาที่มีทั้งหมด</label>
              <div className="sp-preset-row">
                {[1, 5, 10, 15, 24].map(h => (
                  <button key={h}
                    className={`sp-preset${input.hours === h ? ' is-active' : ''}`}
                    onClick={() => setInput({ ...input, hours: h })}>{h} ชม.</button>
                ))}
                <InputNumber min={1} max={72} value={input.hours}
                  onChange={v => setInput({ ...input, hours: v ?? 15 })}
                  addonAfter="ชม." style={{ width: 110 }} />
              </div>
            </div>
          </div>
          <div className="sp-actions">
            <button className="sp-btn-primary" onClick={() => setStep(1)}>
              เลือก Recipe
            </button>
          </div>
        </div>
      )}

      {/* ── Step 1 ── */}
      {step === 1 && (
        <div className="sp-body">
          <div className="sp-session-badge">
            {input.sessionName && <strong>{input.sessionName}</strong>}
            <span>{fmtTime(input.hours)}</span>
          </div>

          <div className="sp-occ-filter">
            {['ทั้งหมด', ...occupations].map(occ => (
              <button key={occ}
                className={`sp-occ-chip${occFilter === occ ? ' is-active' : ''}`}
                onClick={() => setOccFilter(occ)}>{occ}</button>
            ))}
          </div>

          <div className="sp-machine-list">
            {filteredMachines.map(m => {
              const asgn = getAssignment(m.machine_id);
              const machineRecipes = recipes.filter(r => r.machine_id === m.machine_id);
              const selectedRecipe = recipes.find(r => r.id === asgn.recipeId);
              const timePerUnit = selectedRecipe ? parseTimeToMinutes(selectedRecipe.time_per_unit) : 0;
              const unitsPerMachine = timePerUnit > 0 ? Math.floor((input.hours * 60) / timePerUnit) : 0;
              const totalOutput = unitsPerMachine * (asgn.count || 0);
              const isActive = !!(asgn.recipeId && asgn.count > 0);

              return (
                <div key={m.machine_id} className={`sp-machine-row${isActive ? ' is-active' : ''}`}>
                  <div className="sp-machine-info">
                    <ItemThumbnail id={m.machine_id} size={32} />
                    <div>
                      <div className="sp-machine-name">{m.machine_name}</div>
                      {m.occupation && <div className="sp-machine-occ">{m.occupation}</div>}
                    </div>
                  </div>
                  <div className="sp-machine-recipe">
                    <Select
                      showSearch
                      placeholder="เลือก recipe…"
                      style={{ width: '100%' }}
                      value={asgn.recipeId || undefined}
                      onChange={(v: string) => setAssignment(m.machine_id, 'recipeId', v)}
                      allowClear
                      onClear={() => setAssignment(m.machine_id, 'recipeId', '')}
                      filterOption={(q, opt) =>
                        (opt?.label as string ?? '').toLowerCase().includes(q.toLowerCase())}
                      optionRender={opt => (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <ItemThumbnail id={String(opt.value)} size={22} />
                          <span>{opt.label}</span>
                        </div>
                      )}
                      options={machineRecipes.map(r => ({ label: r.name, value: r.id }))}
                    />
                  </div>
                  <div className="sp-machine-count">
                    <InputNumber min={0} max={99}
                      value={asgn.count}
                      onChange={v => setAssignment(m.machine_id, 'count', v ?? 0)}
                      addonAfter="เครื่อง" style={{ width: 110 }} />
                  </div>
                  {selectedRecipe && asgn.count > 0 && (
                    <div className="sp-machine-preview">
                      <ItemThumbnail id={selectedRecipe.id} size={20} />
                      <span className="sp-preview-qty">{fmtPile(totalOutput)}</span>
                      <span className="sp-preview-label">ใน {fmtTime(input.hours)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="sp-actions">
            <button className="sp-btn-secondary" onClick={() => setStep(0)}>ย้อนกลับ</button>
            <button className="sp-btn-primary"
              disabled={activeAssignments.length === 0}
              onClick={handleCalc}>
              คำนวณ
            </button>
          </div>
        </div>
      )}

      {/* ── Step 2: Results ── */}
      {step === 2 && result && (
        <div className="sp-body">
          <div className="sp-session-badge">
            {input.sessionName && <strong>{input.sessionName}</strong>}
            <span>{fmtTime(input.hours)}</span>
            <span>{activeAssignments.reduce((s, a) => s + a.count, 0)} เครื่อง</span>
          </div>

          {/* ingredients + output side by side */}
          <div className="sp-result-grid">
            {(() => {
              const allIngredients: Record<string, number> = {};
              result.rounds.forEach(round => {
                round.recipes.forEach(r => {
                  Object.entries(r.materialsConsumed).forEach(([ingId, qty]) => {
                    allIngredients[ingId] = (allIngredients[ingId] ?? 0) + qty;
                  });
                });
              });
              const entries = Object.entries(allIngredients).sort((a, b) => b[1] - a[1]);
              if (entries.length === 0) return null;
              const copyIngredients = () => {
                const lines = entries.map(([ingId, qty]) => {
                  const name = recipes.find(r => r.id === ingId)?.name ?? itemNames[ingId] ?? ingId;
                  const piles = Math.floor(qty / 99);
                  const rem = qty % 99;
                  const pileStr = piles > 0 && rem > 0 ? `${piles} กอง ${rem} ชิ้น`
                    : piles > 0 ? `${piles} กอง` : `${rem} ชิ้น`;
                  return `${name}\t${pileStr}`;
                });
                navigator.clipboard.writeText(lines.join('\n'));
              };
              return (
                <div className="sp-section">
                  <div className="sp-section-head">
                    <h3 className="sp-section-title">ต้องเตรียม</h3>
                    <button className="sp-btn-ghost" onClick={copyIngredients}>คัดลอก</button>
                  </div>
                  <div className="sp-section-body">
                    {entries.map(([ingId, qty]) => {
                      const name = recipes.find(r => r.id === ingId)?.name ?? itemNames[ingId] ?? ingId;
                      return (
                        <div key={ingId} className="sp-output-row">
                          <ItemThumbnail id={ingId} size={26} />
                          <span className="sp-output-name">{name}</span>
                          <span className="sp-output-qty">{fmtPile(qty)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div className="sp-section">
              <div className="sp-section-head">
                <h3 className="sp-section-title">ผลผลิต</h3>
              </div>
              <div className="sp-section-body">
                {Object.entries(result.totalOutput).map(([itemId, qty]) => {
                  const name = recipes.find(r => r.id === itemId)?.name ?? itemNames[itemId] ?? itemId;
                  return (
                    <div key={itemId} className="sp-output-row">
                      <ItemThumbnail id={itemId} size={26} />
                      <span className="sp-output-name">{name}</span>
                      <span className="sp-output-qty">{fmtPile(qty)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* detail per machine */}
          <div className="sp-section">
            <div className="sp-section-head">
              <h3 className="sp-section-title">รายละเอียดแต่ละเครื่อง</h3>
            </div>
            <div className="sp-section-body" style={{ padding: 0 }}>
              {result.rounds.map((round, idx) => {
                const r = round.recipes[0];
                if (!r) return null;
                const machine = machineMap.get(r.machineId);
                const recipe = recipes.find(rx => rx.id === r.recipeId);
                return (
                  <div key={round.roundNumber} style={{
                    padding: '14px 16px',
                    borderBottom: idx < result.rounds.length - 1 ? '1px solid #f1f3f5' : 'none',
                  }}>
                    {/* machine + recipe + qty — single scannable line */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <ItemThumbnail id={r.machineId} size={28} />
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#141518', whiteSpace: 'nowrap' }}>
                            {machine?.machine_name ?? r.machineId}
                          </div>
                          <div style={{ fontSize: 11, color: '#9ca3af' }}>×{r.slotsUsed} เครื่อง</div>
                        </div>
                      </div>

                      <div style={{ color: '#d1d5db', fontSize: 16, flexShrink: 0 }}>→</div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <ItemThumbnail id={r.recipeId} size={28} />
                        <div>
                          <div style={{ fontSize: 13, color: '#374151' }}>{r.recipeName}</div>
                          <div style={{ fontSize: 15, fontWeight: 700, color: '#141518' }}>{fmtPile(r.unitsProduced)}</div>
                        </div>
                      </div>
                    </div>

                    {/* ingredients — indented list below */}
                    {recipe && Object.entries(recipe.ingredients).length > 0 && (
                      <div style={{
                        marginTop: 10,
                        marginLeft: 8,
                        paddingLeft: 12,
                        borderLeft: '2px solid #e4e6ea',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}>
                        <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 2 }}>ต้องเตรียม</div>
                        {Object.entries(recipe.ingredients).map(([ingId, perUnit]) => {
                          const totalNeed = r.unitsProduced * perUnit;
                          const name = recipes.find(rx => rx.id === ingId)?.name ?? itemNames[ingId] ?? ingId;
                          return (
                            <div key={ingId} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
                              <ItemThumbnail id={ingId} size={22} />
                              <span style={{ flex: 1, color: '#374151' }}>{name}</span>
                              <span style={{ fontWeight: 600, color: '#141518', fontVariantNumeric: 'tabular-nums' }}>{fmtPile(totalNeed)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="sp-actions">
            <button className="sp-btn-secondary" onClick={() => setStep(1)}>แก้ไข</button>
            <button className="sp-btn-reset" onClick={handleReset}>เริ่มใหม่</button>
          </div>
        </div>
      )}
    </div>
  );
}
