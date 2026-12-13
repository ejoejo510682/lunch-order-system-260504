import { requireRole } from '@/lib/auth/getCurrentAdmin';
import { createClient } from '@/lib/supabase/server';
import { BalancesClient, type EmployeeBalance } from './BalancesClient';
import { getTopUpRecords } from './actions';

export default async function BalancesPage() {
  await requireRole(['admin', 'orderer']);

  const supabase = await createClient();

  const [{ data: employees, error: empErr }, { data: transactions, error: txErr }, topUpRecords] = await Promise.all([
    supabase.from('employees').select('id, name').eq('is_active', true).order('name'),
    supabase.from('balance_transactions').select('employee_id, amount'),
    getTopUpRecords(),
  ]);

  if (empErr) {
    return <ErrorBox message={`載入員工列表失敗：${empErr.message}`} />;
  }
  if (txErr) {
    return <ErrorBox message={`載入儲值紀錄失敗：${txErr.message}`} />;
  }

  // 依員工加總所有交易金額算出目前餘額
  const balanceMap = new Map<string, number>();
  for (const t of transactions ?? []) {
    if (!t.employee_id) continue;
    balanceMap.set(t.employee_id, (balanceMap.get(t.employee_id) ?? 0) + t.amount);
  }

  const items: EmployeeBalance[] = (employees ?? []).map((e) => ({
    id:      e.id,
    name:    e.name,
    balance: balanceMap.get(e.id) ?? 0,
  }));

  // 餘額低到高排序，欠費/快用完的排前面，方便訂餐員提醒
  items.sort((a, b) => a.balance - b.balance);

  return <BalancesClient employees={items} topUpRecords={topUpRecords} />;
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700">
      {message}
    </div>
  );
}
