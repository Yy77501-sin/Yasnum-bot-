import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, RefreshCw, Smartphone, Copy, Check, Clock, AlertCircle, 
  RotateCcw, Sparkles, ChevronRight, PlusCircle, User, Shield, Info, ExternalLink
} from 'lucide-react';
import { BotConfig, TelegramMessage, ActiveVirtualNumber, CountryItem, ServiceItem } from '../types';
import { COUNTRIES, SERVICES, PAYMENT_METHODS } from '../data/countriesAndServices';

interface BotSimulatorProps {
  config: BotConfig;
  onOpenConfig: () => void;
}

export const BotSimulator: React.FC<BotSimulatorProps> = ({ config, onOpenConfig }) => {
  const [messages, setMessages] = useState<TelegramMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [userBalance, setUserBalance] = useState(5.0); // $5 starting balance
  const [activeNumber, setActiveNumber] = useState<ActiveVirtualNumber | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<CountryItem | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(900); // 15 minutes
  const [isTyping, setIsTyping] = useState(false);
  const [countryFilter, setCountryFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  // Initial bot greeting
  useEffect(() => {
    handleStartCommand();
  }, []);

  // Countdown timer for active number
  useEffect(() => {
    let interval: any = null;
    if (activeNumber && activeNumber.status === 'WAITING_SMS' && timeRemaining > 0) {
      interval = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev <= 1) {
            handleExpireNumber();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeNumber, timeRemaining]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const addBotMessage = (
    text: string, 
    replyMarkup?: TelegramMessage['replyMarkup'],
    specialPayload?: TelegramMessage['specialPayload']
  ) => {
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      const newMsg: TelegramMessage = {
        id: Math.random().toString(),
        sender: 'bot',
        text,
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        replyMarkup,
        specialPayload,
      };
      setMessages((prev) => [...prev, newMsg]);
    }, 450);
  };

  const addUserMessage = (text: string) => {
    const newMsg: TelegramMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  const handleStartCommand = () => {
    const welcome = `👋 أهلاً بك يا <b>مستخدم التيليجرام</b> في بوت الأرقام الوهمية! 🌟\n\n` +
      `📱 يمكنك شراء أرقام وهمية مؤقتة وتفعيل حساباتك في مختلف التطبيقات (واتساب، تيليجرام، جوجل، فيسبوك، شات جي بي تي...) لأكثر من 50 دولة.\n\n` +
      `💰 <b>رصيدك الحالي:</b> <code>${userBalance.toFixed(2)} ${config.currency}</code>\n` +
      `🆔 <b>معرف حسابك:</b> <code>987654321</code>\n\n` +
      `👇 اختر من القائمة أدناه:`;

    const markup = {
      inlineKeyboard: [
        [
          { text: '🛒 شراء رقم جديد', callbackData: 'cmd_buy' },
          { text: '📱 أرقامي النشطة', callbackData: 'cmd_my_numbers' }
        ],
        [
          { text: '💳 شحن الرصيد', callbackData: 'cmd_deposit' },
          { text: '👤 حسابي', callbackData: 'cmd_profile' }
        ],
        [
          { text: '📢 قناة البوت', callbackData: 'channel_info' },
          { text: '👨‍💻 الدعم الفني', callbackData: 'support_info' }
        ],
        [
          { text: '🎁 نظام الإحالة', callbackData: 'cmd_referral' },
          { text: '⚙️ لوحة الأدمن', callbackData: 'cmd_admin' }
        ]
      ]
    };

    addBotMessage(welcome, markup);
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const txt = inputText.trim();
    if (!txt) return;

    addUserMessage(txt);
    setInputText('');

    if (txt === '/start' || txt.toLowerCase() === 'start') {
      handleStartCommand();
    } else if (txt === '/admin') {
      handleCallback('cmd_admin');
    } else if (txt === '/balance' || txt.includes('رصيد')) {
      handleCallback('cmd_profile');
    } else if (txt.includes('شراء') || txt.includes('رقم')) {
      handleCallback('cmd_buy');
    } else {
      addBotMessage('ℹ️ لم أفهم هذا الأمر. يرجى الاختيار من القائمة الرئيسية.', {
        inlineKeyboard: [[{ text: '🏠 القائمة الرئيسية', callbackData: 'cmd_main' }]]
      });
    }
  };

  const handleCallback = (data: string) => {
    if (data === 'cmd_main') {
      handleStartCommand();
    } else if (data === 'cmd_buy') {
      // Step 1: Select Country
      const popular = COUNTRIES.slice(0, 10);
      const buttons: Array<Array<{ text: string; callbackData: string }>> = [];
      
      for (let i = 0; i < popular.length; i += 2) {
        const row = [
          { text: `${popular[i].flag} ${popular[i].nameAr}`, callbackData: `country_${popular[i].id}` }
        ];
        if (popular[i + 1]) {
          row.push({ text: `${popular[i + 1].flag} ${popular[i + 1].nameAr}`, callbackData: `country_${popular[i + 1].id}` });
        }
        buttons.push(row);
      }
      buttons.push([{ text: '🌍 عرض جميع الدول (50+ دولة)', callbackData: 'all_countries' }]);
      buttons.push([{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]);

      addBotMessage(
        '🌍 <b>الخطوة 1/2: اختر الدولة المطلوبة للرقم:</b>\n\nجميع الأرقام سريعة الاستقبال وتدعم تفعيل واتساب وتيليجرام وجميع البرامج.',
        { inlineKeyboard: buttons }
      );
    } else if (data.startsWith('country_')) {
      const countryId = data.replace('country_', '');
      const country = COUNTRIES.find((c) => c.id === countryId) || COUNTRIES[0];
      setSelectedCountry(country);

      // Step 2: Select Service
      const topServices = SERVICES.slice(0, 8);
      const buttons = topServices.map((srv) => {
        const price = calculatePrice(srv.basePrice);
        return [{ text: `${srv.nameAr} - (${price.toFixed(2)} ${config.currency})`, callbackData: `buy_${country.id}_${srv.id}` }];
      });
      buttons.push([{ text: '🔙 اختيار دولة أخرى', callbackData: 'cmd_buy' }]);

      addBotMessage(
        `📍 الدولة المختارة: <b>${country.flag} ${country.nameAr} (${country.dialCode})</b>\n\n` +
        `📱 <b>الخطوة 2/2: اختر التطبيق أو الخدمة المطلوب تفعيلها:</b>`,
        { inlineKeyboard: buttons }
      );
    } else if (data.startsWith('buy_')) {
      const parts = data.split('_');
      const countryId = parts[1];
      const serviceId = parts[2];

      const country = COUNTRIES.find((c) => c.id === countryId) || COUNTRIES[0];
      const service = SERVICES.find((s) => s.id === serviceId) || SERVICES[0];
      const price = calculatePrice(service.basePrice);

      if (userBalance < price) {
        addBotMessage(
          `❌ <b>عذراً، رصيدك غير كافي!</b>\n\n` +
          `💰 تكلفة الرقم: <code>${price.toFixed(2)} ${config.currency}</code>\n` +
          `💵 رصيدك الحالي: <code>${userBalance.toFixed(2)} ${config.currency}</code>\n\n` +
          `يرجى شحن رصيدك للمتابعة.`,
          {
            inlineKeyboard: [
              [{ text: '💳 شحن الرصيد الآن', callbackData: 'cmd_deposit' }],
              [{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]
            ]
          }
        );
        return;
      }

      // Generate random simulated phone number
      const randomSuffix = Math.floor(10000000 + Math.random() * 90000000);
      const phoneNum = `${country.dialCode}${randomSuffix}`;
      const orderId = Math.floor(100000000 + Math.random() * 900000000).toString();

      // Deduct balance
      setUserBalance((prev) => Math.round((prev - price) * 100) / 100);
      setTimeRemaining(900);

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

      setActiveNumber(newOrder);

      addBotMessage(
        `✅ <b>تم استخراج الرقم بنجاح!</b>\n\n` +
        `📱 <b>الرقم:</b> <code>${phoneNum}</code> (اضغط للنسخ)\n` +
        `🌍 <b>الدولة:</b> ${country.flag} ${country.nameAr}\n` +
        `🎯 <b>الخدمة:</b> ${service.nameAr}\n` +
        `💰 <b>السعر:</b> ${price.toFixed(2)} ${config.currency}\n` +
        `⏱ <b>الصلاحية:</b> 15 دقيقة\n\n` +
        `⏳ <i>قم بإدخال الرقم الآن في التطبيق... سيصلك كود الـ SMS هنا تلقائياً أو اضغط فحص الكود.</i>`,
        {
          inlineKeyboard: [
            [{ text: '🔄 فحص وصول الكود', callbackData: `check_${orderId}` }],
            [{ text: '❌ إلغاء الرقم واسترجاع الرصيد', callbackData: `cancel_${orderId}` }],
            [{ text: '🏠 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        },
        {
          type: 'number_active',
          data: newOrder,
        }
      );
    } else if (data.startsWith('check_')) {
      if (activeNumber && activeNumber.status === 'SMS_RECEIVED' && activeNumber.smsCode) {
        addBotMessage(`✅ الكود متوفر بالفعل: <code>${activeNumber.smsCode}</code>`);
      } else {
        addBotMessage('⏳ في انتظار وصول الرسالة من مزود الخدمة... يرجى إرسال الكود من التطبيق ثم إعادة المحاولة.', {
          inlineKeyboard: [
            [{ text: '🔄 فحص مجدداً', callbackData: data }],
            [{ text: '❌ إلغاء واسترجاع الرصيد', callbackData: activeNumber ? `cancel_${activeNumber.orderId}` : 'cmd_main' }]
          ]
        });
      }
    } else if (data.startsWith('cancel_')) {
      if (!activeNumber) {
        addBotMessage('❌ لا يوجد رقم نشط لإلغائه.');
        return;
      }
      if (activeNumber.status === 'SMS_RECEIVED') {
        addBotMessage('❌ لا يمكن إلغاء الرقم بعد استلام كود التفعيل.');
        return;
      }

      const refund = activeNumber.cost;
      setUserBalance((prev) => Math.round((prev + refund) * 100) / 100);
      setActiveNumber((prev) => prev ? { ...prev, status: 'CANCELLED' } : null);

      addBotMessage(
        `✅ <b>تم إلغاء الرقم بنجاح!</b>\n\n` +
        `💵 تم استرجاع مبلغ <code>${refund.toFixed(2)} ${config.currency}</code> إلى رصيدك بالكامل.\n` +
        `💰 رصيدك الحالي: <code>${(userBalance + refund).toFixed(2)} ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: '🛒 طلب رقم جديد', callbackData: 'cmd_buy' }],
            [{ text: '🏠 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        }
      );
    } else if (data === 'cmd_deposit') {
      const methods = PAYMENT_METHODS.map((pm) => [{ text: `${pm.name}`, callbackData: `pay_${pm.id}` }]);
      methods.push([{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]);

      addBotMessage(
        `💳 <b>طرق شحن الرصيد المتاحة:</b>\n\n` +
        `• الحد الأدنى للشحن: <code>${config.minimumDeposit} ${config.currency}</code>\n` +
        `• الشحن فوري وآلي بالكامل على مدار 24 ساعة.\n\n` +
        `اختر وسيلة الدفع المناسبة:`,
        { inlineKeyboard: methods }
      );
    } else if (data.startsWith('pay_')) {
      addBotMessage(
        `💎 <b>شحن الرصيد عبر المحفظة الرقمية:</b>\n\n` +
        `عنوان الإيداع (USDT TRC-20):\n` +
        `<code>TYbF84k2Lxxxxxxxxxxxxxxxxxxxxxx</code>\n\n` +
        `⚠️ بعد إتمام التحويل، سيتم شحن حسابك تلقائياً خلال دقيقة واحدة.\n` +
        `أو يمكنك استخدام خيار الشحن التجريبي السريع في المحاكي أدناه ⚡`,
        {
          inlineKeyboard: [
            [{ text: '⚡ تجربة إضافة 5$ رصيد فوري', callbackData: 'simulate_deposit_5' }],
            [{ text: '🔙 رجوع لطرق الدفع', callbackData: 'cmd_deposit' }]
          ]
        }
      );
    } else if (data === 'simulate_deposit_5') {
      setUserBalance((prev) => prev + 5.0);
      addBotMessage(
        `🎉 <b>تم شحن رصيدك بنجاح!</b>\n\n` +
        `💵 المبلغ المضاف: <code>+5.00 ${config.currency}</code>\n` +
        `💰 رصيدك الإجمالي الآن: <code>${(userBalance + 5.0).toFixed(2)} ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: '🛒 شراء رقم الآن', callbackData: 'cmd_buy' }],
            [{ text: '🏠 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        }
      );
    } else if (data === 'cmd_profile') {
      addBotMessage(
        `👤 <b>معلومات حسابك:</b>\n\n` +
        `🆔 <b>معرف التيليجرام:</b> <code>987654321</code>\n` +
        `👤 <b>الاسم:</b> مستخدم التيليجرام\n` +
        `💰 <b>الرصيد المتاح:</b> <code>${userBalance.toFixed(2)} ${config.currency}</code>\n` +
        `📦 <b>عدد الأرقام المشتراة:</b> <code>${activeNumber ? 1 : 0}</code>\n` +
        `🎁 <b>أرباح الإحالات:</b> <code>0.00 ${config.currency}</code>`,
        {
          inlineKeyboard: [
            [{ text: '💳 شحن رصيد', callbackData: 'cmd_deposit' }],
            [{ text: '🎁 نظام الإحالة', callbackData: 'cmd_referral' }],
            [{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        }
      );
    } else if (data === 'cmd_my_numbers') {
      if (activeNumber && activeNumber.status === 'WAITING_SMS') {
        addBotMessage(
          `📱 <b>أرقامك النشطة حالياً:</b>\n\n` +
          `• الرقم: <code>${activeNumber.phoneNumber}</code>\n` +
          `• التطبيق: ${activeNumber.service.nameAr}\n` +
          `• الحالة: ⏳ في انتظار كود التفعيل`,
          {
            inlineKeyboard: [
              [{ text: '🔄 فحص وصول الكود', callbackData: `check_${activeNumber.orderId}` }],
              [{ text: '❌ إلغاء واسترجاع المبلغ', callbackData: `cancel_${activeNumber.orderId}` }],
              [{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]
            ]
          }
        );
      } else {
        addBotMessage('ℹ️ ليس لديك أي أرقام نشطة حالياً. يمكنك طلب رقم جديد بسهولة.', {
          inlineKeyboard: [
            [{ text: '🛒 طلب رقم الآن', callbackData: 'cmd_buy' }],
            [{ text: '🏠 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        });
      }
    } else if (data === 'cmd_referral') {
      addBotMessage(
        `🎁 <b>نظام الإحالة ومكافآت الدعوة:</b>\n\n` +
        `شارك رابط الدعوة الخاص بك، واحصل على <b>${config.referralBonus}%</b> من كل عملية شحن يقوم بها أصدقاؤك!\n\n` +
        `🔗 <b>رابط الإحالة الخاص بك:</b>\n` +
        `<code>https://t.me/YourVirtualNumBot?start=987654321</code>\n\n` +
        `👥 عدد الإحالات النشطة: 0`,
        {
          inlineKeyboard: [
            [{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        }
      );
    } else if (data === 'cmd_admin') {
      addBotMessage(
        `⚙️ <b>لوحة تحكم إدارة البوت (Admin Panel):</b>\n\n` +
        `👥 <b>إجمالي المستخدمين:</b> <code>1,420</code> عضو\n` +
        `📦 <b>الأرقام المباعة:</b> <code>3,890</code> رقم\n` +
        `💰 <b>إجمالي الإيرادات:</b> <code>$2,145.50</code>\n` +
        `💵 <b>رصيد مزود الأرقام (SMS-Activate):</b> <code>$48.20</code>\n\n` +
        `اختر إجراء إداري:`,
        {
          inlineKeyboard: [
            [{ text: '📢 إذاعة رسالة للجميع', callbackData: 'admin_broadcast_sim' }],
            [{ text: '➕ إضافة رصيد لمستخدم', callbackData: 'admin_add_bal_sim' }],
            [{ text: '🔙 القائمة الرئيسية', callbackData: 'cmd_main' }]
          ]
        }
      );
    } else if (data === 'admin_broadcast_sim') {
      addBotMessage('📢 محاكاة الإذاعة: تم إرسال الرسالة إلى جميع المشتركين (1,420 مستخدم) بنجاح! 🚀', {
        inlineKeyboard: [[{ text: '🔙 لوحة الأدمن', callbackData: 'cmd_admin' }]]
      });
    } else if (data === 'channel_info') {
      addBotMessage(`📢 قناة البوت الرسمية للتحديثات والعروض:\n${config.channelUsername || '@YourChannel'}`);
    } else if (data === 'support_info') {
      addBotMessage(`👨‍💻 الدعم الفني والمساعدة:\n${config.supportUsername || '@YourSupport'}`);
    }
  };

  const handleSimulateArrivalOtp = () => {
    if (!activeNumber || activeNumber.status !== 'WAITING_SMS') {
      alert('يرجى أولاً طلب رقم جديد من القائمة بالضغط على "🛒 شراء رقم جديد"');
      return;
    }

    const randomOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const fullMsg = `Your ${activeNumber.service.name} verification code is: ${randomOtp}. Don't share this code.`;

    setActiveNumber((prev) => prev ? {
      ...prev,
      status: 'SMS_RECEIVED',
      smsCode: randomOtp,
      fullMessage: fullMsg,
    } : null);

    addBotMessage(
      `🎉 <b>وصل كود التفعيل بنجاح!</b> 🚀\n\n` +
      `📱 <b>الرقم:</b> <code>${activeNumber.phoneNumber}</code>\n` +
      `🔑 <b>رمز التفعيل (OTP):</b> <code>${randomOtp}</code> (اضغط للنسخ)\n` +
      `🎯 <b>الخدمة:</b> ${activeNumber.service.nameAr}\n\n` +
      `💬 <b>نص الرسالة:</b>\n<i>"${fullMsg}"</i>\n\n` +
      `🌟 شكراً لاستخدامك خدماتنا!`,
      {
        inlineKeyboard: [
          [{ text: '🛒 طلب رقم آخر', callbackData: 'cmd_buy' }],
          [{ text: '🏠 القائمة الرئيسية', callbackData: 'cmd_main' }]
        ]
      }
    );
  };

  const handleExpireNumber = () => {
    if (activeNumber && activeNumber.status === 'WAITING_SMS') {
      const refund = activeNumber.cost;
      setUserBalance((prev) => Math.round((prev + refund) * 100) / 100);
      setActiveNumber((prev) => prev ? { ...prev, status: 'EXPIRED' } : null);
      addBotMessage(
        `⏱ <b>انتهت صلاحية حجز الرقم (15 دقيقة)</b> ولم يتم استقبال الكود.\n\n` +
        `💵 تم استرجاع مبلغ <code>${refund.toFixed(2)} ${config.currency}</code> تلقائياً إلى رصيدك.`
      );
    }
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Interactive Controls & Stats Panel */}
      <div className="lg:col-span-4 space-y-4">
        {/* Quick Simulator Tool Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cyan-400" />
              <h3 className="font-bold text-white text-sm sm:text-base">تحكم المحاكي التفاعلي</h3>
            </div>
            <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
              Live Mock
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {/* Balance & Recharge */}
            <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800/80 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 block">رصيدك في المحاكي:</span>
                <span className="text-lg font-bold text-emerald-400 font-mono">
                  {userBalance.toFixed(2)} {config.currency}
                </span>
              </div>
              <button
                id="btn-add-balance-mock"
                onClick={() => setUserBalance((p) => p + 5)}
                className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium shadow transition-all active:scale-95"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+5$ رصيد</span>
              </button>
            </div>

            {/* Simulated SMS Trigger */}
            <div className="p-3.5 bg-gradient-to-br from-blue-950/40 to-cyan-950/40 rounded-xl border border-cyan-800/40">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-cyan-300">محاكاة استلام الكود (SMS OTP)</span>
                {activeNumber?.status === 'WAITING_SMS' && (
                  <span className="flex items-center gap-1 text-xs text-amber-400 font-mono">
                    <Clock className="w-3.5 h-3.5 animate-spin" />
                    {formatTimer(timeRemaining)}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mb-3">
                اضغط هنا لتوليد كود تفعيل فوري ومحاكاة وصول رسالة الـ SMS للبوت:
              </p>
              <button
                id="btn-trigger-otp"
                onClick={handleSimulateArrivalOtp}
                disabled={!activeNumber || activeNumber.status !== 'WAITING_SMS'}
                className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold shadow-md shadow-cyan-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5 rotate-180" />
                <span>📩 إرسال كود الـ SMS للمحاكي</span>
              </button>
            </div>

            {/* Active Number Status Card */}
            {activeNumber && (
              <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-300 font-medium">
                  <span>الرقم النشط:</span>
                  <span className="font-mono text-cyan-400">{activeNumber.phoneNumber}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>الخدمة / الدولة:</span>
                  <span>{activeNumber.service.nameAr} ({activeNumber.country.flag})</span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>الحالة:</span>
                  <span className={activeNumber.status === 'SMS_RECEIVED' ? 'text-emerald-400 font-bold' : activeNumber.status === 'WAITING_SMS' ? 'text-amber-400' : 'text-rose-400'}>
                    {activeNumber.status === 'SMS_RECEIVED' ? '✅ تم استلام الكود' : activeNumber.status === 'WAITING_SMS' ? '⏳ في انتظار الـ SMS' : 'ملغي / منتهي'}
                  </span>
                </div>
                {activeNumber.smsCode && (
                  <div className="p-2 bg-emerald-950/60 border border-emerald-500/30 rounded-lg text-center">
                    <span className="text-slate-400 block text-[11px]">كود التفعيل المستلم:</span>
                    <span className="text-lg font-mono font-black text-emerald-300 tracking-widest">{activeNumber.smsCode}</span>
                  </div>
                )}
              </div>
            )}

            {/* Reset Chat */}
            <button
              id="btn-reset-chat"
              onClick={() => {
                setMessages([]);
                setActiveNumber(null);
                setTimeout(handleStartCommand, 100);
              }}
              className="w-full py-2 px-3 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-medium transition-all flex items-center justify-center gap-2 border border-slate-700/60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة تشغيل محادثة البوت (/start)</span>
            </button>
          </div>
        </div>

        {/* Info Guide Card */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 text-xs text-slate-400 space-y-2">
          <div className="flex items-center gap-2 text-cyan-400 font-semibold">
            <Info className="w-4 h-4" />
            <span>كيف يعمل البوت الفعلي؟</span>
          </div>
          <p className="leading-relaxed">
            البوت المكتوب في ملفات الكود يقوم بالاتصال مباشرة عبر بروتوكول HTTP مع مزود الأرقام (مثل SMS-Activate أو 5SIM).
          </p>
          <ul className="list-disc list-inside space-y-1 text-slate-300 pt-1">
            <li>يطلب الرقم فورياً عند موافقة المستخدم.</li>
            <li>يقوم بحلقة فحص خلفية (Async Polling) لفحص وصول رسائل الـ SMS.</li>
            <li>يسترجع الرصيد فوراً للمحفظة إذا قام المستخدم بالإلغاء.</li>
          </ul>
        </div>
      </div>

      {/* Telegram Mobile Mockup */}
      <div className="lg:col-span-8 flex justify-center">
        <div className="w-full max-w-md bg-slate-950 rounded-3xl border-4 border-slate-800 shadow-2xl overflow-hidden flex flex-col h-[650px] relative">
          {/* Telegram Header */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between z-10">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center text-white font-bold shadow">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className="font-bold text-white text-sm">بوت الأرقام الوهمية</h4>
                  <span className="px-1.5 py-0.2 text-[10px] bg-cyan-500/20 text-cyan-400 rounded-full font-mono">bot</span>
                </div>
                <p className="text-[11px] text-slate-400">متصل الآن • أرقام 50+ دولة</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleStartCommand}
                title="إعادة تشغيل البوت"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div 
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0d141e] bg-opacity-95 text-slate-100 font-sans"
            style={{
              backgroundImage: 'radial-gradient(#1e293b 1px, transparent 1px)',
              backgroundSize: '24px 24px'
            }}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} max-w-full`}
              >
                {/* Message Bubble */}
                <div
                  className={`relative px-3.5 py-2.5 rounded-2xl max-w-[88%] text-xs sm:text-sm shadow-md ${
                    msg.sender === 'user'
                      ? 'bg-cyan-600 text-white rounded-br-none'
                      : 'bg-slate-900/95 text-slate-100 border border-slate-800 rounded-bl-none'
                  }`}
                >
                  <div
                    className="leading-relaxed whitespace-pre-wrap select-text"
                    dangerouslySetInnerHTML={{
                      __html: msg.text
                        .replace(/<b>/g, '<strong class="font-bold text-cyan-300">')
                        .replace(/<\/b>/g, '</strong>')
                        .replace(/<code>/g, '<code class="bg-slate-950/80 px-1.5 py-0.5 rounded text-amber-300 font-mono text-xs border border-slate-700/50 cursor-pointer">')
                        .replace(/<\/code>/g, '</code>')
                        .replace(/<i>/g, '<em class="text-slate-300">')
                        .replace(/<\/i>/g, '</em>')
                    }}
                  />

                  {/* Timestamp */}
                  <div
                    className={`text-[10px] text-right mt-1.5 ${
                      msg.sender === 'user' ? 'text-cyan-200' : 'text-slate-500'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>

                {/* Inline Keyboard Buttons if present */}
                {msg.replyMarkup?.inlineKeyboard && (
                  <div className="w-[88%] mt-2 space-y-1.5">
                    {msg.replyMarkup.inlineKeyboard.map((row, rIdx) => (
                      <div key={rIdx} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                        {row.map((btn, bIdx) => (
                          <button
                            key={bIdx}
                            onClick={() => handleCallback(btn.callbackData)}
                            className="w-full py-2 px-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 hover:border-cyan-500/50 text-cyan-300 hover:text-white text-xs font-semibold text-center shadow transition-all active:scale-98 flex items-center justify-center gap-1.5 truncate"
                          >
                            <span className="truncate">{btn.text}</span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-1.5 text-xs text-slate-400 bg-slate-900/80 px-3 py-2 rounded-2xl w-fit border border-slate-800">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse delay-150" />
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse delay-300" />
                <span className="mr-1 text-[11px]">جاري الكتابة...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Chat Input Bar */}
          <form onSubmit={handleSendMessage} className="bg-slate-900 border-t border-slate-800 p-2.5 flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="اكتب رسالة أو أمر (مثال: /start)..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-2.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl disabled:opacity-40 transition-all shadow active:scale-95"
            >
              <Send className="w-4 h-4 rotate-180" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
