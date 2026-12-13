'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { topUpBalance, bulkTopUp, getBalanceHistory, type BalanceTransactionRow, type TopUpRecord } from './actions';

export interface EmployeeBalance {
  id: string;
  name: string;
  balance: number;
}

const TYPE_LABEL: Record<string, string> = {
  topup:      '儲值',
  deduction:  '點餐扣款',
  refund:     '退款',
  adjustment: '金額調整',
};

type ModalState =
  | { mode: 'closed' }
  | { mode: 'topup'; employee: EmployeeBalance }
  | { mode: 'bulk' }
  | { mode: 'history'; employee: EmployeeBalance };

export function BalancesClient({
  employees,
  topUpRecords,
}: {
  employees: EmployeeBalance[];
  topUpRecords: TopUpRecord[];
}) {
  const [modal, setModal] = useState<ModalState>({ mode: 'closed' });
  const closeModal = () => setModal({ mode: 'closed' });

  const negativeCount = employees.filter((e) => e.balance < 0).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">儲值管理</h1>
          <p className="text-sm text-zinc-500 mt-1">
            每人獨立的餐費儲值金，點餐自動扣款，餘額不夠仍可點餐（會標紅提醒）
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModal({ mode: 'bulk' })}
          className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition"
        >
          + 批次儲值
        </button>
      </div>

      {negativeCount > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          目前有 {negativeCount} 位員工餘額是負的（欠費），已排在列表最前面
        </div>
      )}

      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        {employees.length === 0 ? (
          <div className="p-8 text-center text-zinc-400 text-sm">還沒有員工資料</div>
        ) : (
          <table className="w-full">
            <thead className="bg-zinc-50 border-b border-zinc-200">
              <tr>
                <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-6 py-3">姓名</th>
                <th className="text-right text-xs font-semibold text-zinc-600 uppercase tracking-wider px-6 py-3">目前餘額</th>
                <th className="text-right text-xs font-semibold text-zinc-600 uppercase tracking-wider px-6 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {employees.map((e) => (
                <tr key={e.id} className={e.balance < 0 ? 'bg-red-50/50' : ''}>
                  <td className="px-6 py-4 text-sm font-medium text-zinc-900">{e.name}</td>
                  <td className={`px-6 py-4 text-sm text-right font-semibold ${e.balance < 0 ? 'text-red-600' : 'text-zinc-900'}`}>
                    NT$ {e.balance}
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setModal({ mode: 'history', employee: e })}
                      className="text-sm text-zinc-500 hover:text-zinc-800 mr-3"
                    >
                      明細
                    </button>
                    <button
                      type="button"
                      onClick={() => setModal({ mode: 'topup', employee: e })}
                      className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                    >
                      儲值
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <TopUpRecordsSection records={topUpRecords} />

      {modal.mode === 'topup' && (
        <Modal title={`幫「${modal.employee.name}」儲值`} onClose={closeModal}>
          <TopUpForm employee={modal.employee} onClose={closeModal} />
        </Modal>
      )}

      {modal.mode === 'bulk' && (
        <Modal title="批次儲值" onClose={closeModal}>
          <BulkTopUpForm employees={employees} onClose={closeModal} />
        </Modal>
      )}

      {modal.mode === 'history' && (
        <Modal title={`「${modal.employee.name}」儲值明細`} onClose={closeModal}>
          <HistoryView employeeId={modal.employee.id} />
        </Modal>
      )}
    </div>
  );
}

function TopUpRecordsSection({ records }: { records: TopUpRecord[] }) {
  const [query, setQuery] = useState('');

  const filtered = records.filter((r) => {
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      r.employeeName.toLowerCase().includes(q) ||
      (r.createdByName ?? '').toLowerCase().includes(q)
    );
  });

  const total = filtered.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-zinc-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">儲值紀錄</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            最近 {records.length} 筆儲值紀錄，可用員工姓名或操作人搜尋
          </p>
        </div>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜尋員工姓名或操作人"
          className="w-full sm:w-64 px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-zinc-400 text-sm">
          {records.length === 0 ? '還沒有任何儲值紀錄' : '沒有符合搜尋條件的紀錄'}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-4 sm:px-6 py-3 whitespace-nowrap">日期時間</th>
                  <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-4 sm:px-6 py-3 whitespace-nowrap">員工</th>
                  <th className="text-right text-xs font-semibold text-zinc-600 uppercase tracking-wider px-4 sm:px-6 py-3 whitespace-nowrap">金額</th>
                  <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-4 sm:px-6 py-3 whitespace-nowrap">操作人</th>
                  <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-4 sm:px-6 py-3">備註</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 sm:px-6 py-3 text-sm text-zinc-600 whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                    <td className="px-4 sm:px-6 py-3 text-sm font-medium text-zinc-900 whitespace-nowrap">{r.employeeName}</td>
                    <td className="px-4 sm:px-6 py-3 text-sm text-right font-semibold text-emerald-600 whitespace-nowrap">+{r.amount}</td>
                    <td className="px-4 sm:px-6 py-3 text-sm text-zinc-600 whitespace-nowrap">{r.createdByName ?? '—'}</td>
                    <td className="px-4 sm:px-6 py-3 text-sm text-zinc-500">{r.note ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 sm:px-6 py-3 bg-zinc-50 border-t border-zinc-100 text-sm text-zinc-600 text-right">
            篩選結果共 {filtered.length} 筆，合計 NT$ {total}
          </div>
        </>
      )}
    </div>
  );
}

