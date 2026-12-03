import { ExternalMachinesPage } from './components/Floors/ExternalMachinesPage';
import './components/Store/StoreClosed.css';
import { MachineLayout } from './components/MachineLayout/MachineLayout';
import { Withdrawals } from './components/Withdrawals/Withdrawals';
import { ItemVisualProvider } from './components/shared/ItemVisual';
import { useEffect, useRef, useState } from 'react';
import {
  Layout,
  Menu,
  Alert,
  Spin,
  Empty,
  Button,
  message,
  Skeleton,
  Drawer,
  Divider,
  Input,
} from 'antd';

import {
  BarChartOutlined as _BarChartOutlined,
  DatabaseOutlined,
  SaveOutlined,
  PlayCircleOutlined,
  LoadingOutlined,
  MenuOutlined,
  InboxOutlined,
  ArrowLeftOutlined,
  ClockCircleOutlined,
  WalletOutlined,
  CalculatorOutlined,
  AimOutlined,
  CloudOutlined,
  CloseCircleFilled,
  TeamOutlined,
  ApartmentOutlined as _ApartmentOutlined,
  GiftOutlined,
  LockOutlined,
  ScheduleOutlined,
} from '@ant-design/icons';

import { useAppState } from './hooks/useAppState';
import { TargetItemForm } from './components/Sidebar/TargetItemForm';
import { TargetItemList } from './components/Sidebar/TargetItemList';
import { StockEditor } from './components/Sidebar/StockEditor';
import { ShoppingListTable } from './components/MainPanel/ShoppingListTable';
import { MachineWorkloadTable } from './components/MainPanel/MachineWorkloadTable';
import { ProductionPlanner } from './components/Planner/ProductionPlanner';
import { DataEditor } from './components/DataEditor/DataEditor';
import { StockInventory } from './components/Inventory/StockInventory';
import { FloorTimerDashboard } from './components/Floors/FloorTimerDashboard';
import { BudgetHistory } from './components/DataEditor/BudgetHistory';
import { ProductionTargetsBoard } from './components/Targets/ProductionTargetsBoard';
import { AssignmentEditor } from './components/Organization/AssignmentEditor';
import { AssignmentSummary } from './components/Organization/AssignmentSummary';
import { OrganizationChart } from './components/Organization/OrganizationChart';
import { ContributorReturns } from './components/Organization/ContributorReturns';
import { ProductionFlowBoard } from './components/Planner/ProductionFlowBoard';
// import { StorePage } from './components/Store/StorePage';
import { StorePage } from './components/Store/StorePage';
import { CharacterTracker } from './components/CharacterTracker/CharacterTracker';
import { ProductionCalculator } from './components/shared/ProductionCalculator';
import { CraftingGuide } from './components/CraftingGuide/CraftingGuide';
import type { SaveStatus } from './hooks/useAppState';
import { WelcomeBanner } from './components/shared/WelcomeBanner';
import { QuestCalculator } from './components/Quest/QuestCalculator';
import { SessionPlanner } from './components/SessionPlanner/SessionPlanner';

const { Sider, Content } = Layout;

type MainView = 'external-machines' | 'crafting-guide' | 'machine-layout' | 'withdrawal-admin' | 'withdrawals' | 'assignments' | 'planner' | 'shared-planner' | 'production-flow' | 'data' | 'inventory' | 'floors' | 'targets' | 'budget' | 'organization' | 'contributor-returns' | 'calculator' | 'character-tracker' | 'quest' | 'session-planner';

const ADMIN_VIEWS: MainView[] = ['external-machines', 'crafting-guide', 'machine-layout', 'planner', 'production-flow', 'assignments', 'shared-planner', 'data', 'inventory', 'floors', 'targets', 'budget', 'organization', 'contributor-returns', 'calculator', 'character-tracker', 'quest', 'session-planner'];
const PUBLIC_VIEWS: MainView[] = ['external-machines', 'floors', 'calculator', 'crafting-guide', 'quest'];
const isAdminPath = () => window.location.pathname.replace(/\/+$/, '') === '/admin';
function savedNavigation(admin: boolean): MainView {
  try {
    const saved = localStorage.getItem(admin ? 'admin-view' : 'app-view') as MainView | null;
    if (saved && (admin ? ADMIN_VIEWS : PUBLIC_VIEWS).includes(saved)) return saved;
  } catch { /* Storage may be unavailable. */ }
  return 'floors';
}

