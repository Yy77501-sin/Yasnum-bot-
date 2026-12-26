import React, { useState, useMemo } from 'react';
import {
  Send,
  Plus,
  CheckCircle2,
  Power,
  Smartphone,
} from 'lucide-react';
import { BotConfig, OrderRecord } from '../types';

interface AdminDashboardProps {
  config: BotConfig;
  isBotRunning: boolean;
  onToggleBot: (running: boolean) => void;
  userBalance: number;
  orders: OrderRecord[];
  onAdjustBalance: (delta: number) => void;
  onBroadcast: (message: string) => void;
  onGoToSimulator: () => void;
}

type StatusFilter = 'all' | 'completed' | 'waiting' | 'cancelled';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  config,
  isBotRunning,
  onToggleBot,
  userBalance,
  orders,
  onAdjustBalance,
  onBroadcast,
  onGoToSimulator,
}) => {
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastNotice, setBroadcastNotice] = useState<string | null>(null);
  const [targetUserId, setTargetUserId] = useState(config.adminId || '987654321');
  const [amountToAdd, setAmountToAdd] = useState('5');
  const [balanceNotice, setBalanceNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'SMS_RECEIVED' || o.status === 'COMPLETED'),
    [orders]
  );

  const totalRevenue = useMemo(
    () => completedOrders.reduce((sum, o) => sum + o.cost, 0),
    [completedOrders]
  );

  const waitingCount = useMemo(
    () => orders.filter((o) => o.status === 'WAITING_SMS').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'completed') {
      return orders.filter((o) => o.status === 'SMS_RECEIVED' || o.status === 'COMPLETED');
    }
    if (statusFilter === 'waiting') {
      return orders.filter((o) => o.status === 'WAITING_SMS');
    }
    if (statusFilter === 'cancelled') {
      return orders.filter((o) => o.status === 'CANCELLED' || o.status === 'EXPIRED');
    }
    return orders;
  }, [orders, statusFilter]);

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    const text = broadcastText.trim();
    if (!text) return;
    onBroadcast(text);
    setBroadcastNotice('تم إرسال الرسالة الإذاعية إلى واجهة البوت.');
    setBroadcastText('');
    window.setTimeout(() => setBroadcastNotice(null), 3000);
  };

  const handleAddBalance = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amountToAdd);
    if (!targetUserId.trim() || Number.isNaN(amt) || amt === 0) return;
    onAdjustBalance(amt);
    setBalanceNotice(
      `تمت إضافة ${amt.toFixed(2)} ${config.currency} للمعرف ${targetUserId.trim()}.`
    );
    window.setTimeout(() => setBalanceNotice(null), 3000);
  };

  const statusLabel = (status: OrderRecord['status']) => {
    if (status === 'SMS_RECEIVED' || status === 'COMPLETED') {
      return <span className="text-emerald-400 font-semibold">مكتمل</span>;
    }
    if (status === 'WAITING_SMS') {
      return <span className="text-amber-400 font-semibold">بانتظار الكود</span>;
    }
    if (status === 'EXPIRED') {
      return <span className="text-slate-400">منتهي</span>;
    }
    return <span className="text-rose-400">ملغي</span>;
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#111827] border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">لوحة إدارة البوت</h2>
          <p className="text-xs text-slate-400 mt-1">
            متصلة مباشرة بواجهة البوت: أي شحن رصيد أو إذاعة أو طلب رقم ينعكس فوراً.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleBot(!isBotRunning)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isBotRunning
              ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 hover:bg-rose-600/30'
              : 'bg-emerald-600 text-white hover:bg-emerald-500'
          }`}
        >
          <Power className="w-4 h-4" />
          <span>{isBotRunning ? 'إيقاف البوت' : 'تشغيل البوت'}</span>
        </button>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 block">حالة البوت</span>
          <span
            className={`text-xl font-bold mt-2 block ${
              isBotRunning ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {isBotRunning ? 'يعمل الآن' : 'متوقف'}
          </span>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 block">رصيد الحساب النشط</span>
          <span className="text-xl font-bold text-white font-mono tabular-nums mt-2 block">
            {userBalance.toFixed(2)} {config.currency}
          </span>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 block">الطلبات المكتملة / الكل</span>
          <span className="text-xl font-bold text-white font-mono tabular-nums mt-2 block">
            {completedOrders.length} / {orders.length}
          </span>
          {waitingCount > 0 && (
            <span className="text-[11px] text-amber-400 block mt-1">
              {waitingCount} بانتظار الكود
            </span>
          )}
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-400 block">إجمالي المبيعات</span>
          <span className="text-xl font-bold text-emerald-400 font-mono tabular-nums mt-2 block">
            {totalRevenue.toFixed(2)} {config.currency}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleSendBroadcast}
          className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-white">إذاعة رسالة إلى المحادثة</h3>
          <textarea
            rows={4}
            value={broadcastText}
            onChange={(e) => setBroadcastText(e.target.value)}
            placeholder="اكتب الرسالة التي تريد إرسالها للمستخدمين..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
          {broadcastNotice && (
            <div className="text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{broadcastNotice}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={!broadcastText.trim()}
            className="w-full py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors disabled:opacity-40 inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4 rotate-180" />
            <span>إرسال الإذاعة</span>
          </button>
        </form>

        <form
          onSubmit={handleAddBalance}
          className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-white">شحن رصيد يدوي</h3>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              معرف المستخدم (User ID)
            </label>
            <input
              type="text"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1.5">
              المبلغ ({config.currency})
            </label>
            <input
              type="number"
              step="0.5"
              value={amountToAdd}
              onChange={(e) => setAmountToAdd(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2 text-sm text-white font-mono focus:outline-none focus:border-cyan-500"
            />
          </div>
          {balanceNotice && (
            <div className="text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{balanceNotice}</span>
            </div>
          )}
          <button
            type="submit"
            disabled={!targetUserId.trim() || !amountToAdd}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-40 inline-flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة الرصيد</span>
          </button>
        </form>
      </div>

      {/* Orders Table */}
      <section className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-white">سجل الطلبات</h3>
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'completed', label: 'مكتمل' },
                { id: 'waiting', label: 'بانتظار الكود' },
                { id: 'cancelled', label: 'ملغي' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="py-10 text-center space-y-3 border-t border-slate-800">
            <Smartphone className="w-7 h-7 text-slate-600 mx-auto" />
            <p className="text-sm text-slate-300 font-medium">لا توجد طلبات مسجلة بعد</p>
            <p className="text-xs text-slate-500">
              انتقل إلى واجهة البوت واطلب أول رقم لتظهر العملية هنا مباشرة.
            </p>
            <button
              type="button"
              onClick={onGoToSimulator}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors"
            >
              فتح واجهة البوت
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-2.5 px-3 font-semibold">رقم الطلب</th>
                  <th className="py-2.5 px-3 font-semibold">الرقم</th>
                  <th className="py-2.5 px-3 font-semibold">الدولة</th>
                  <th className="py-2.5 px-3 font-semibold">الخدمة</th>
                  <th className="py-2.5 px-3 font-semibold">الكود</th>
                  <th className="py-2.5 px-3 font-semibold">السعر</th>
                  <th className="py-2.5 px-3 font-semibold">الحالة</th>
                  <th className="py-2.5 px-3 font-semibold">الوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-900/50 transition-colors">
                    <td className="py-3 px-3 font-mono tabular-nums text-cyan-400">
                      #{ord.id}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-white" dir="ltr">
                      {ord.phoneNumber}
                    </td>
                    <td className="py-3 px-3 text-slate-200 whitespace-nowrap">
                      {ord.countryFlag} {ord.countryName}
                    </td>
                    <td className="py-3 px-3 text-slate-200 whitespace-nowrap">
                      {ord.serviceName}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-emerald-400">
                      {ord.smsCode || '—'}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {ord.cost.toFixed(2)} {config.currency}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{statusLabel(ord.status)}</td>
                    <td className="py-3 px-3 text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(ord.createdAt).toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