function TopUpForm({ employee, onClose }: { employee: EmployeeBalance; onClose: () => void }) {
  const router = useRouter();
  const [amount, setAmount] = useState('1000');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0) {
      setError('請輸入大於 0 的整數金額');
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await topUpBalance({ employeeId: employee.id, amount: n, note });
      if (!r.ok) {
        setError(r.error ?? '儲值失敗');
        return;
      }
      onClose();
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-zinc-50 rounded-lg px-3 py-2 text-sm">
        <span className="text-zinc-500">目前餘額：</span>
        <span className={`font-medium ${employee.balance < 0 ? 'text-red-600' : 'text-zinc-900'}`}>
          NT$ {employee.balance}
        </span>
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">儲值金額 <span className="text-red-500">*</span></label>
        <input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={pending}
          autoFocus
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition disabled:bg-zinc-50"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">備註（選填）</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="例：本週餐費儲值"
          disabled={pending}
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition disabled:bg-zinc-50"
        />
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      <div className="flex gap-2 justify-end pt-2">
        <button type="button" onClick={onClose} disabled={pending} className="px-4 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition disabled:opacity-50">
          取消
        </button>
        <button type="submit" disabled={pending} className="px-4 py-2 rounded-lg text-sm bg-zinc-900 hover:bg-zinc-800 text-white font-medium transition disabled:opacity-50">
          {pending ? '儲值中...' : '確認儲值'}
        </button>
      </div>
    </form>
  );
}

function BulkTopUpForm({ employees, onClose }: { employees: EmployeeBalance[]; onClose: () => void }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set(employees.map((e) => e.id)));
  const [amount, setAmount] = useState('1000');
  const [note, setNote] = useState('本週餐費儲值');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0) {
      setError('請輸入大於 0 的整數金額');
      return;
    }
    if (selected.size === 0) {
      setError('請至少選擇一位員工');
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await bulkTopUp({ employeeIds: Array.from(selected), amount: n, note });
      if (!r.ok) {
        setError(r.error ?? '儲值失敗');
        return;
      }
      onClose();
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">每人儲值金額 <span className="text-red-500">*</span></label>
        <input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={pending}
          autoFocus
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition disabled:bg-zinc-50"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-zinc-700 mb-1">備註（選填）</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={pending}
          className="w-full px-3 py-2 rounded-lg border border-zinc-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition disabled:bg-zinc-50"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-sm font-medium text-zinc-700">對象（{selected.size} / {employees.length} 人）</label>
          <div className="flex gap-2 text-xs">
            <button type="button" onClick={() => setSelected(new Set(employees.map((e) => e.id)))} className="text-blue-600 hover:underline">全選</button>
            <button type="button" onClick={() => setSelected(new Set())} className="text-zinc-500 hover:underline">全不選</button>
          </div>
        </div>
        <div className="max-h-56 overflow-y-auto border border-zinc-200 rounded-lg divide-y divide-zinc-100">
          {employees.map((e) => (
            <label key={e.id} className="flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-zinc-50">
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={selected.has(e.id)} onChange={() => toggle(e.id)} disabled={pending} />
                {e.name}
              </span>
              <span className={e.balance < 0 ? 'text-red-600' : 'text-zinc-400'}>NT$ {e.balance}</span>
            </label>
          ))}
        </div>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      <div className="flex gap-2 justify-end pt-2">
        <button type="button" onClick={onClose} disabled={pending} className="px-4 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition disabled:opacity-50">
          取消
        </button>
        <button type="submit" disabled={pending} className="px-4 py-2 rounded-lg text-sm bg-zinc-900 hover:bg-zinc-800 text-white font-medium transition disabled:opacity-50">
          {pending ? '儲值中...' : `確認儲值（${selected.size} 人）`}
        </button>
      </div>
    </form>
  );
}

function HistoryView({ employeeId }: { employeeId: string }) {
  const [rows, setRows] = useState<BalanceTransactionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getBalanceHistory(employeeId)
      .then(setRows)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [employeeId]);

  if (error) return <div className="text-sm text-red-700">{error}</div>;
  if (!rows) return <div className="text-sm text-zinc-400">載入中…</div>;
  if (rows.length === 0) return <div className="text-sm text-zinc-400">還沒有任何紀錄</div>;

  return (
    <div className="max-h-96 overflow-y-auto divide-y divide-zinc-100">
      {rows.map((r) => (
        <div key={r.id} className="py-2.5 flex items-center justify-between text-sm">
          <div>
            <p className="text-zinc-900">
              {TYPE_LABEL[r.type] ?? r.type}
              {r.note && <span className="text-zinc-400 ml-2 text-xs">{r.note}</span>}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              {formatDateTime(r.created_at)}
              {r.created_by_name && `　操作人：${r.created_by_name}`}
            </p>
          </div>
          <span className={`font-semibold ${r.amount < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            {r.amount > 0 ? '+' : ''}{r.amount}
          </span>
        </div>
      ))}
    </div>
  );
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Taipei',
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-zinc-900 mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}