const NAV_ITEMS = [
  { key: 'external-machines', icon: <ClockCircleOutlined />, label: 'เครื่องนอก' },
  { key: 'crafting-guide', icon: <_ApartmentOutlined />, label: 'ไกด์การคราฟ' },
  { key: 'quest', icon: <GiftOutlined />, label: 'คำนวณเควส' },
  { key: 'session-planner', icon: <ScheduleOutlined />, label: 'วางแผน Session' },
  { key: 'machine-layout', icon: <_ApartmentOutlined />, label: 'จัดเครื่องลงชั้น' },
  {
    key: 'floors',
    icon: <ClockCircleOutlined />,
    label: 'สถานะชั้น',
  },
  { key: 'character-tracker', icon: <TeamOutlined />, label: 'ติดตามตัวละคร' },
  { key: 'withdrawals', icon: <InboxOutlined />, label: 'เบิกสินค้า' },
  { key: 'withdrawal-admin', icon: <InboxOutlined />, label: 'จัดการการเบิก' },
  { key: 'planner', icon: <AimOutlined />, label: 'วางแผนการผลิต' },
  { key: 'production-flow', icon: <_ApartmentOutlined />, label: 'ผังการผลิต' },
  { key: 'assignments', icon: <TeamOutlined />, label: 'มอบหมายงาน' },
  {
    key: 'shared-planner',
    icon: <CloudOutlined />,
    label: 'แผนส่วนกลาง',
  },
  {
    key: 'data',
    icon: <DatabaseOutlined />,
    label: 'จัดการข้อมูล',
  },
  {
    key: 'inventory',
    icon: <InboxOutlined />,
    label: 'คลังสต็อก',
  },
  {
    key: 'targets',
    icon: <AimOutlined />,
    label: 'เป้าหมายการผลิต',
  },
  {
    key: 'budget',
    icon: <WalletOutlined />,
    label: 'งบประมาณ',
  },
  {
    key: 'organization',
    icon: <TeamOutlined />,
    label: 'ผังบริษัท',
  },
  {
    key: 'contributor-returns',
    icon: <GiftOutlined />,
    label: 'จ่ายคืน',
  },
  {
    key: 'calculator',
    icon: <CalculatorOutlined />,
    label: 'เครื่องคิดเลข',
  },
];

const SIDER_W = 200;

// ─────────────────────────────────────────────────────────────────────────────
// Save + Calculate buttons
// ─────────────────────────────────────────────────────────────────────────────

