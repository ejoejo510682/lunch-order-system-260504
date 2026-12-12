'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/getCurrentAdmin';
import { recordBalanceTransaction } from '@/lib/balance';

const PATH = '/admin/balances';

export interface BalanceActionResult {
  ok: boolean;
  error?: string;
}

// 幫單一員工儲值
export async function topUpBalance(input: {
  employeeId: string;
  amount: number;
  note?: string;
}): Promise<BalanceActionResult> {
  const admin = await requireRole(['admin', 'orderer']);
  const { employeeId, amount, note } = input;

  if (!employeeId) return { ok: false, error: '請選擇員工' };
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, error: '儲值金額必須是正整數' };

  const supabase = await createClient();
  const { data: employee } = await supabase
    .from('employees')
    .select('id, name')
    .eq('id', employeeId)
    .maybeSingle();
  if (!employee) return { ok: false, error: '員工不存在' };

  const { error } = await recordBalanceTransaction(supabase, {
    employeeId:   employee.id,
    employeeName: employee.name,
    type:         'topup',
    amount,
    createdBy:    admin.id,
    note:         note?.trim() || null,
  });

  if (error) return { ok: false, error: `儲值失敗：${error}` };

  revalidatePath(PATH);
  return { ok: true };
}

// 一次幫多位員工儲值同樣金額（例如每週固定幫全部人加 1000）
export async function bulkTopUp(input: {
  employeeIds: string[];
  amount: number;
  note?: string;
}): Promise<BalanceActionResult & { count?: number }> {
  const admin = await requireRole(['admin', 'orderer']);
  const { employeeIds, amount, note } = input;

  if (!employeeIds || employeeIds.length === 0) return { ok: false, error: '請至少選擇一位員工' };
  if (!Number.isInteger(amount) || amount <= 0) return { ok: false, error: '儲值金額必須是正整數' };

  const supabase = await createClient();
  const { data: employees, error: empErr } = await supabase
    .from('employees')
    .select('id, name')
    .in('id', employeeIds);
  if (empErr) return { ok: false, error: `查詢員工失敗：${empErr.message}` };
  if (!employees || employees.length === 0) return { ok: false, error: '找不到選擇的員工' };

  const { error } = await supabase.from('balance_transactions').insert(
    employees.map((e) => ({
      employee_id:   e.id,
      employee_name: e.name,
      type:          'topup',
      amount,
      created_by:    admin.id,
      note:          note?.trim() || null,
    })),
  );

  if (error) return { ok: false, error: `儲值失敗：${error.message}` };

  revalidatePath(PATH);
  return { ok: true, count: employees.length };
}

export interface BalanceTransactionRow {
  id: string;
  type: string;
  amount: number;
  note: string | null;
  created_at: string;
}

export async function getBalanceHistory(employeeId: string): Promise<BalanceTransactionRow[]> {
  await requireRole(['admin', 'orderer']);
  if (!employeeId) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from('balance_transactions')
    .select('id, type, amount, note, created_at')
    .eq('employee_id', employeeId)
    .order('created_at', { ascending: false })
    .limit(50);

  return data ?? [];
}
