import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Send,
  RefreshCw,
  Copy,
  Check,
  Clock,
  RotateCcw,
  PlusCircle,
  Power,
  Search,
  Settings,
  XCircle,
  MessageSquare,
} from 'lucide-react';
import {
  BotConfig,
  TelegramMessage,
  ActiveVirtualNumber,
  CountryItem,
  OrderRecord,
} from '../types';
import { COUNTRIES, SERVICES, PAYMENT_METHODS } from '../data/countriesAndServices';

interface BotSimulatorProps {
  config: BotConfig;
  isBotRunning: boolean;
  onToggleBot: (running: boolean) => void;
  userBalance: number;
  onAdjustBalance: (delta: number) => void;
  activeNumber: ActiveVirtualNumber | null;
  orders: OrderRecord[];
  onCreateOrder: (order: ActiveVirtualNumber) => void;
  onUpdateActiveOrder: (
    updater: (prev: ActiveVirtualNumber | null) => ActiveVirtualNumber | null,
    orderStatus?: OrderRecord['status'],
    smsCode?: string | null
  ) => void;
  onOpenConfig: () => void;
  lastBroadcast: { id: number; text: string } | null;
}

type FormattedPart = {
  type: 'text' | 'bold' | 'italic' | 'code';
  content: string;
};

function parseTelegramText(input: string): FormattedPart[] {
  const parts: FormattedPart[] = [];
  const regex = /<(b|i|code)>([\s\S]*?)<\/\1>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: input.slice(lastIndex, match.index) });
    }
    const tag = match[1];
    if (tag === 'b') parts.push({ type: 'bold', content: match[2] });
    else if (tag === 'i') parts.push({ type: 'italic', content: match[2] });
    else if (tag === 'code') parts.push({ type: 'code', content: match[2] });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    parts.push({ type: 'text', content: input.slice(lastIndex) });
  }
  return parts;
}

