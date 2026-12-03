import { useState } from 'react';
import { InputNumber, message } from 'antd';
import { PlusOutlined, DeleteOutlined, CopyOutlined } from '@ant-design/icons';
import type { Recipe, StockImageMap } from '../../types';

const fmt = (v: number) => v.toLocaleString('th-TH');
let _id = 1;
const uid = () => _id++;

interface Ing { id: number; name: string; qty: number }

interface QuestCalculatorProps {
  stockImages?: StockImageMap;
  recipes?: Recipe[];
}

const PRESETS = [{
  emoji: '🪔', label: 'กระทง', output: 10,
  items: [
    { name: 'ธูปหอม', qty: 10 }, { name: 'เทียน', qty: 5 },
    { name: 'ก้านกล้วย', qty: 2 }, { name: 'ดอกบัว', qty: 5 },
    { name: 'กรีนเฮิร์บ', qty: 3 }, { name: 'ผลึกน้ำ', qty: 1 },
  ],
}];

export function QuestCalculator({ stockImages = {}, recipes = [] }: QuestCalculatorProps) {
  const [outputQty, setOutputQty] = useState(10);
  const [targetQty, setTargetQty] = useState(100);
  const [ings, setIngs] = useState<Ing[]>([{ id: uid(), name: '', qty: 1 }]);
  const [msgApi, ctx] = message.useMessage();

  const batches = outputQty > 0 ? Math.ceil(targetQty / outputQty) : 0;
  const actual  = batches * outputQty;
  const rows    = ings.filter(r => r.name.trim()).map(r => ({ ...r, total: r.qty * batches }));
  const grand   = rows.reduce((s, r) => s + r.total, 0);

  // lookup image: check stockImages by name, then recipes by name
  const getImg = (name: string): string | undefined => {
    // 1. stockImages keyed by raw name
    if (stockImages[name]) return stockImages[name];
    // 2. recipe image by name match
    const recipe = recipes.find(r => r.name === name);
    if (recipe?.image) return recipe.image;
    // 3. stockImages keyed by recipe id
    if (recipe && stockImages[recipe.id]) return stockImages[recipe.id];
    return undefined;
  };

  const copy = () => {
    if (!rows.length) return;
    const txt = rows.map(r => `• ${r.name} ×${fmt(r.total)}`).join('\n');
    navigator.clipboard.writeText(`ต้องการ ${fmt(targetQty)} ชิ้น · ทำ ${fmt(batches)} รอบ\n${txt}\nรวม ${fmt(grand)} ชิ้น`)
      .then(() => msgApi.success('คัดลอกแล้ว'))
      .catch(() => msgApi.error('ล้มเหลว'));
  };

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      {ctx}

      {/* ── LEFT: input panel ──────────────────────────────────── */}
      <div style={{
        flex: '1 1 300px', background: '#fff',
        border: '1px solid #e2e8f0', borderRadius: 12, padding: 16,
        display: 'flex', flexDirection: 'column', gap: 12,
      }}>

        {/* Presets */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {PRESETS.map(p => (
            <button key={p.label} onClick={() => {
              setOutputQty(p.output);
              setIngs(p.items.map(it => ({ id: uid(), name: it.name, qty: it.qty })));
            }} style={{
              border: '1px solid #bae6fd', borderRadius: 999,
              background: '#f0f9ff', color: '#0369a1',
              padding: '3px 12px', fontSize: 12, cursor: 'pointer',
            }}>{p.emoji} {p.label}</button>
          ))}
        </div>

        {/* Output + Target in one row */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>ผลผลิต / ครั้ง</div>
            <InputNumber min={1} value={outputQty} onChange={v => setOutputQty(v ?? 1)}
              style={{ width: '100%' }} addonAfter="ชิ้น" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>ต้องการทั้งหมด</div>
            <InputNumber min={1} value={targetQty} onChange={v => setTargetQty(v ?? 1)}
              style={{ width: '100%' }} addonAfter="ชิ้น" />
          </div>
        </div>

        {/* Ingredient rows */}
        <div>
          <div style={{ fontSize: 11, color: '#64748b', marginBottom: 6 }}>วัตถุดิบ / ครั้ง</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {ings.map((r, i) => (
              <div key={r.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  value={r.name}
                  onChange={e => setIngs(p => p.map(x => x.id === r.id ? { ...x, name: e.target.value } : x))}
                  placeholder={`รายการที่ ${i + 1}`}
                  style={{
                    flex: 1, border: '1px solid #e2e8f0', borderRadius: 7,
                    padding: '6px 10px', fontSize: 13, color: '#0f172a',
                    outline: 'none', background: '#fafafa',
                    minWidth: 0,
                  }}
                />
                <InputNumber
                  min={1} value={r.qty} controls={false}
                  onChange={v => setIngs(p => p.map(x => x.id === r.id ? { ...x, qty: v ?? 1 } : x))}
                  style={{ width: 64 }}
                />
                <button onClick={() => setIngs(p => p.filter(x => x.id !== r.id))}
                  disabled={ings.length === 1}
                  style={{
                    border: 'none', background: 'none', cursor: ings.length === 1 ? 'not-allowed' : 'pointer',
                    color: ings.length === 1 ? '#e2e8f0' : '#ef4444', padding: 4,
                    display: 'flex', alignItems: 'center',
                  }}>
                  <DeleteOutlined style={{ fontSize: 13 }} />
                </button>
              </div>
            ))}
          </div>
          <button onClick={() => setIngs(p => [...p, { id: uid(), name: '', qty: 1 }])}
            style={{
              marginTop: 7, width: '100%',
              border: '1px dashed #93c5fd', borderRadius: 7,
              background: 'transparent', color: '#3b82f6',
              padding: '6px', fontSize: 12, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
            }}>
            <PlusOutlined /> เพิ่มรายการ
          </button>
        </div>
      </div>

      {/* ── RIGHT: result panel ────────────────────────────────── */}
      <div style={{ flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: 10 }}>

        {/* Batch summary */}
        {batches > 0 && (
          <div style={{
            background: '#eff6ff', border: '1px solid #bfdbfe',
            borderRadius: 10, padding: '12px 14px',
          }}>
            <div style={{ fontSize: 11, color: '#3b82f6', marginBottom: 4 }}>ต้องทำ</div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#1d4ed8', lineHeight: 1 }}>
              {fmt(batches)}<span style={{ fontSize: 13, fontWeight: 400, color: '#64748b', marginLeft: 5 }}>ครั้ง</span>
            </div>
            {actual > targetQty && (
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                ได้จริง {fmt(actual)} ชิ้น · เกิน {fmt(actual - targetQty)}
              </div>
            )}
          </div>
        )}

        {/* Material results */}
        {rows.length > 0 && (
          <div style={{
            background: '#fff', border: '1px solid #e2e8f0',
            borderRadius: 10, overflow: 'hidden',
          }}>
            {rows.map((r, i) => {
              const img = getImg(r.name);
              return (
                <div key={r.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '8px 14px',
                  borderBottom: i < rows.length - 1 ? '1px solid #f1f5f9' : 'none',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    {/* รูปวัตถุดิบ */}
                    <div style={{
                      width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                      background: '#f1f5f9', border: '1px solid #e2e8f0',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      overflow: 'hidden',
                    }}>
                      {img
                        ? <img src={img} alt={r.name} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 2 }} />
                        : <span style={{ fontSize: 16 }}>📦</span>
                      }
                    </div>
                    <span style={{ fontSize: 13, color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.name}
                    </span>
                  </div>
                  <span style={{ fontSize: 16, fontWeight: 700, color: '#2563eb', flexShrink: 0, marginLeft: 8 }}>
                    {fmt(r.total)}
                  </span>
                </div>
              );
            })}

            {/* Grand total */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '10px 14px', background: '#f8fafc',
              borderTop: '2px solid #e2e8f0',
            }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#374151' }}>รวมทั้งหมด</span>
              <div>
                <span style={{ fontSize: 20, fontWeight: 800, color: '#0f172a' }}>{fmt(grand)}</span>
                <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 4 }}>ชิ้น</span>
              </div>
            </div>
          </div>
        )}

        {/* Copy button */}
        {rows.length > 0 && (
          <button onClick={copy} style={{
            border: '1px solid #e2e8f0', borderRadius: 8,
            background: '#fff', color: '#374151',
            padding: '8px', fontSize: 13, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
            <CopyOutlined /> คัดลอกผลลัพธ์
          </button>
        )}

        {/* Empty hint */}
        {rows.length === 0 && (
          <div style={{
            textAlign: 'center', padding: '24px 16px',
            color: '#94a3b8', fontSize: 13,
            border: '1px dashed #e2e8f0', borderRadius: 10,
          }}>
            กรอกวัตถุดิบทางซ้าย<br />ผลจะขึ้นที่นี่ทันที
          </div>
        )}
      </div>
    </div>
  );
}
