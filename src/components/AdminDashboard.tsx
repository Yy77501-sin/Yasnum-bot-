import React, { useState } from 'react';
import { 
  ShieldCheck, Users, DollarSign, Smartphone, TrendingUp, 
  Send, Plus, Search, CheckCircle2, AlertCircle, Sparkles, Filter
} from 'lucide-react';
import { BotConfig } from '../types';

interface AdminDashboardProps {
  config: BotConfig;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ config }) => {
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastSent, setBroadcastSent] = useState(false);
  const [targetUserId, setTargetUserId] = useState('');
  const [amountToAdd, setAmountToAdd] = useState('');
  const [balanceAddedSuccess, setBalanceAddedSuccess] = useState<string | null>(null);

  const stats = [
    { title: 'إجمالي مستخدمي البوت', value: '1,420', change: '+18% هذا الأسبوع', icon: Users, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { title: 'الأرقام المفعلة بنجاح', value: '3,890', change: '+240 اليوم', icon: Smartphone, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { title: 'إجمالي إيرادات المبيعات', value: '$2,145.50', change: 'صافي الربح: $643.65', icon: DollarSign, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { title: 'رصيد حساب المزود (API)', value: '$48.20', change: 'يكفي لحوالي 150 رقم', icon: TrendingUp, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  ];

  const recentOrders = [
    { id: '#ORD-9821', phone: '+1 (415) 892-4912', country: '🇺🇸 الولايات المتحدة', service: 'WhatsApp', price: '$0.47', status: 'COMPLETED', time: 'منذ 3 دقائق' },
    { id: '#ORD-9820', phone: '+44 7911 123456', country: '🇬🇧 بريطانيا', service: 'Telegram', price: '$0.60', status: 'COMPLETED', time: 'منذ 12 دقيقة' },
    { id: '#ORD-9819', phone: '+20 102 345 6789', country: '🇪🇬 مصر', service: 'Google / Gmail', price: '$0.35', status: 'COMPLETED', time: 'منذ 25 دقيقة' },
    { id: '#ORD-9818', phone: '+7 900 123-45-67', country: '🇷🇺 روسيا', service: 'OpenAI ChatGPT', price: '$0.55', status: 'CANCELLED', time: 'منذ 40 دقيقة' },
    { id: '#ORD-9817', phone: '+966 50 123 4567', country: '🇸🇦 السعودية', service: 'WhatsApp', price: '$0.50', status: 'COMPLETED', time: 'منذ ساعة' },
  ];

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    setBroadcastSent(true);
    setTimeout(() => {
      setBroadcastSent(false);
      setBroadcastText('');
    }, 2500);
  };

  const handleAddBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId || !amountToAdd) return;
    setBalanceAddedSuccess(`تم شحن ${amountToAdd} ${config.currency} للمستخدم ID: ${targetUserId} بنجاح!`);
    setTimeout(() => {
      setBalanceAddedSuccess(null);
      setTargetUserId('');
      setAmountToAdd('');
    }, 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-bold text-white">لوحة تحكم وإحصائيات الأدمن</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            إدارة مستخدمي البوت، الإذاعة الجماعية، مراقبة المبيعات وتدفق أرباح الأرقام.
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">{item.title}</span>
                <div className={`p-2 rounded-xl ${item.bg}`}>
                  <Icon className={`w-4 h-4 ${item.color}`} />
                </div>
              </div>
              <div className="mt-3">
                <span className="text-xl font-bold text-white font-mono">{item.value}</span>
                <span className="text-[11px] text-slate-400 block mt-0.5">{item.change}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Admin Action Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Broadcast Sender */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
            <Send className="w-4 h-4 text-cyan-400" />
            <span>📢 إذاعة رسالة لجميع مستخدمي البوت (Broadcast)</span>
          </div>

          <form onSubmit={handleSendBroadcast} className="space-y-3">
            <p className="text-xs text-slate-400">
              أرسل إشعاراً أو عرضاً ترويجياً أو تنبيهاً لجميع أعضاء البوت (يدعم نصوص وتنسيقات HTML / Markdown):
            </p>
            <textarea
              rows={4}
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              placeholder="اكتب نص الإذاعة هنا... مثال: 🎉 تخفيض 30% على أرقام الواتساب وتيليجرام لفترة محدودة!"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500"
            />

            {broadcastSent && (
              <div className="p-3 bg-emerald-950/60 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>تم إرسال الإذاعة بنجاح إلى 1,420 مستخدم! 🚀</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!broadcastText.trim() || broadcastSent}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 disabled:opacity-40 transition active:scale-95 flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4 rotate-180" />
              <span>{broadcastSent ? 'تم الإرسال...' : 'إرسال الإذاعة لجميع الأعضاء'}</span>
            </button>
          </form>
        </div>

        {/* Balance Top-up for User */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-sm font-bold text-white">
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>➕ شحن رصيد يدوي لمستخدم (بالـ ID)</span>
          </div>

          <form onSubmit={handleAddBalance} className="space-y-3">
            <p className="text-xs text-slate-400">
              قم بإضافة رصيد فوري لأي مستخدم بعد استلام تحويل كرت شحن أو حوالة بنكية:
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                معرف المستخدم (Telegram User ID):
              </label>
              <input
                type="text"
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                placeholder="مثال: 987654321"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                المبلغ المراد إضافته ({config.currency}):
              </label>
              <input
                type="number"
                step="0.5"
                value={amountToAdd}
                onChange={(e) => setAmountToAdd(e.target.value)}
                placeholder="مثال: 10"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            {balanceAddedSuccess && (
              <div className="p-3 bg-emerald-950/60 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{balanceAddedSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!targetUserId || !amountToAdd}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-500/20 disabled:opacity-40 transition active:scale-95 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة الرصيد للمستخدم</span>
            </button>
          </form>
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-white text-sm">سجل آخر عمليات طلب الأرقام في البوت</h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">Real-time Stream</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800">
                <th className="py-2.5 px-3">رقم الطلب</th>
                <th className="py-2.5 px-3">الرقم المخصص</th>
                <th className="py-2.5 px-3">الدولة</th>
                <th className="py-2.5 px-3">الخدمة</th>
                <th className="py-2.5 px-3">السعر</th>
                <th className="py-2.5 px-3">الحالة</th>
                <th className="py-2.5 px-3">الوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
              {recentOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-950/40 transition">
                  <td className="py-3 px-3 text-cyan-400 font-semibold">{ord.id}</td>
                  <td className="py-3 px-3 text-white font-bold">{ord.phone}</td>
                  <td className="py-3 px-3 font-sans">{ord.country}</td>
                  <td className="py-3 px-3 font-sans">{ord.service}</td>
                  <td className="py-3 px-3 text-emerald-400 font-bold">{ord.price}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold ${
                      ord.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {ord.status === 'COMPLETED' ? 'مكتمل ✅' : 'ملغي ❌'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-400 font-sans">{ord.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
