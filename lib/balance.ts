import type { SupabaseClient } from '@supabase/supabase-js';

export type BalanceTransactionType = 'topup' | 'deduction' | 'refund' | 'adjustment';

// 記一筆儲值交易（加值/扣款/退款/調整），餘額靠加總這張表算出來，不另外存快照欄位
export async function recordBalanceTransaction(
  supabase: SupabaseClient,
  params: {
    employeeId: string | null;
    employeeName: string;
    type: BalanceTransactionType;
    amount: number;
    orderId?: string | null;
    note?: string | null;
    createdBy?: string | null;
  },
): Promise<{ error: string | null }> {
  if (params.amount === 0) return { error: null }; // 沒有金額變化就不用記

  const { error } = await supabase.from('balance_transactions').insert({
    employee_id:   params.employeeId,
    employee_name: params.employeeName,
    type:          params.type,
    amount:        params.amount,
    order_id:      params.orderId ?? null,
    note:          params.note ?? null,
    created_by:    params.createdBy ?? null,
  });

  return { error: error?.message ?? null };
}

// 查某個員工目前儲值金餘額（所有交易紀錄加總）
export async function getEmployeeBalance(
  supabase: SupabaseClient,
  employeeId: string,
): Promise<number> {
  const { data } = await supabase
    .from('balance_transactions')
    .select('amount')
    .eq('employee_id', employeeId);

  return (data ?? []).reduce((sum: number, t: { amount: number }) => sum + t.amount, 0);
}