function getArabicTime(): string {
  return new Date().toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTimer(secs: number): string {
  const mins = Math.floor(secs / 60);
  const s = secs % 60;
  return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const BotSimulator: React.FC<BotSimulatorProps> = ({
  config,
  isBotRunning,
  onToggleBot,
  userBalance,
  onAdjustBalance,
  activeNumber,
  orders,
  onCreateOrder,
  onUpdateActiveOrder,
  onOpenConfig,
  lastBroadcast,
}) => {
  const [messages, setMessages] = useState<TelegramMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(900);
  const [isTyping, setIsTyping] = useState(false);
  const [countryFilter, setCountryFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<CountryItem>(
    () => COUNTRIES.find((c) => c.id === config.defaultCountry) || COUNTRIES[0]
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const didInitRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const lastBroadcastIdRef = useRef<number | null>(null);
  const balanceRef = useRef(userBalance);
  const activeNumberRef = useRef(activeNumber);

  useEffect(() => {
    balanceRef.current = userBalance;
  }, [userBalance]);

  useEffect(() => {
    activeNumberRef.current = activeNumber;
  }, [activeNumber]);

  const clearPendingTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsTyping(false);
  };

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, []);

  const showNotice = (msg: string) => {
    setNotice(msg);
    const id = window.setTimeout(() => setNotice(null), 2800);
    timersRef.current.push(id);
  };

  const calculatePrice = (basePrice: number) => {
    const margin = config.profitMarginPercent / 100;
    const finalPrice = basePrice * (1 + margin) + (config.fixedMarginUsd || 0);
    return Math.round(finalPrice * 100) / 100;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const copyToClipboard = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedText(text);
    showNotice(`تم نسخ: ${text}`);
    const id = window.setTimeout(() => setCopiedText(null), 1800);
    timersRef.current.push(id);
  };

  const addBotMessage = (
    text: string,
    replyMarkup?: TelegramMessage['replyMarkup'],
    delayMs = 260
  ) => {
    setIsTyping(true);
    const id = window.setTimeout(() => {
      setIsTyping(false);
      const newMsg: TelegramMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender: 'bot',
        text,
        timestamp: getArabicTime(),
        replyMarkup,
      };
      setMessages((prev) => [...prev, newMsg]);
    }, delayMs);
    timersRef.current.push(id);
  };

  const addUserMessage = (text: string) => {
    const newMsg: TelegramMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: 'user',
      text,
      timestamp: getArabicTime(),
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  const buildMainMenuMarkup = (): TelegramMessage['replyMarkup'] => ({
    inlineKeyboard: [
      [
        { text: '🛒 شراء رقم جديد', callbackData: 'cmd_buy' },
        { text: '📱 أرقامي النشطة', callbackData: 'cmd_my_numbers' },
      ],
      [
        { text: '💳 شحن الرصيد', callbackData: 'cmd_deposit' },
        { text: '👤 حسابي', callbackData: 'cmd_profile' },
      ],
      [
        { text: '📢 قناة البوت', callbackData: 'channel_info' },
        { text: '👨‍💻 الدعم الفني', callbackData: 'support_info' },
      ],
      [
        { text: '🎁 نظام الإحالة', callbackData: 'cmd_referral' },
        { text: '⚙️ لوحة الأدمن', callbackData: 'cmd_admin' },
      ],
    ],
  });

  const handleStartCommand = (balanceOverride?: number, immediate = false) => {
    if (!isBotRunning && !immediate) {
      showNotice('البوت متوقف حالياً. اضغط تشغيل البوت أولاً.');
      return;
    }
    const bal = balanceOverride ?? balanceRef.current;
    const welcome =
      `أهلاً بك في <b>بوت الأرقام الوهمية للتيليجرام</b>.\n\n` +
      `يمكنك شراء أرقام مؤقتة وتفعيل التطبيقات لأكثر من ${COUNTRIES.length} دولة مع استقبال فوري لرسائل التحقق.\n\n` +
      `الرصيد الحالي: <code>${bal.toFixed(2)} ${config.currency}</code>\n` +
      `معرف الحساب: <code>${config.adminId || '987654321'}</code>\n\n` +
      `اختر من القائمة أدناه:`;

    addBotMessage(welcome, buildMainMenuMarkup(), immediate ? 0 : 220);
  };

  // Initialize chat once (guards React StrictMode double-invoke)
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    handleStartCommand(userBalance, true);
  }, []);

  // Deliver broadcasts coming from AdminDashboard
  useEffect(() => {
    if (!lastBroadcast || lastBroadcast.id === lastBroadcastIdRef.current) return;
    lastBroadcastIdRef.current = lastBroadcast.id;
    if (!isBotRunning) return;
    addBotMessage(
      `📢 <b>رسالة إذاعية من الإدارة:</b>\n\n${lastBroadcast.text}`,
      { inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]] },
      120
    );
  }, [lastBroadcast, isBotRunning]);

  // Countdown timer for active number
  useEffect(() => {
    if (!activeNumber || activeNumber.status !== 'WAITING_SMS') return;
    const secsLeft = Math.max(0, Math.floor((activeNumber.expiresAt - Date.now()) / 1000));
    setTimeRemaining(secsLeft);

    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.floor((activeNumber.expiresAt - Date.now()) / 1000));
      setTimeRemaining(remaining);
      if (remaining <= 0) {
        window.clearInterval(interval);
        handleExpireNumber();
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeNumber?.orderId, activeNumber?.status]);

  const handleExpireNumber = () => {
    const current = activeNumberRef.current;
    if (!current || current.status !== 'WAITING_SMS') return;
    const refund = current.cost;
    onAdjustBalance(refund);
    onUpdateActiveOrder(
      (prev) => (prev ? { ...prev, status: 'EXPIRED' } : null),
      'EXPIRED'
    );
    addBotMessage(
      `انتهت صلاحية حجز الرقم <code>${current.phoneNumber}</code> ولم يصل الكود.\n\n` +
        `تم استرجاع مبلغ <code>${refund.toFixed(2)} ${config.currency}</code> تلقائياً إلى رصيدك.`,
      { inlineKeyboard: [[{ text: 'طلب رقم جديد', callbackData: 'cmd_buy' }]] }
    );
  };

  const renderCountriesKeyboard = (list: CountryItem[], showAllBtn: boolean) => {
    const rows: Array<Array<{ text: string; callbackData: string }>> = [];
    for (let i = 0; i < list.length; i += 2) {
      const row = [
        {
          text: `${list[i].flag} ${list[i].nameAr}`,
          callbackData: `country_${list[i].id}`,
        },
      ];
      if (list[i + 1]) {
        row.push({
          text: `${list[i + 1].flag} ${list[i + 1].nameAr}`,
          callbackData: `country_${list[i + 1].id}`,
        });
      }
      rows.push(row);
    }
    if (showAllBtn) {
      rows.push([
        {
          text: `عرض جميع الدول (${COUNTRIES.length} دولة)`,
          callbackData: 'all_countries',
        },
      ]);
    }
    rows.push([{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]);
    return { inlineKeyboard: rows };
  };

  const handleBuyOrder = (country: CountryItem, serviceId: string) => {
    const service = SERVICES.find((s) => s.id === serviceId) || SERVICES[0];
    const price = calculatePrice(service.basePrice);
    const currentBal = balanceRef.current;

    if (currentBal < price) {
      addBotMessage(
        `<b>عذراً، رصيدك غير كافي.</b>\n\n` +
          `تكلفة الرقم: <code>${price.toFixed(2)} ${config.currency}</code>\n` +
          `رصيدك الحالي: <code>${currentBal.toFixed(2)} ${config.currency}</code>\n\n` +
          `يرجى شحن الرصيد للمتابعة.`,
        {
          inlineKeyboard: [
            [{ text: 'شحن الرصيد الآن', callbackData: 'cmd_deposit' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        }
      );
      return;
    }

    const randomSuffix = Math.floor(10000000 + Math.random() * 90000000);
    const phoneNum = `${country.dialCode}${randomSuffix}`;
    const orderId = Math.floor(100000000 + Math.random() * 900000000).toString();

    const newOrder: ActiveVirtualNumber = {
      orderId,
      phoneNumber: phoneNum,
      country,
      service,
      cost: price,
      status: 'WAITING_SMS',
      smsCode: null,
      fullMessage: null,
      createdAt: Date.now(),
      expiresAt: Date.now() + 15 * 60 * 1000,
    };

    onAdjustBalance(-price);
    onCreateOrder(newOrder);
    setTimeRemaining(900);

    addBotMessage(
      `<b>تم استخراج الرقم بنجاح!</b>\n\n` +
        `الرقم: <code>${phoneNum}</code> (اضغط على الرقم للنسخ)\n` +
        `الدولة: ${country.flag} ${country.nameAr}\n` +
        `الخدمة: ${service.nameAr}\n` +
        `السعر: <code>${price.toFixed(2)} ${config.currency}</code>\n` +
        `رقم الطلب: <code>#${orderId}</code>\n` +
        `الصلاحية: 15 دقيقة\n\n` +
        `<i>أدخل الرقم في التطبيق ثم اضغط زر "إرسال كود SMS" من لوحة التحكم لتجربة الاستقبال.</i>`,
      {
        inlineKeyboard: [
          [{ text: 'فحص وصول الكود', callbackData: `check_${orderId}` }],
          [{ text: 'إلغاء الرقم واسترجاع الرصيد', callbackData: `cancel_${orderId}` }],
          [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
        ],
      }
    );
  };

  const handleCallback = (data: string) => {
    if (!isBotRunning) {
      showNotice('البوت متوقف حالياً. اضغط تشغيل البوت أولاً.');
      return;
    }

    if (data === 'cmd_main') {
      handleStartCommand();
    } else if (data === 'cmd_buy') {
      const popular = COUNTRIES.filter((c) => c.popular).slice(0, 10);
      addBotMessage(
        '<b>الخطوة 1/2 — اختر الدولة المطلوبة:</b>\n\nاختر من الدول الأكثر طلباً أو اعرض القائمة الكاملة.',
        renderCountriesKeyboard(popular, true)
      );
    } else if (data === 'all_countries') {
      addBotMessage(
        `<b>جميع الدول المتاحة (${COUNTRIES.length} دولة):</b>\n\nاضغط على الدولة لعرض الخدمات والأسعار.`,
        renderCountriesKeyboard(COUNTRIES, false)
      );
    } else if (data.startsWith('country_')) {
      const countryId = data.replace('country_', '');
      const country = COUNTRIES.find((c) => c.id === countryId) || COUNTRIES[0];
      setSelectedCountry(country);

      const buttons = SERVICES.map((srv) => {
        const price = calculatePrice(srv.basePrice);
        return [
          {
            text: `${srv.nameAr} — ${price.toFixed(2)} ${config.currency}`,
            callbackData: `buy_${country.id}_${srv.id}`,
          },
        ];
      });
      buttons.push([{ text: 'اختيار دولة أخرى', callbackData: 'cmd_buy' }]);

      addBotMessage(
        `الدولة المختارة: <b>${country.flag} ${country.nameAr} (${country.dialCode})</b>\n\n` +
          `<b>الخطوة 2/2 — اختر التطبيق أو الخدمة:</b>`,
        { inlineKeyboard: buttons }
      );
    } else if (data.startsWith('buy_')) {
      const [, countryId, serviceId] = data.split('_');
      const country = COUNTRIES.find((c) => c.id === countryId) || COUNTRIES[0];
      handleBuyOrder(country, serviceId);
    } else if (data.startsWith('check_')) {
      const current = activeNumberRef.current;
      if (current && current.status === 'SMS_RECEIVED' && current.smsCode) {
        addBotMessage(
          `تم استلام الكود بنجاح:\n\nرمز التفعيل: <code>${current.smsCode}</code>`,
          { inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]] }
        );
      } else if (current && current.status === 'WAITING_SMS') {
        addBotMessage(
          'في انتظار وصول رسالة التحقق... استخدم زر "إرسال كود SMS" من لوحة التحكم لمحاكاة وصول الكود فوراً.',
          {
            inlineKeyboard: [
              [{ text: 'فحص مجدداً', callbackData: data }],
              [{ text: 'إلغاء واسترجاع الرصيد', callbackData: `cancel_${current.orderId}` }],
            ],
          }
        );
      } else {
        addBotMessage('لا يوجد رقم نشط حالياً قيد الانتظار.', {
          inlineKeyboard: [
            [{ text: 'شراء رقم جديد', callbackData: 'cmd_buy' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        });
      }
    } else if (data.startsWith('cancel_')) {
      const current = activeNumberRef.current;
      if (!current || current.status !== 'WAITING_SMS') {
        addBotMessage('لا يمكن الإلغاء: لا يوجد رقم نشط بانتظار الكود.', {
          inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]],
        });
        return;
      }

      const refund = current.cost;
      onAdjustBalance(refund);
      onUpdateActiveOrder(
        (prev) => (prev ? { ...prev, status: 'CANCELLED' } : null),
        'CANCELLED'
      );

      addBotMessage(
        `<b>تم إلغاء الرقم واسترجاع الرصيد.</b>\n\n` +
          `المبلغ المسترجع: <code>+${refund.toFixed(2)} ${config.currency}</code>\n` +
          `رصيدك الجديد: <code>${(balanceRef.current + refund).toFixed(2)} ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: 'طلب رقم جديد', callbackData: 'cmd_buy' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        }
      );
    } else if (data === 'cmd_deposit') {
      const methods = PAYMENT_METHODS.map((pm) => [
        { text: pm.name, callbackData: `pay_${pm.id}` },
      ]);
      methods.push([{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]);

      addBotMessage(
        `<b>طرق شحن الرصيد المتاحة:</b>\n\n` +
          `الحد الأدنى للشحن: <code>${config.minimumDeposit} ${config.currency}</code>\n\n` +
          `اختر وسيلة الدفع:`,
        { inlineKeyboard: methods }
      );
    } else if (data.startsWith('pay_')) {
      const methodId = data.replace('pay_', '');
      const method = PAYMENT_METHODS.find((m) => m.id === methodId) || PAYMENT_METHODS[0];
      addBotMessage(
        `<b>${method.name}</b>\n\n` +
          `${method.info}\n` +
          `الحد الأدنى: <code>${method.min.toFixed(2)} ${config.currency}</code>\n` +
          `العنوان التجريبي: <code>TYbF84k2L9xDemoWalletAddress77</code>\n\n` +
          `اضغط الزر أدناه لإضافة رصيد تجريبي فوري داخل الواجهة:`,
        {
          inlineKeyboard: [
            [{ text: `شحن +5.00 ${config.currency} فوراً`, callbackData: 'simulate_deposit_5' }],
            [{ text: 'رجوع لطرق الدفع', callbackData: 'cmd_deposit' }],
          ],
        }
      );
    } else if (data === 'simulate_deposit_5') {
      onAdjustBalance(5);
      addBotMessage(
        `<b>تم شحن الرصيد بنجاح.</b>\n\n` +
          `المبلغ المضاف: <code>+5.00 ${config.currency}</code>\n` +
          `الرصيد الإجمالي: <code>${(balanceRef.current + 5).toFixed(2)} ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: 'شراء رقم الآن', callbackData: 'cmd_buy' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        }
      );
    } else if (data === 'cmd_profile') {
      const totalSpent = orders
        .filter((o) => o.status === 'SMS_RECEIVED' || o.status === 'COMPLETED')
        .reduce((acc, o) => acc + o.cost, 0);
      addBotMessage(
        `<b>معلومات حسابك:</b>\n\n` +
          `معرف المستخدم: <code>${config.adminId || '987654321'}</code>\n` +
          `الرصيد المتاح: <code>${balanceRef.current.toFixed(2)} ${config.currency}</code>\n` +
          `إجمالي الطلبات: <code>${orders.length}</code>\n` +
          `إجمالي المصروفات: <code>${totalSpent.toFixed(2)} ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: 'شحن رصيد', callbackData: 'cmd_deposit' }],
            [{ text: 'نظام الإحالة', callbackData: 'cmd_referral' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        }
      );
    } else if (data === 'cmd_my_numbers') {
      const current = activeNumberRef.current;
      if (current && (current.status === 'WAITING_SMS' || current.status === 'SMS_RECEIVED')) {
        const statusText =
          current.status === 'SMS_RECEIVED'
            ? `تم استلام الكود: <code>${current.smsCode}</code>`
            : `في انتظار كود التفعيل (${formatTimer(timeRemaining)})`;
        addBotMessage(
          `<b>الرقم النشط حالياً:</b>\n\n` +
            `الرقم: <code>${current.phoneNumber}</code>\n` +
            `الدولة: ${current.country.flag} ${current.country.nameAr}\n` +
            `الخدمة: ${current.service.nameAr}\n` +
            `الحالة: ${statusText}`,
          {
            inlineKeyboard:
              current.status === 'WAITING_SMS'
                ? [
                    [{ text: 'فحص وصول الكود', callbackData: `check_${current.orderId}` }],
                    [{ text: 'إلغاء واسترجاع المبلغ', callbackData: `cancel_${current.orderId}` }],
                    [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
                  ]
                : [
                    [{ text: 'شراء رقم آخر', callbackData: 'cmd_buy' }],
                    [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
                  ],
          }
        );
      } else {
        addBotMessage('ليس لديك أرقام نشطة حالياً.', {
          inlineKeyboard: [
            [{ text: 'طلب رقم جديد', callbackData: 'cmd_buy' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        });
      }
    } else if (data === 'cmd_referral') {
      addBotMessage(
        `<b>نظام الإحالة والربح:</b>\n\n` +
          `تحصل على <b>${config.referralBonus}%</b> من كل عملية شحن عبر رابطك:\n` +
          `<code>https://t.me/YourVirtualNumBot?start=${config.adminId || '987654321'}</code>`,
        {
          inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]],
        }
      );
    } else if (data === 'cmd_admin') {
      const completed = orders.filter(
        (o) => o.status === 'SMS_RECEIVED' || o.status === 'COMPLETED'
      );
      const revenue = completed.reduce((sum, o) => sum + o.cost, 0);
      addBotMessage(
        `<b>لوحة تحكم الأدمن (ملخص مباشر):</b>\n\n` +
          `حالة البوت: <b>${isBotRunning ? 'يعمل' : 'متوقف'}</b>\n` +
          `إجمالي الطلبات: <code>${orders.length}</code>\n` +
          `الطلبات المكتملة: <code>${completed.length}</code>\n` +
          `إجمالي الإيرادات: <code>${revenue.toFixed(2)} ${config.currency}</code>\n` +
          `رصيد الحساب الحالي: <code>${balanceRef.current.toFixed(2)} ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: 'إرسال إذاعة تجريبية', callbackData: 'admin_broadcast_sim' }],
            [{ text: `إضافة +10.00 ${config.currency} للحساب`, callbackData: 'admin_add_bal_sim' }],
            [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
          ],
        }
      );
    } else if (data === 'admin_broadcast_sim') {
      addBotMessage(
        'تم تنفيذ الإذاعة التجريبية وإرسال التنبيه داخل المحادثة بنجاح.',
        { inlineKeyboard: [[{ text: 'لوحة الأدمن', callbackData: 'cmd_admin' }]] }
      );
    } else if (data === 'admin_add_bal_sim') {
      onAdjustBalance(10);
      addBotMessage(
        `تمت إضافة <code>+10.00 ${config.currency}</code> إلى رصيد الحساب بنجاح.\n` +
          `الرصيد الجديد: <code>${(balanceRef.current + 10).toFixed(2)} ${config.currency}</code>`,
        { inlineKeyboard: [[{ text: 'لوحة الأدمن', callbackData: 'cmd_admin' }]] }
      );
    } else if (data === 'channel_info') {
      addBotMessage(
        `قناة البوت الرسمية للتحديثات والعروض:\n<code>${config.channelUsername || '@YourChannel'}</code>`,
        { inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]] }
      );
    } else if (data === 'support_info') {
      addBotMessage(
        `حساب الدعم الفني والمساعدة:\n<code>${config.supportUsername || '@YourSupport'}</code>`,
        { inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]] }
      );
    }
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const txt = inputText.trim();
    if (!txt) return;

    addUserMessage(txt);
    setInputText('');

    if (!isBotRunning) {
      showNotice('البوت متوقف حالياً. اضغط "تشغيل البوت" للاستجابة للأوامر.');
      return;
    }

    const lower = txt.toLowerCase();
    if (lower === '/start' || lower === 'start' || txt.includes('البداية')) {
      handleStartCommand();
    } else if (lower === '/admin' || txt.includes('أدمن') || txt.includes('ادمن')) {
      handleCallback('cmd_admin');
    } else if (lower === '/balance' || lower === '/profile' || txt.includes('رصيد') || txt.includes('حسابي')) {
      handleCallback('cmd_profile');
    } else if (lower === '/buy' || txt.includes('شراء') || txt.includes('رقم')) {
      handleCallback('cmd_buy');
    } else if (lower === '/numbers' || txt.includes('أرقامي')) {
      handleCallback('cmd_my_numbers');
    } else if (lower === '/deposit' || txt.includes('شحن')) {
      handleCallback('cmd_deposit');
    } else {
      addBotMessage('أمر غير معروف. استخدم القائمة الرئيسية أو اكتب /start.', {
        inlineKeyboard: [[{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }]],
      });
    }
  };

  const handleSimulateArrivalOtp = () => {
    const current = activeNumberRef.current;
    if (!isBotRunning) {
      showNotice('شغّل البوت أولاً لاستقبال كود التفعيل.');
      return;
    }
    if (!current || current.status !== 'WAITING_SMS') {
      showNotice('اطلب رقماً أولاً من زر "شراء رقم جديد".');
      return;
    }

    const randomOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const fullMsg = `Your ${current.service.name} verification code is: ${randomOtp}`;

    onUpdateActiveOrder(
      (prev) =>
        prev
          ? {
              ...prev,
              status: 'SMS_RECEIVED',
              smsCode: randomOtp,
              fullMessage: fullMsg,
            }
          : null,
      'SMS_RECEIVED',
      randomOtp
    );

    addBotMessage(
      `<b>وصل كود التفعيل بنجاح!</b>\n\n` +
        `الرقم: <code>${current.phoneNumber}</code>\n` +
        `كود التفعيل (OTP): <code>${randomOtp}</code> (اضغط للنسخ)\n` +
        `الخدمة: ${current.service.nameAr}\n` +
        `نص الرسالة: <i>${fullMsg}</i>`,
      {
        inlineKeyboard: [
          [{ text: 'طلب رقم آخر', callbackData: 'cmd_buy' }],
          [{ text: 'القائمة الرئيسية', callbackData: 'cmd_main' }],
        ],
      }
    );
  };

  const handleResetChat = () => {
    clearPendingTimers();
    setMessages([]);
    if (isBotRunning) {
      handleStartCommand(balanceRef.current, true);
      showNotice('تمت إعادة تشغيل المحادثة.');
    }
  };

  const handleTogglePower = () => {
    const next = !isBotRunning;
    clearPendingTimers();
    onToggleBot(next);
    if (next) {
      showNotice('تم تشغيل البوت بنجاح.');
      addBotMessage(
        'تم تشغيل البوت وهو جاهز الآن لاستقبال الأوامر.',
        buildMainMenuMarkup(),
        100
      );
    } else {
      showNotice('تم إيقاف البوت.');
    }
  };

  const filteredCountries = useMemo(() => {
    const q = countryFilter.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.dialCode.includes(q)
    );
  }, [countryFilter]);

  const filteredServices = useMemo(() => {
    const q = serviceFilter.trim().toLowerCase();
    if (!q) return SERVICES.slice(0, 6);
    return SERVICES.filter(
      (s) => s.nameAr.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    );
  }, [serviceFilter]);

  const renderMessageText = (text: string, isUser: boolean) => {
    const parts = parseTelegramText(text);
    return parts.map((part, idx) => {
      if (part.type === 'bold') {
        return (
          <strong
            key={idx}
            className={isUser ? 'font-bold text-white' : 'font-bold text-slate-100'}
          >
            {part.content}
          </strong>
        );
      }
      if (part.type === 'italic') {
        return (
          <em key={idx} className="text-slate-300 not-italic opacity-90">
            {part.content}
          </em>
        );
      }
      if (part.type === 'code') {
        const isCopied = copiedText === part.content;
        return (
          <button
            key={idx}
            type="button"
            dir="ltr"
            onClick={() => copyToClipboard(part.content)}
            title="اضغط للنسخ"
            className={`inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded font-mono text-xs border transition-colors ${
              isCopied
                ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                : 'bg-slate-950 text-cyan-300 border-slate-700 hover:border-cyan-500'
            }`}
          >
            <span>{part.content}</span>
            {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3 opacity-70" />}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part.content}</React.Fragment>;
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Control Panel */}
      <div className="lg:col-span-5 xl:col-span-4 space-y-5">
        {/* Bot Power & Status */}
        <section className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">حالة تشغيل البوت</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBotRunning ? 'يعمل الآن ويستقبل الأوامر' : 'متوقف — اضغط للتشغيل'}
              </p>
            </div>
            <button
              id="btn-toggle-bot-power"
              type="button"
              onClick={handleTogglePower}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                isBotRunning
                  ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40 hover:bg-rose-600/30'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{isBotRunning ? 'إيقاف' : 'تشغيل البوت'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-800/80">
            <button
              id="btn-reset-chat"
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة بدء المحادثة</span>
            </button>
            <button
              type="button"
              onClick={onOpenConfig}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>إعدادات التوكن</span>
            </button>
          </div>
        </section>

        {/* Balance & Active Number */}
        <section className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 block">رصيد الحساب التجريبي</span>
              <span className="text-2xl font-bold text-white font-mono tabular-nums">
                {userBalance.toFixed(2)} {config.currency}
              </span>
            </div>
            <button
              id="btn-add-balance-mock"
              type="button"
              onClick={() => {
                onAdjustBalance(5);
                showNotice(`تم شحن +5.00 ${config.currency} للرصيد.`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>+5 {config.currency}</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">استلام كود التحقق (SMS)</span>
              {activeNumber?.status === 'WAITING_SMS' && (
                <span className="inline-flex items-center gap-1 text-amber-400 font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {formatTimer(timeRemaining)}
                </span>
              )}
            </div>

            {activeNumber ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span className="text-slate-400">الرقم</span>
                  <button
                    type="button"
                    dir="ltr"
                    onClick={() => copyToClipboard(activeNumber.phoneNumber)}
                    className="inline-flex items-center gap-1.5 font-mono text-cyan-300 hover:text-cyan-200"
                  >
                    <span>{activeNumber.phoneNumber}</span>
                    {copiedText === activeNumber.phoneNumber ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">الخدمة والدولة</span>
                  <span>
                    {activeNumber.country.flag} {activeNumber.service.nameAr}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">الحالة</span>
                  <span
                    className={
                      activeNumber.status === 'SMS_RECEIVED'
                        ? 'text-emerald-400 font-semibold'
                        : activeNumber.status === 'WAITING_SMS'
                        ? 'text-amber-400 font-semibold'
                        : 'text-rose-400'
                    }
                  >
                    {activeNumber.status === 'SMS_RECEIVED'
                      ? 'تم استلام الكود'
                      : activeNumber.status === 'WAITING_SMS'
                      ? 'بانتظار الرسالة'
                      : activeNumber.status === 'CANCELLED'
                      ? 'ملغي'
                      : 'منتهي الصلاحية'}
                  </span>
                </div>

                {activeNumber.smsCode && (
                  <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                    <span className="text-slate-400">الكود المستلم</span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(activeNumber.smsCode!)}
                      className="inline-flex items-center gap-1.5 font-mono font-bold text-base text-emerald-400 tracking-wider"
                    >
                      <span>{activeNumber.smsCode}</span>
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                لا يوجد رقم نشط حالياً. اطلب رقماً من داخل محادثة البوت أو من الطلب السريع أدناه.
              </p>
            )}

            <div className="flex gap-2">
              <button
                id="btn-trigger-otp"
                type="button"
                onClick={handleSimulateArrivalOtp}
                disabled={!isBotRunning || !activeNumber || activeNumber.status !== 'WAITING_SMS'}
                className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
              >
                إرسال كود SMS
              </button>
              {activeNumber?.status === 'WAITING_SMS' && (
                <button
                  type="button"
                  onClick={() => handleCallback(`cancel_${activeNumber.orderId}`)}
                  className="inline-flex items-center gap-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-rose-900/50 text-rose-300 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>إلغاء</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Quick Order Search */}
        <section className="bg-[#111827] border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">طلب سريع حسب الدولة والخدمة</h3>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              placeholder="ابحث عن دولة..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pr-8 pl-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {filteredCountries.map((country) => {
              const active = selectedCountry.id === country.id;
              return (
                <button
                  key={country.id}
                  type="button"
                  onClick={() => setSelectedCountry(country)}
                  className={`px-2.5 py-1 rounded-md text-xs transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-600 text-white font-semibold'
                      : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {country.flag} {country.nameAr}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <input
              type="text"
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              placeholder="ابحث عن تطبيق (واتساب، تيليجرام...)"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <div className="divide-y divide-slate-800/70">
              {filteredServices.map((srv) => {
                const price = calculatePrice(srv.basePrice);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    disabled={!isBotRunning}
                    onClick={() => {
                      addUserMessage(`شراء ${srv.nameAr} — ${selectedCountry.nameAr}`);
                      handleBuyOrder(selectedCountry, srv.id);
                    }}
                    className="w-full py-2 flex items-center justify-between text-xs hover:text-cyan-300 text-slate-200 transition-colors disabled:opacity-40"
                  >
                    <span>{srv.nameAr}</span>
                    <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                      {price.toFixed(2)} {config.currency}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Main Telegram Bot Chat Interface */}
      <div className="lg:col-span-7 xl:col-span-8">
        <div className="bg-[#0e1522] border border-slate-800 rounded-xl overflow-hidden flex flex-col h-[680px]">
          {/* Chat Header */}
          <div className="bg-[#111827] border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-cyan-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-white truncate">
                  بوت الأرقام الوهمية
                </h1>
                <p className="text-xs text-slate-400 truncate">
                  {isBotRunning ? 'متصل وجاهز لاستقبال الأوامر' : 'البوت متوقف حالياً'}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {config.provider === 'fivesim'
                      ? '5SIM'
                      : config.provider === 'vaksms'
                      ? 'VAK-SMS'
                      : config.provider === 'smshub'
                      ? 'SMS-Hub'
                      : 'SMS-Activate'}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                title="إعادة تشغيل المحادثة"
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Notice */}
          {notice && (
            <div className="bg-cyan-950/70 border-b border-cyan-900 px-4 py-2 text-xs text-cyan-200 flex items-center justify-between">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-cyan-400 hover:text-white text-xs"
              >
                إغلاق
              </button>
            </div>
          )}

          {/* Quick Command Bar */}
          <div className="bg-[#0d131f] border-b border-slate-800/80 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { label: '/start', cmd: 'cmd_main' },
              { label: 'شراء رقم', cmd: 'cmd_buy' },
              { label: 'جميع الدول', cmd: 'all_countries' },
              { label: 'أرقامي النشطة', cmd: 'cmd_my_numbers' },
              { label: 'شحن الرصيد', cmd: 'cmd_deposit' },
              { label: 'حسابي', cmd: 'cmd_profile' },
            ].map((item) => (
              <button
                key={item.cmd}
                type="button"
                disabled={!isBotRunning}
                onClick={() => handleCallback(item.cmd)}
                className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 whitespace-nowrap shrink-0 transition-colors disabled:opacity-40"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {!isBotRunning && (
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 text-center space-y-3">
                <p className="text-sm font-semibold text-white">البوت متوقف حالياً</p>
                <p className="text-xs text-slate-400">
                  اضغط الزر بالأسفل لإعادة تشغيل البوت واستقبال الرسائل والأوامر فوراً.
                </p>
                <button
                  type="button"
                  onClick={handleTogglePower}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
                >
                  <Power className="w-4 h-4" />
                  <span>تشغيل البوت الآن</span>
                </button>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`px-4 py-3 rounded-xl max-w-[92%] sm:max-w-[82%] text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.sender === 'user'
                      ? 'bg-cyan-700 text-white rounded-br-sm'
                      : 'bg-[#151d2e] text-slate-100 border border-slate-800 rounded-bl-sm'
                  }`}
                >
                  <div>{renderMessageText(msg.text, msg.sender === 'user')}</div>
                  <div
                    className={`text-[11px] mt-1.5 tabular-nums ${
                      msg.sender === 'user' ? 'text-cyan-100/80 text-left' : 'text-slate-500 text-left'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>

                {msg.replyMarkup?.inlineKeyboard && (
                  <div className="w-[92%] sm:w-[82%] mt-2 space-y-1.5">
                    {msg.replyMarkup.inlineKeyboard.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className="grid gap-1.5"
                        style={{
                          gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))`,
                        }}
                      >
                        {row.map((btn, bIdx) => (
                          <button
                            key={bIdx}
                            type="button"
                            disabled={!isBotRunning}
                            onClick={() => handleCallback(btn.callbackData)}
                            className="w-full py-2.5 px-3 rounded-lg bg-[#162033] hover:bg-[#1e2c45] border border-slate-700/80 hover:border-cyan-500/60 text-cyan-200 hover:text-white text-xs font-semibold text-center transition-colors truncate disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                          >
                            {btn.text}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="text-xs text-slate-400 bg-[#151d2e] border border-slate-800 px-3.5 py-2 rounded-lg w-fit">
                جاري كتابة الرد...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSendMessage}
            className="bg-[#111827] border-t border-slate-800 p-3 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isBotRunning
                  ? 'اكتب أمراً مثل /start أو شراء رقم...'
                  : 'شغّل البوت أولاً لإرسال الأوامر...'
              }
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              aria-label="إرسال"
              className="inline-flex items-center justify-center px-4 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg disabled:opacity-40 transition-colors shrink-0"
            >
              <Send className="w-4 h-4 rotate-180" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
