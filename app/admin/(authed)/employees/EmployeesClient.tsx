'use client';

import { useState, useTransition } from 'react';
import { EmployeeForm } from './EmployeeForm';
import { deleteEmployee, toggleEmployeeActive } from './actions';

interface Employee {
  id: string;
  name: string;
  line_user_id: string | null;
  is_active: boolean;
  created_at: string;
}

type ModalState =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; employee: Employee };

export function EmployeesClient({ employees }: { employees: Employee[] }) {
  const [modal, setModal] = useState<ModalState>({ mode: 'closed' });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<'active' | 'inactive'>('active');
  const [, startTransition] = useTransition();

  const closeModal = () => setModal({ mode: 'closed' });

  const activeEmployees = employees.filter((e) => e.is_active);
  const inactiveEmployees = employees.filter((e) => !e.is_active);
  const visibleEmployees = tab === 'active' ? activeEmployees : inactiveEmployees;

  const handleToggleActive = (employee: Employee) => {
    setBusyId(employee.id);
    startTransition(async () => {
      try {
        await toggleEmployeeActive(employee.id, !employee.is_active);
      } catch (e) {
        alert(e instanceof Error ? e.message : String(e));
      } finally {
        setBusyId(null);
      }
    });
  };

  const handleDelete = (employee: Employee) => {
    const ok = confirm(
      `確定要刪除「${employee.name}」嗎？\n\n` +
      `這位員工過去的訂單會保留，但姓名顯示會用快照（已記下的姓名）。\n` +
      `此動作無法還原。\n\n` +
      `如果只是離職、暫時不想在點餐名單出現，建議改用「停用」就好，不用刪除。`,
    );
    if (!ok) return;

    setBusyId(employee.id);
    startTransition(async () => {
      try {
        await deleteEmployee(employee.id);
      } catch (e) {
        alert(e instanceof Error ? e.message : String(e));
      } finally {
        setBusyId(null);
      }
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">員工管理</h1>
          <p className="text-sm text-zinc-500 mt-1">
            已停用的員工不會出現在點餐選單，但歷史訂單與儲值紀錄都會保留
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModal({ mode: 'create' })}
          className="self-start sm:self-auto px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-medium transition"
        >
          + 新增員工
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            tab === 'active' ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-300 text-zinc-700 hover:bg-zinc-50'
          }`}
        >
          在職中（{activeEmployees.length}）
        </button>
        <button
          type="button"
          onClick={() => setTab('inactive')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            tab === 'inactive' ? 'bg-zinc-900 text-white' : 'bg-white border border-zinc-300 text-zinc-700 hover:bg-zinc-50'
          }`}
        >
          已停用（{inactiveEmployees.length}）
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        {visibleEmployees.length === 0 ? (
          <div className="p-12 text-center text-zinc-500">
            <p className="text-sm">
              {tab === 'active' ? '還沒有在職員工，點右上「新增員工」開始' : '目前沒有已停用的員工'}
            </p>
          </div>
        ) : (
          <>
            <ul className="sm:hidden divide-y divide-zinc-100">
              {visibleEmployees.map((e) => (
                <li key={e.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-zinc-900 truncate">{e.name}</p>
                    <p className="text-xs mt-0.5">
                      {e.line_user_id ? (
                        <span className="text-green-700">✓ 已綁定 LINE</span>
                      ) : (
                        <span className="text-zinc-400">尚未綁定 LINE</span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setModal({ mode: 'edit', employee: e })}
                      disabled={busyId === e.id}
                      className="px-3 py-1.5 rounded-lg text-sm text-blue-600 hover:bg-blue-50 font-medium disabled:opacity-50"
                    >
                      編輯
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(e)}
                      disabled={busyId === e.id}
                      className="px-3 py-1.5 rounded-lg text-sm text-zinc-600 hover:bg-zinc-100 font-medium disabled:opacity-50"
                    >
                      {e.is_active ? '停用' : '啟用'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(e)}
                      disabled={busyId === e.id}
                      className="px-3 py-1.5 rounded-lg text-sm text-red-600 hover:bg-red-50 font-medium disabled:opacity-50"
                    >
                      {busyId === e.id ? '處理中…' : '刪除'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <table className="hidden sm:table w-full table-fixed">
              <colgroup>
                <col className="w-[35%]" />
                <col className="w-[40%]" />
                <col className="w-[25%]" />
              </colgroup>
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-6 py-3">姓名</th>
                  <th className="text-left text-xs font-semibold text-zinc-600 uppercase tracking-wider px-6 py-3">LINE 綁定</th>
                  <th className="text-right text-xs font-semibold text-zinc-600 uppercase tracking-wider px-6 py-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {visibleEmployees.map((e) => (
                  <tr key={e.id} className="hover:bg-zinc-50">
                    <td className="px-6 py-4 text-sm font-medium text-zinc-900 truncate">
                      {e.name}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {e.line_user_id ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
                          已綁定
                        </span>
                      ) : (
                        <span className="text-zinc-400">尚未綁定</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setModal({ mode: 'edit', employee: e })}
                        disabled={busyId === e.id}
                        className="text-sm text-blue-600 hover:text-blue-800 font-medium disabled:opacity-50"
                      >
                        編輯
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(e)}
                        disabled={busyId === e.id}
                        className="text-sm text-zinc-600 hover:text-zinc-900 font-medium disabled:opacity-50"
                      >
                        {e.is_active ? '停用' : '啟用'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(e)}
                        disabled={busyId === e.id}
                        className="text-sm text-red-600 hover:text-red-800 font-medium disabled:opacity-50"
                      >
                        {busyId === e.id ? '處理中...' : '刪除'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {modal.mode !== 'closed' && (
        <Modal title={modal.mode === 'create' ? '新增員工' : '編輯員工'} onClose={closeModal}>
          <EmployeeForm
            initialData={modal.mode === 'edit' ? modal.employee : undefined}
            onClose={closeModal}
          />
        </Modal>
      )}
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-zinc-900 mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}
