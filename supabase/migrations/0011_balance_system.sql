-- =====================================================
-- 訂餐系統 - 儲值金制度 (2026-12-07)
-- =====================================================
-- 取代原本「先點餐、每週結算」的流程，改成「先儲值、點餐自動扣款」。
-- 餘額不夠不攔單，只警告（欠費仍可點餐）。
-- 餘額 = 該員工所有交易紀錄 amount 加總（不另外存快照欄位，避免兩邊對不起來）。
-- =====================================================

CREATE TABLE balance_transactions (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id   uuid        REFERENCES employees(id) ON DELETE SET NULL,
  employee_name text        NOT NULL,
  type          text        NOT NULL CHECK (type IN ('topup', 'deduction', 'refund', 'adjustment')),
  amount        integer     NOT NULL, -- 正數：儲值/退款；負數：點餐扣款
  order_id      uuid        REFERENCES orders(id) ON DELETE SET NULL,
  note          text,
  created_by    uuid        REFERENCES admin_users(id) ON DELETE SET NULL, -- 員工自己點餐扣款時為 NULL
  created_at    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN balance_transactions.type IS 'topup=訂餐員手動儲值／deduction=點餐自動扣款／refund=取消訂單退款／adjustment=修改訂單金額差額調整';

CREATE INDEX idx_balance_transactions_employee ON balance_transactions(employee_id);
CREATE INDEX idx_balance_transactions_order    ON balance_transactions(order_id);

ALTER TABLE balance_transactions ENABLE ROW LEVEL SECURITY;

-- admin/orderer/accountant 皆可讀（跟 weekly_payments 權限一致）
CREATE POLICY "admin_orderer_accountant_read_balance" ON balance_transactions
  FOR SELECT TO authenticated
  USING (is_any_admin_user());

-- 寫入（儲值/調整）只給 admin + orderer；員工端扣款/退款一律走 service_role 繞過 RLS
CREATE POLICY "admin_orderer_write_balance" ON balance_transactions
  FOR INSERT TO authenticated
  WITH CHECK (is_orderer_or_admin());