function SidebarActions({
  onSave,
  onCalculate,
  saveStatus,
  saveError,
  loading,
  canCalculate,
}: {
  onSave: () => Promise<void>;
  onCalculate: () => Promise<void>;
  saveStatus: SaveStatus;
  saveError: string | null;
  loading: boolean;
  canCalculate: boolean;
}) {
  const [msgApi, ctx] = message.useMessage();

  const handleSave = async () => {
    await onSave();

    if (saveStatus !== 'error') {
      msgApi.success('บันทึกสต็อกสำเร็จ');
    }
  };

  return (
    <>
      {ctx}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {saveError && saveStatus === 'error' && (
          <Alert
            message={saveError}
            type="error"
            showIcon
            style={{ fontSize: 12 }}
          />
        )}

        <Button
          icon={<SaveOutlined />}
          onClick={handleSave}
          loading={saveStatus === 'saving'}
          block
        >
          บันทึกสต็อก
        </Button>

        <Button
          type="primary"
          icon={<PlayCircleOutlined />}
          onClick={onCalculate}
          loading={loading}
          disabled={!canCalculate}
          block
        >
          คำนวณ
        </Button>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Calculator: หาร 99
// ─────────────────────────────────────────────────────────────────────────────

function Divide99Calculator() {
  const [number, setNumber] = useState('');
  const [mode, setMode] = useState<'divide' | 'multiply'>('divide');
  const value = Math.max(0, Math.floor(Number(number) || 0));
  const symbol = mode === 'divide' ? '÷' : '×';

  return (
    <div className="prod-calc">
      <div className="prod-calc__header">
        <span className="prod-calc__title">แปลงชิ้น ↔ กอง</span>
        <div className="prod-calc__tabs" aria-label="ทิศทางแปลง">
          <button className={mode === 'divide' ? 'active' : ''} aria-pressed={mode === 'divide'} onClick={() => setMode('divide')}>
            ชิ้น → กอง
          </button>
          <button className={mode === 'multiply' ? 'active' : ''} aria-pressed={mode === 'multiply'} onClick={() => setMode('multiply')}>
            กอง → ชิ้น
          </button>
        </div>
      </div>

      <div className="prod-calc__info" style={{ marginBottom: 4 }}>1 กอง = 99 ชิ้น</div>

      <div className="prod-calc__row">
        <span>{mode === 'divide' ? 'จำนวนชิ้น' : 'จำนวนกอง'}</span>
        <Input
          type="number" min={0} size="large"
          value={number}
          aria-label={mode === 'divide' ? 'จำนวนชิ้น' : 'จำนวนกอง'}
          placeholder={mode === 'divide' ? 'กรอกจำนวนชิ้น' : 'กรอกจำนวนกอง'}
          onChange={e => setNumber(e.target.value === '' ? '' : String(Math.max(0, Math.floor(Number(e.target.value) || 0))))}
          suffix={number ? <CloseCircleFilled onClick={() => setNumber('')} style={{ color: '#94a3b8', cursor: 'pointer' }} /> : null}
          style={{ fontSize: 18 }}
        />
      </div>

      {number && (
        <div className="prod-calc__result" role="status" aria-live="polite">
          <div className="prod-calc__result-stacks-row">
            {mode === 'divide' ? (
              <>
                <span className="prod-calc__result-num">{Math.floor(value / 99).toLocaleString('th-TH')}</span>
                <span className="prod-calc__result-unit">กอง</span>
                {value % 99 > 0 && <span className="prod-calc__result-rem">+ {(value % 99).toLocaleString('th-TH')} ชิ้น</span>}
              </>
            ) : (
              <>
                <span className="prod-calc__result-num">{(value * 99).toLocaleString('th-TH')}</span>
                <span className="prod-calc__result-unit">ชิ้น</span>
              </>
            )}
          </div>
          <span className="prod-calc__result-total">{number} {symbol} 99</span>
        </div>
      )}
      {!number && <p className="prod-calc__empty">กรอกตัวเลขเพื่อแปลงหน่วย</p>}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page heading
// ─────────────────────────────────────────────────────────────────────────────

function PageHead({
  title,
  sub,
}: {
  title: string;
  sub?: string;
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h2
        style={{
          fontSize: 18,
          fontWeight: 600,
          color: '#0f172a',
          margin: 0,
        }}
      >
        {title}
      </h2>

      {sub && (
        <p
          style={{
            fontSize: 13,
            color: '#64748b',
            margin: '3px 0 0',
          }}
        >
          {sub}
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar content
// ─────────────────────────────────────────────────────────────────────────────

function SidebarContent({
  isAdmin = false,
  view,
  setView,
  onNavClick,
  pendingWithdrawals = 0,
}: {
  isAdmin?: boolean;
  view: MainView;
  setView: (v: MainView) => void;
  onNavClick?: () => void;
  pendingWithdrawals?: number;
}) {
  // Build nav items with live badge on admin withdrawal view
  const navItems = NAV_ITEMS.filter(item => (isAdmin ? ADMIN_VIEWS : PUBLIC_VIEWS).includes(item.key as MainView)).map(item => {
    if (isAdmin && item.key === 'withdrawal-admin' && pendingWithdrawals > 0) {
      return {
        ...item,
        label: (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            {item.label}
            <span style={{
              background: '#ef4444', color: '#fff', borderRadius: 99,
              fontSize: 10, fontWeight: 700, minWidth: 16, height: 16,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              padding: '0 4px', lineHeight: 1, marginLeft: 6,
            }}>
              {pendingWithdrawals > 99 ? '99+' : pendingWithdrawals}
            </span>
          </span>
        ),
      };
    }
    return item;
  });
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      {/* Brand */}
      <div
        style={{
          padding: '16px 16px 12px',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: '#0f172a',
          }}
        >
          โรงงานคำนวณทรัพยากร
        </div>

        <div
          style={{
            fontSize: 11,
            color: '#94a3b8',
            marginTop: 2,
          }}
        >
          {isAdmin ? 'ผู้ดูแลระบบ · Admin' : 'ระบบวางแผนการผลิต'}
        </div>
      </div>

      {/* Navigation */}
      <Menu
        mode="inline"
        selectedKeys={[view]}
        onClick={({ key }) => {
          setView(key as MainView);
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
          onNavClick?.();
        }}
        items={navItems}
        style={{
          borderRight: 0,
          paddingTop: 6,
          fontSize: 13,
          flexShrink: 0,
        }}
      />

    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BOM Workspace
// ─────────────────────────────────────────────────────────────────────────────

function BomWorkspace({
  onBack,
  recipes,
  stocks,
  stockImages,
  itemNames,
  targetItems,
  addTargetItem,
  removeTargetItem,
  updateStock,
  saveStocks,
  runCalculation,
  calculationResult,
  loading,
  initError,
  calcError,
  saveStatus,
  saveError,
}: {
  onBack: () => void;
  recipes: ReturnType<typeof useAppState>['recipes'];
  stocks: ReturnType<typeof useAppState>['stocks'];
  stockImages: ReturnType<typeof useAppState>['stockImages'];
  itemNames: ReturnType<typeof useAppState>['itemNames'];
  targetItems: ReturnType<typeof useAppState>['targetItems'];
  addTargetItem: ReturnType<typeof useAppState>['addTargetItem'];
  removeTargetItem: ReturnType<typeof useAppState>['removeTargetItem'];
  updateStock: ReturnType<typeof useAppState>['updateStock'];
  saveStocks: ReturnType<typeof useAppState>['saveStocks'];
  runCalculation: ReturnType<typeof useAppState>['runCalculation'];
  calculationResult: ReturnType<typeof useAppState>['calculationResult'];
  loading: boolean;
  initError: string | null;
  calcError: string | null;
  saveStatus: SaveStatus;
  saveError: string | null;
}) {
  return (
    <main className="bom-workspace">
      <header className="bom-workspace__header">
        <Button
          type="text"
          icon={<ArrowLeftOutlined />}
          onClick={onBack}
        >
          กลับไปหน้าหลัก
        </Button>

        <div>
          <h1>ผลการคำนวณ BOM</h1>
          <p>
            กำหนดเป้าหมาย ตรวจสต็อก และสรุปทรัพยากรที่ต้องใช้ในพื้นที่เดียว
          </p>
        </div>
      </header>

      {initError && (
        <Alert
          type="error"
          message="โหลดข้อมูลไม่สำเร็จ"
          description={initError}
          showIcon
        />
      )}

      {calcError && (
        <Alert
          type="warning"
          message="เกิดข้อผิดพลาดในการคำนวณ"
          description={calcError}
          showIcon
        />
      )}

      <section className="bom-workspace__controls">
        <div className="bom-workspace__targets">
          <h2>รายการที่ต้องการผลิต</h2>

          <TargetItemForm
            recipes={recipes}
            onAdd={addTargetItem}
          />

          {targetItems.length > 0 ? (
            <div style={{ marginTop: 14 }}>
              <TargetItemList
                items={targetItems}
                recipes={recipes}
                onRemove={removeTargetItem}
              />
            </div>
          ) : (
            <p className="bom-workspace__hint">
              เพิ่มรายการและจำนวนที่ต้องการผลิตก่อนคำนวณ
            </p>
          )}
        </div>

        <div className="bom-workspace__actions">
          <h2>คำนวณทรัพยากร</h2>

          <p>
            บันทึกสต็อกล่าสุดก่อน แล้วระบบจะคำนวณวัตถุดิบและชั่วโมงเครื่องจักรให้
          </p>

          <SidebarActions
            onSave={saveStocks}
            onCalculate={runCalculation}
            saveStatus={saveStatus}
            saveError={saveError}
            loading={loading}
            canCalculate={targetItems.length > 0}
          />
        </div>
      </section>

      <section className="bom-workspace__stock">
        <div>
          <h2>สต็อกปัจจุบัน</h2>

          <p>
            แก้ไขจำนวนที่มีอยู่เพื่อให้ผลลัพธ์สะท้อนคลังจริง
          </p>
        </div>

        <Divider style={{ margin: '14px 0' }} />

        {recipes.length === 0 ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : (
          <StockEditor
            recipes={recipes}
            stocks={stocks}
            stockImages={stockImages}
            itemNames={itemNames}
            onUpdate={updateStock}
          />
        )}
      </section>

      <section
        className="bom-workspace__results"
        aria-live="polite"
      >
        <div className="bom-workspace__results-heading">
          <h2>สรุปผลการคำนวณ</h2>

          {calculationResult && (
            <span>
              อ้างอิง {targetItems.length} รายการเป้าหมาย
            </span>
          )}
        </div>

        {loading && (
          <div className="bom-workspace__loading">
            <Spin
              indicator={
                <LoadingOutlined
                  style={{
                    fontSize: 32,
                    color: '#2563eb',
                  }}
                  spin
                />
              }
            />

            <p>กำลังคำนวณ…</p>
          </div>
        )}

        {!loading && calculationResult && (
          <div className="bom-workspace__result-grid">
            <section>
              <div className="result-label">
                รายการที่ต้องจัดหา
                <span>
                  {calculationResult.shopping_list.length} รายการ
                </span>
              </div>

              <ShoppingListTable
                entries={calculationResult.shopping_list}
                stocks={stocks}
                stockImages={stockImages}
              />
            </section>

            <section>
              <div className="result-label">
                ภาระงานเครื่องจักร
                <span>
                  {calculationResult.machine_workloads.length} เครื่อง
                </span>
              </div>

              <MachineWorkloadTable
                entries={calculationResult.machine_workloads}
              />
            </section>
          </div>
        )}

        {!loading &&
          !calculationResult &&
          !initError &&
          !calcError && (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="ผลลัพธ์จะแสดงที่นี่หลังจากกดคำนวณ"
              style={{ padding: '56px 0' }}
            />
          )}
      </section>
    </main>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main App
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  const [isAdmin, setIsAdmin] = useState(isAdminPath);
  const [adminUnlocked, setAdminUnlocked] = useState(() => {
    // Persist per browser session — clear when browser closes
    try { return sessionStorage.getItem('admin-pin-ok') === '1'; } catch { return false; }
  });
  const [adminPinDigits, setAdminPinDigits] = useState(['', '', '', '']);
  const [adminPinError, setAdminPinError] = useState(false);
  const adminPinRefs = useRef<(HTMLInputElement | null)[]>([]);
  const ADMIN_PIN = '0220';

  const handleAdminPin = (index: number, value: string) => {
    const d = value.replace(/\D/g, '').slice(-1);
    const next = [...adminPinDigits]; next[index] = d; setAdminPinDigits(next); setAdminPinError(false);
    if (d && index < 3) adminPinRefs.current[index + 1]?.focus();
    if (d && index === 3) {
      if (next.join('') === ADMIN_PIN) {
        try { sessionStorage.setItem('admin-pin-ok', '1'); } catch { /* ignore */ }
        setAdminUnlocked(true); setAdminPinDigits(['', '', '', '']);
      } else {
        setAdminPinError(true);
        setTimeout(() => { setAdminPinDigits(['', '', '', '']); setAdminPinError(false); adminPinRefs.current[0]?.focus(); }, 600);
      }
    }
  };
  const isInventoryPath = () => window.location.pathname.replace(/\/+$/, '') === '/inventory';
  const isStorePath = () => window.location.pathname.replace(/\/+$/, '') === '/store';
  const [isStore] = useState(isStorePath);
  const [publicInventory, setPublicInventory] = useState(isInventoryPath);
  const [view, setViewState] = useState<MainView>(() => {
    if (new URLSearchParams(window.location.search).has('externalTimer')) return 'external-machines';
    if (isInventoryPath()) return 'inventory';
    return savedNavigation(isAdminPath());
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bomOpen, setBomOpen] = useState(false);
  const [pendingWithdrawals, setPendingWithdrawals] = useState(0);

  // Store closed PIN unlock
  const STORE_PIN = '0220';
  const [storeUnlocked, setStoreUnlocked] = useState(false);
  const [storePinOpen, setStorePinOpen] = useState(false);
  const [storePinDigits, setStorePinDigits] = useState(['', '', '', '']);
  const [storePinError, setStorePinError] = useState(false);
  const storePinRefs = useRef<(HTMLInputElement | null)[]>([]);
  const handleStorePin = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...storePinDigits]; next[i] = d; setStorePinDigits(next);
    setStorePinError(false);
    if (d && i < 3) storePinRefs.current[i + 1]?.focus();
    if (d && i === 3) {
      const entered = [...next].join('');
      if (entered === STORE_PIN) { setStoreUnlocked(true); setStorePinOpen(false); setStorePinDigits(['', '', '', '']); }
      else { setStorePinError(true); setTimeout(() => { setStorePinDigits(['', '', '', '']); setStorePinError(false); storePinRefs.current[0]?.focus(); }, 600); }
    }
  };

  // Update document title with pending badge
  useEffect(() => {
    document.title = pendingWithdrawals > 0
      ? `(${pendingWithdrawals}) โรงงานคำนวณทรัพยากร`
      : 'โรงงานคำนวณทรัพยากร';
  }, [pendingWithdrawals]);

  // Poll pending withdrawal count every 30s — show badge + browser notification on new ones
  useEffect(() => {
    if (!isAdmin) { setPendingWithdrawals(0); return; }
    let lastCount = -1;
    const check = async () => {
      try {
        const res = await fetch('/api/withdrawals?status=pending&page=1');
        if (!res.ok) return;
        const data = await res.json() as { matched?: number };
        const count = data.matched ?? 0;
        setPendingWithdrawals(count);
        if (lastCount >= 0 && count > lastCount) {
          const diff = count - lastCount;
          // Browser notification
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('ใบเบิกสินค้าใหม่', {
              body: `มีใบเบิกรอส่ง ${diff} ใบใหม่ รวม ${count} ใบ`,
              icon: '/favicon.ico',
            });
          }
        }
        lastCount = count;
      } catch { /* silent */ }
    };
    void check();
    const id = window.setInterval(() => void check(), 30_000);
    return () => window.clearInterval(id);
  }, [isAdmin]);

  // Request notification permission once when user interacts
  useEffect(() => {
    if (isAdmin && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      const ask = () => {
        void Notification.requestPermission();
        window.removeEventListener('click', ask);
      };
      window.addEventListener('click', ask, { once: true });
    }
  }, [isAdmin]);

  const setView = (next: MainView) => {
    const admin = isAdminPath();
    if (!(admin ? ADMIN_VIEWS : PUBLIC_VIEWS).includes(next)) return;
    setViewState(next);
    try { localStorage.setItem(admin ? 'admin-view' : 'app-view', next); } catch { /* ignore */ }
  };

  useEffect(() => {
    const updateRoute = () => {
      const inventoryOnly = isInventoryPath();
      setPublicInventory(inventoryOnly);
      const admin = isAdminPath();
      setIsAdmin(admin);
      setViewState(inventoryOnly ? 'inventory' : savedNavigation(admin));
      setBomOpen(false);
      setDrawerOpen(false);
    };
    window.addEventListener('popstate', updateRoute);
    return () => window.removeEventListener('popstate', updateRoute);
  }, []);

  const {
    recipes,
    machines: _machines,
    stocks,
    stockImages,
    itemNames,
    applyData,
    targetItems,
    addTargetItem,
    removeTargetItem,
    updateStock,
    saveStocks,
    runCalculation,
    calculationResult,
    loading,
    initError,
    calcError,
    saveStatus,
    saveError,
  } = useAppState();

  const sidebarProps = {
    isAdmin,
    view,
    setView,
    pendingWithdrawals,
  };

  if (bomOpen) {
    return (
      <ItemVisualProvider recipes={recipes} machines={_machines} stockImages={stockImages} itemNames={itemNames}><BomWorkspace
        onBack={() => setBomOpen(false)}
        {...{
          recipes,
          stocks,
          stockImages,
          itemNames,
          targetItems,
          addTargetItem,
          removeTargetItem,
          updateStock,
          saveStocks,
          runCalculation,
          calculationResult,
          loading,
          initError,
          calcError,
          saveStatus,
          saveError,
        }}
      /></ItemVisualProvider>
    );
  }

  if (isStore) {
    if (storeUnlocked) return <StorePage />;
    return (
      <main className="store-closed" aria-labelledby="store-closed-title">
        <section className="store-closed__content">
          <div className="store-closed__portrait">
            <img src="/avatars/sorry.jpeg" alt="น้องเป็ดทำหน้าอ้อน ขอโทษที่ร้านปิด" width={736} height={736} />
            <span className="store-closed__sign">ร้านปิดแล้วน้า</span>
          </div>
          <div className="store-closed__message">
            <span className="store-closed__status"><span aria-hidden="true" />ร้านปิดให้บริการ</span>
            <h1 id="store-closed-title">ขออภัย<br />ร้านปิดแล้ว</h1>
            <p>ไว้ค่อยมาใหม่น้า<br />ขอบคุณทุกคนที่แวะมาหากัน</p>
            <div className="store-closed__thanks"><span aria-hidden="true">♡</span> แล้วเจอกันใหม่</div>
          </div>
        </section>
        <footer className="store-closed__footer">ขอบคุณที่เคยร่วมงานกันนะ :)</footer>

        {/* ปุ่มเปิดใช้งานอีกครั้ง — มุมขวาล่าง */}
        <button
          onClick={() => { setStorePinOpen(true); setTimeout(() => storePinRefs.current[0]?.focus(), 100); }}
          style={{
            position: 'fixed', bottom: 24, right: 24, zIndex: 50,
            background: 'rgba(0,0,0,0.45)', color: '#fff',
            border: 'none', borderRadius: 999,
            padding: '10px 18px', fontSize: 13, cursor: 'pointer',
            backdropFilter: 'blur(8px)',
          }}
        >
          🔓 เปิดใช้งานอีกครั้ง
        </button>

        {/* PIN dialog */}
        {storePinOpen && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 100,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }} onClick={(e) => { if (e.target === e.currentTarget) { setStorePinOpen(false); setStorePinDigits(['', '', '', '']); setStorePinError(false); } }}>
            <div style={{
              background: '#fff', borderRadius: 20, padding: '36px 32px',
              textAlign: 'center', width: 300, boxShadow: '0 20px 60px rgba(0,0,0,.2)',
            }}>
              <div style={{ fontSize: 28, marginBottom: 12 }}>🔑</div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: '#0f172a' }}>เปิดใช้งานร้าน</h2>
              <p style={{ margin: '0 0 24px', fontSize: 13, color: '#64748b' }}>ใส่ PIN เพื่อดำเนินการต่อ</p>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                {storePinDigits.map((d, i) => (
                  <div key={i} style={{ position: 'relative', width: 52, height: 52 }}>
                    <input
                      ref={el => { storePinRefs.current[i] = el; }}
                      type="password" inputMode="numeric" maxLength={1} value={d}
                      onChange={e => handleStorePin(i, e.target.value)}
                      onKeyDown={e => { if (e.key === 'Backspace' && !d && i > 0) storePinRefs.current[i - 1]?.focus(); }}
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'text', zIndex: 1 }}
                    />
                    <div style={{
                      width: 52, height: 52, borderRadius: '50%',
                      border: `2px solid ${storePinError ? '#ef4444' : d ? '#f59e0b' : '#e2e8f0'}`,
                      background: storePinError ? '#fef2f2' : d ? '#fffbeb' : '#f8fafc',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'border-color .15s, background .15s',
                    }}>
                      {d && <div style={{ width: 12, height: 12, borderRadius: '50%', background: storePinError ? '#ef4444' : '#f59e0b' }} />}
                    </div>
                  </div>
                ))}
              </div>
              {storePinError && <p style={{ marginTop: 14, fontSize: 12, color: '#ef4444' }}>PIN ไม่ถูกต้อง</p>}
              <button onClick={() => { setStorePinOpen(false); setStorePinDigits(['', '', '', '']); setStorePinError(false); }}
                style={{ marginTop: 20, background: 'none', border: 'none', fontSize: 13, color: '#94a3b8', cursor: 'pointer' }}>
                ยกเลิก
              </button>
            </div>
          </div>
        )}
      </main>
    );
  }

  // Admin PIN gate
  if (isAdmin && !adminUnlocked) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ background: '#fff', borderRadius: 16, padding: '40px 32px', boxShadow: '0 4px 24px rgba(0,0,0,.1)', textAlign: 'center', width: 320 }}>
          <LockOutlined style={{ fontSize: 32, color: '#2563eb', marginBottom: 16 }} />
          <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 700, color: '#0f172a' }}>Admin</h2>
          <p style={{ margin: '0 0 24px', fontSize: 13, color: '#64748b' }}>ใส่ PIN เพื่อเข้าใช้งาน</p>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center' }}>
            {adminPinDigits.map((d, i) => (
              <div key={i} style={{ position: 'relative', width: 52, height: 52 }}>
                <input ref={el => { adminPinRefs.current[i] = el; }} type="password" inputMode="numeric" maxLength={1} value={d}
                  autoFocus={i === 0}
                  onChange={e => handleAdminPin(i, e.target.value)}
                  onKeyDown={e => { if (e.key === 'Backspace' && !d && i > 0) adminPinRefs.current[i - 1]?.focus(); }}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'text', zIndex: 1 }}
                />
                <div style={{ width: 52, height: 52, borderRadius: '50%', border: `2px solid ${adminPinError ? '#ef4444' : d ? '#2563eb' : '#e2e8f0'}`, background: adminPinError ? '#fef2f2' : d ? '#eff6ff' : '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'border-color .15s' }}>
                  {d && <div style={{ width: 12, height: 12, borderRadius: '50%', background: adminPinError ? '#ef4444' : '#2563eb' }} />}
                </div>
              </div>
            ))}
          </div>
          {adminPinError && <p style={{ fontSize: 12, color: '#ef4444', marginTop: 12 }}>PIN ไม่ถูกต้อง</p>}
        </div>
      </div>
    );
  }

  // A compact share link for teammates who only need to check the current stock.
  // It intentionally renders the same Inventory component and app data, without
  // exposing the surrounding navigation UI.

  if (publicInventory) {
    return <ItemVisualProvider recipes={recipes} machines={_machines} stockImages={stockImages} itemNames={itemNames}>
      <main className="public-inventory-page">
        <div className="public-inventory-page__content">
          <PageHead title="คลังสต็อก" sub="รายการวัตถุดิบและสินค้าที่มีอยู่ในคลังตอนนี้" />
          <StockInventory stocks={stocks} stockImages={stockImages} itemNames={itemNames} recipes={recipes} />
        </div>
      </main>
    </ItemVisualProvider>;
  }

  return (
    <ItemVisualProvider recipes={recipes} machines={_machines} stockImages={stockImages} itemNames={itemNames}><Layout style={{ minHeight: '100vh' }}>
      {/* Mobile hamburger bar */}
      <div
        style={{
          display: 'none',
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 200,
          background: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          height: 48,
          alignItems: 'center',
          padding: '0 16px',
          justifyContent: 'space-between',
        }}
        className="mobile-topbar"
      >
        <Button
          type="text"
          icon={<MenuOutlined />}
          onClick={() => setDrawerOpen(true)}
          style={{ color: '#374151' }}
        />

        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: '#0f172a',
          }}
        >
          โรงงานคำนวณทรัพยากร
        </span>

        <div style={{ width: 32 }} />
      </div>

      {/* Mobile drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="left"
        width={220}
        styles={{
          body: {
            padding: 0,
          },
          header: {
            display: 'none',
          },
        }}
        className="mobile-drawer"
      >
        <SidebarContent
          {...sidebarProps}
          onNavClick={() => setDrawerOpen(false)}
        />
      </Drawer>

      {/* Desktop sider */}
      <Sider
        width={SIDER_W}
        style={{
          background: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
          overflow: 'auto',
          overflowX: 'hidden',
        }}
        className="desktop-sider"
      >
        <SidebarContent {...sidebarProps} />
      </Sider>

      {/* Main content */}
      <Layout className="main-layout">
        <Content
          style={{
            minHeight: '100vh',
            background: '#f8fafc',
            overflowY: view === 'machine-layout' ? 'visible' : 'auto',
          }}
        >
          {isAdmin && view === 'machine-layout' && <MachineLayout machines={_machines} />}
          {view === 'crafting-guide' && (
            <div className="page-content">
              <CraftingGuide
                recipes={recipes}
                machines={_machines}
                stocks={stocks}
                stockImages={stockImages}
                itemNames={itemNames}
              />
            </div>
          )}
          {view === 'withdrawals' && <div className="page-content"><Withdrawals key="public-withdrawals" onData={applyData} /></div>}
          {isAdmin && view === 'withdrawal-admin' && <div className="page-content"><Withdrawals key="admin-withdrawals" admin onData={applyData} /></div>}
          {view === 'quest' && (
            <div className="page-content">
              <PageHead title="คำนวณเควส" sub="กรอกสูตรของกิจกรรม แล้วใส่จำนวนที่ต้องการ — ระบบคำนวณวัตถุดิบรวมให้เลย" />
              <QuestCalculator stockImages={stockImages} recipes={recipes} />
            </div>
          )}
          {view === 'data' && (
            <div className="page-content">
              <div className="page-head-with-action">
                <PageHead
                  title="จัดการข้อมูล"
                  sub="เพิ่ม แก้ไข หรือลบสูตรการผลิต เครื่องจักร และสต็อกวัตถุดิบ"
                />

                <Button
                  type="primary"
                  onClick={() => setBomOpen(true)}
                >
                  เปิดหน้าคำนวณ BOM
                </Button>
              </div>

              <DataEditor
                initialRecipes={recipes}
                initialMachines={_machines}
                initialStocks={stocks}
                initialStockImages={stockImages}
                initialItemNames={itemNames}
                onDataChanged={applyData}
              />
            </div>
          )}

          {view === 'planner' && (
            <div className="page-content planner-page-content">
              <PageHead
                title="แผนการผลิตส่วนตัว"
                sub="บันทึกเฉพาะในเบราว์เซอร์นี้ ใช้ทดลองวางแผนได้โดยไม่กระทบคนอื่น"
              />

              <ProductionPlanner recipes={recipes} stocks={stocks} machines={_machines} />
            </div>
          )}

          {view === 'shared-planner' && (
            <div className="page-content planner-page-content">
              <PageHead
                title="แผนการผลิตส่วนกลาง"
                sub="แผนเดียวที่ทุกคนเห็นและแก้ไขร่วมกัน ข้อมูลบันทึกในระบบอัตโนมัติ"
              />
              <ProductionPlanner recipes={recipes} stocks={stocks} machines={_machines} mode="shared" />
            </div>
          )}

          {view === 'production-flow' && (
            <div className="page-content planner-page-content">
              <PageHead
                title="แผนส่งต่อระหว่างชั้น"
                sub="ดูการผลิตที่เชื่อมกันระหว่างชั้นจากแผนส่วนกลาง โดยไม่กระทบแผนเดิม"
              />
              <ProductionFlowBoard />
            </div>
          )}

          {view === 'inventory' && (
            <div className="page-content">
              <PageHead
                title="คลังสต็อก"
                sub="รายการวัตถุดิบและสินค้าที่มีอยู่ในคลังตอนนี้"
              />

              <StockInventory
                canEdit={isAdmin}
                stocks={stocks}
                stockImages={stockImages}
                itemNames={itemNames}
                recipes={recipes}
                onStockChanged={async () => { /* reload handled by useAppState polling */ }}
              />
            </div>
          )}

          {view === 'external-machines' && (
            <div className="page-content floor-page-content">
              <WelcomeBanner />
              <PageHead title="เครื่องนอก" sub="ตั้งชื่อและจับเวลาเครื่องนอกของคุณ" />
              <ExternalMachinesPage />
            </div>
          )}

          {view === 'floors' && (
            <div className="page-content floor-page-content">
              <PageHead
                title="สถานะชั้นผลิต"
                sub="ติดตามเวลาทำงานของแต่ละชั้น และเริ่มรอบการผลิตใหม่ได้จากหน้านี้"
              />

              <FloorTimerDashboard />
            </div>
          )}

          {view === 'targets' && (
            <div className="page-content">
              <PageHead
                title="เป้าหมายการผลิต"
                sub="ดูชุดสินค้าแปรรูปตามอาชีพของแต่ละชั้น และเทียบยอดในสต็อกกับจำนวนที่อยากมี"
              />

              <ProductionTargetsBoard
                recipes={recipes}
                machines={_machines}
                stocks={stocks}
                itemNames={itemNames}
              />
            </div>
          )}

          {view === 'budget' && (
            <div className="page-content">
              <PageHead
                title="งบประมาณ"
                sub="สรุปยอดใช้จ่าย และประวัติการซื้อสต็อก — จัดการงบและบันทึกรายการซื้อได้ที่ จัดการข้อมูล"
              />

              <BudgetHistory recipes={recipes} itemNames={itemNames} onStockChanged={async () => {
                const { fetchAllData } = await import('./api/client');
                applyData(await fetchAllData());
              }} />
            </div>
          )}

          {view === 'assignments' && (
            <div className="page-content">
              <PageHead title="มอบหมายงาน" sub="ใครทำอะไร จำนวนเท่าไหร่" />
              <div className="assignments-layout">
                <section className="assignments-summary-panel">
                  <h3 className="assignments-panel-title">ภาพรวมความคืบหน้า</h3>
                  <AssignmentSummary />
                </section>
                <section className="assignments-editor-panel">
                  <h3 className="assignments-panel-title">มอบหมายงาน</h3>
                  <AssignmentEditor recipes={recipes} stocks={stocks} itemNames={itemNames} />
                </section>
              </div>
            </div>
          )}

          {view === 'organization' && (
            <div className="page-content organization-page-content">
              <PageHead
                title="ผังบริษัท"
                sub="สมาชิกทีม Pixel Factory"
              />
              <OrganizationChart
                  stocks={stocks}
                  itemNames={itemNames}
                  nameToId={Object.fromEntries(
                    Object.entries(itemNames).map(([id, name]) => [name, id])
                  )}
                />
            </div>
          )}

          {isAdmin && view === 'contributor-returns' && (
            <div className="page-content">
              <PageHead
                title="จ่ายคืน"
                sub="สรุปของที่แต่ละคนเติมมา และบันทึกการส่งคืนให้ผู้เติม"
              />
              <ContributorReturns />
            </div>
          )}

          {view === 'calculator' && (
            <div className="page-content calc-page">
              <PageHead title="เครื่องคิดเลข" sub="คำนวณการผลิตและแปลงหน่วยกอง" />
              <div className="calc-page__grid">
                <div className="calc-page__card">
                  <ProductionCalculator recipes={recipes} />
                </div>
                <div className="calc-page__card">
                  <Divide99Calculator />
                </div>
              </div>
            </div>
          )}

          {isAdmin && view === 'character-tracker' && (
            <div className="page-content">
              <CharacterTracker recipes={recipes} machines={_machines} stockImages={stockImages} itemNames={itemNames} />
            </div>
          )}

          {view === 'session-planner' && isAdmin && (
            <div className="page-content">
              <SessionPlanner recipes={recipes} machines={_machines} stocks={stocks} itemNames={itemNames} />
            </div>
          )}
        </Content>
      </Layout>
    </Layout></ItemVisualProvider>
  );
}
