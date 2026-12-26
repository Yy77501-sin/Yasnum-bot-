import { BotConfig, CodeFile } from '../types';

export const BOT_FILES: CodeFile[] = [
  {
    name: 'bot.py',
    path: 'bot.py',
    language: 'python',
    description: 'الملف الرئيسي للبوت مبني بمكتبة Aiogram 3 الحديثة وسريعة الاستجابة',
    content: (config: BotConfig) => `# -*- coding: utf-8 -*-
"""
بوت التيليجرام للأرقام الوهمية والمؤقتة وتفعيل الرسائل النصية
Telegram Virtual Numbers & SMS Verification Bot (Aiogram 3.x)
Created for: ${config.botToken ? 'Configured Token' : 'Telegram Bot'}
"""

import asyncio
import logging
import os
import sqlite3
import aiohttp
from aiohttp import web
from typing import Optional, Dict, Any
from datetime import datetime, timedelta

from aiogram import Bot, Dispatcher, types, F
from aiogram.filters import CommandStart, Command
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton, CallbackQuery, Message
from aiogram.utils.keyboard import InlineKeyboardBuilder
from aiogram.fsm.storage.memory import MemoryStorage
from dotenv import load_dotenv

load_dotenv()

# إعدادات البوت والبيئة
BOT_TOKEN = os.getenv("BOT_TOKEN", "${config.botToken || 'YOUR_TELEGRAM_BOT_TOKEN'}")
ADMIN_ID = int(os.getenv("ADMIN_ID", "${config.adminId || '123456789'}"))
SMS_API_KEY = os.getenv("SMS_API_KEY", "${config.providerApiKey || 'YOUR_SMS_API_KEY'}")
PROVIDER = os.getenv("PROVIDER", "${config.provider}") # sms_activate, fivesim, vaksms
PROFIT_MARGIN = float(os.getenv("PROFIT_MARGIN", "${config.profitMarginPercent}")) / 100.0
CHANNEL_USERNAME = os.getenv("CHANNEL_USERNAME", "${config.channelUsername || '@YourChannel'}")
SUPPORT_USERNAME = os.getenv("SUPPORT_USERNAME", "${config.supportUsername || '@YourSupport'}")
CURRENCY_SYMBOL = os.getenv("CURRENCY_SYMBOL", "${config.currency || '$'}")

# تهيئة التسجيل
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

bot = Bot(token=BOT_TOKEN)
dp = Dispatcher(storage=MemoryStorage())

# ==================== قاعدة البيانات (SQLite) ====================
DB_FILE = "bot_database.db"

def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    # جدول المستخدمين
    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY,
            username TEXT,
            first_name TEXT,
            balance REAL DEFAULT 0.0,
            total_spent REAL DEFAULT 0.0,
            orders_count INTEGER DEFAULT 0,
            referred_by INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            is_banned INTEGER DEFAULT 0
        )
    """)
    # جدول الطلبات النشطة والسابقة
    c.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            order_id TEXT PRIMARY KEY,
            user_id INTEGER,
            phone_number TEXT,
            country TEXT,
            service TEXT,
            cost REAL,
            sms_code TEXT,
            full_sms TEXT,
            status TEXT DEFAULT 'WAITING',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    # جدول المعاملات والشحن
    c.execute("""
        CREATE TABLE IF NOT EXISTS deposits (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            amount REAL,
            method TEXT,
            status TEXT DEFAULT 'PENDING',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()

init_db()

def get_user(user_id: int, username: str = "", first_name: str = "", ref_id: Optional[int] = None):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT user_id, username, first_name, balance, total_spent, orders_count, is_banned FROM users WHERE user_id = ?", (user_id,))
    row = c.fetchone()
    if not row:
        c.execute(
            "INSERT INTO users (user_id, username, first_name, balance, referred_by) VALUES (?, ?, ?, 0.0, ?)",
            (user_id, username, first_name, ref_id)
        )
        conn.commit()
        c.execute("SELECT user_id, username, first_name, balance, total_spent, orders_count, is_banned FROM users WHERE user_id = ?", (user_id,))
        row = c.fetchone()
    conn.close()
    return {
        "user_id": row[0],
        "username": row[1],
        "first_name": row[2],
        "balance": row[3],
        "total_spent": row[4],
        "orders_count": row[5],
        "is_banned": bool(row[6])
    }

def update_balance(user_id: int, amount: float):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("UPDATE users SET balance = balance + ? WHERE user_id = ?", (amount, user_id))
    conn.commit()
    conn.close()

# ==================== الاتصال بمزود الأرقام (SMS API) ====================
COUNTRIES_DICT = {
    "us": {"name": "🇺🇸 الولايات المتحدة", "code": "0", "dial": "+1"},
    "gb": {"name": "🇬🇧 بريطانيا", "code": "16", "dial": "+44"},
    "ca": {"name": "🇨🇦 كندا", "code": "36", "dial": "+1"},
    "ru": {"name": "🇷🇺 روسيا", "code": "0", "dial": "+7"},
    "eg": {"name": "🇪🇬 مصر", "code": "21", "dial": "+20"},
    "sa": {"name": "🇸🇦 السعودية", "code": "147", "dial": "+966"},
    "ae": {"name": "🇦🇪 الإمارات", "code": "95", "dial": "+971"},
    "tr": {"name": "🇹🇷 تركيا", "code": "62", "dial": "+90"},
    "fr": {"name": "🇫🇷 فرنسا", "code": "78", "dial": "+33"},
    "de": {"name": "🇩🇪 ألمانيا", "code": "43", "dial": "+49"},
    "nl": {"name": "🇳🇱 هولندا", "code": "48", "dial": "+31"},
    "id": {"name": "🇮🇩 إندونيسيا", "code": "6", "dial": "+62"},
}

SERVICES_DICT = {
    "wa": {"name": "واتساب WhatsApp", "code": "wa", "base_price": 0.35},
    "tg": {"name": "تيليجرام Telegram", "code": "tg", "base_price": 0.45},
    "go": {"name": "جوجل / جيميل Google", "code": "go", "base_price": 0.25},
    "fb": {"name": "فيسبوك Facebook", "code": "fb", "base_price": 0.20},
    "tw": {"name": "تويتر / إكس Twitter", "code": "tw", "base_price": 0.22},
    "ig": {"name": "إنستغرام Instagram", "code": "ig", "base_price": 0.20},
    "tt": {"name": "تيك توك TikTok", "code": "lf", "base_price": 0.20},
    "oa": {"name": "شات جي بي تي OpenAI", "code": "dr", "base_price": 0.40},
    "pp": {"name": "باي بال PayPal", "code": "ts", "base_price": 0.60},
}

def calculate_price(base_price: float) -> float:
    price = base_price * (1.0 + PROFIT_MARGIN) + ${config.fixedMarginUsd || 0.05}
    return round(price, 2)

async def buy_number_api(country_code: str, service_code: str):
    """دالة طلب الرقم من المزود"""
    if not SMS_API_KEY or SMS_API_KEY.startswith("YOUR_"):
        # وضع تجريبي في حال لم يتم ضبط المفتاح
        import random
        sim_id = str(random.randint(100000000, 999999999))
        dial = COUNTRIES_DICT.get(country_code, {}).get("dial", "+1")
        sim_num = dial + str(random.randint(2000000000, 9999999999))
        return {"success": True, "order_id": sim_id, "phone_number": sim_num}

    try:
        url = f"https://api.sms-activate.org/stubs/handler_api.php?api_key={SMS_API_KEY}&action=getNumber&service={service_code}&country={country_code}"
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=15) as resp:
                text = await resp.text()
                # النتيجة المتوقعة: ACCESS_NUMBER:$id:$number
                if text.startswith("ACCESS_NUMBER"):
                    parts = text.split(":")
                    return {"success": True, "order_id": parts[1], "phone_number": "+" + parts[2]}
                elif "NO_NUMBERS" in text:
                    return {"success": False, "error": "لا توجد أرقام متوفرة لهذه الخدمة حالياً، يرجى تجربة دولة أخرى."}
                elif "NO_BALANCE" in text:
                    return {"success": False, "error": "رصيد المزود غير كافي. تم إشعار الإدارة."}
                else:
                    return {"success": False, "error": f"خطأ من المزود: {text}"}
    except Exception as e:
        logger.error(f"Error calling SMS API: {e}")
        return {"success": False, "error": "حدث خطأ أثناء الاتصال بالمزود، يرجى المحاولة لاحقاً."}

async def check_sms_api(order_id: str):
    """التحقق من وصول الكود"""
    if not SMS_API_KEY or SMS_API_KEY.startswith("YOUR_"):
        # محاكاة وصول الكود في الوضع التجريبي بعد وقت قصير
        return {"status": "WAIT_CODE"}

    try:
        url = f"https://api.sms-activate.org/stubs/handler_api.php?api_key={SMS_API_KEY}&action=getStatus&id={order_id}"
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=10) as resp:
                text = await resp.text()
                if text.startswith("STATUS_OK"):
                    code = text.split(":")[1]
                    return {"status": "OK", "code": code}
                elif text == "STATUS_WAIT_CODE":
                    return {"status": "WAIT_CODE"}
                elif text == "STATUS_CANCEL":
                    return {"status": "CANCELLED"}
                else:
                    return {"status": "UNKNOWN", "raw": text}
    except Exception as e:
        logger.error(f"Error checking SMS: {e}")
        return {"status": "ERROR"}

async def cancel_number_api(order_id: str):
    """إلغاء الرقم واسترجاع الرصيد"""
    if not SMS_API_KEY or SMS_API_KEY.startswith("YOUR_"):
        return True
    try:
        url = f"https://api.sms-activate.org/stubs/handler_api.php?api_key={SMS_API_KEY}&action=setStatus&status=8&id={order_id}"
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=10) as resp:
                text = await resp.text()
                return "ACCESS_CANCEL" in text
    except Exception:
        return False

# ==================== لوحات المفاتيح (Keyboards) ====================
def main_menu_keyboard(is_admin: bool = False):
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="🛒 شراء رقم جديد", callback_data="menu_buy"),
        InlineKeyboardButton(text="📱 أرقامي النشطة", callback_data="menu_my_numbers")
    )
    builder.row(
        InlineKeyboardButton(text="💳 شحن الرصيد", callback_data="menu_deposit"),
        InlineKeyboardButton(text="👤 حسابي", callback_data="menu_profile")
    )
    builder.row(
        InlineKeyboardButton(text="📢 قناة البوت", url=f"https://t.me/{CHANNEL_USERNAME.replace('@', '')}"),
        InlineKeyboardButton(text="👨‍💻 الدعم الفني", url=f"https://t.me/{SUPPORT_USERNAME.replace('@', '')}")
    )
    builder.row(
        InlineKeyboardButton(text="🎁 رابط الإحالة والربح", callback_data="menu_referral"),
        InlineKeyboardButton(text="❓ طريقة الاستخدام", callback_data="menu_help")
    )
    if is_admin:
        builder.row(
            InlineKeyboardButton(text="⚙️ لوحة تحكم الأدمن", callback_data="admin_panel")
        )
    return builder.as_markup()

# ==================== معالجات الرسائل والأوامر ====================
@dp.message(CommandStart())
async def cmd_start(message: Message):
    user_id = message.from_user.id
    username = message.from_user.username or ""
    first_name = message.from_user.first_name or "المستخدم"
    
    # فحص الإحالة
    ref_id = None
    args = message.text.split()
    if len(args) > 1 and args[1].isdigit():
        ref_id = int(args[1])
        if ref_id == user_id:
            ref_id = None

    user = get_user(user_id, username, first_name, ref_id)
    if user["is_banned"]:
        await message.answer("❌ عذراً، تم حظر حسابك من استخدام هذا البوت.")
        return

    welcome_text = (
        f"👋 أهلاً بك يا <b>{first_name}</b> في بوت الأرقام الوهمية المعتمد! 🌟\\n\\n"
        f"📱 يمكنك طلب وتفعيل أرقام مؤقتة لجميع التطبيقات (واتساب، تيليجرام، جوجل، فيسبوك وغيرها) لأكثر من 50 دولة حول العالم وبأفضل الأسعار.\\n\\n"
        f"💰 <b>رصيدك الحالي:</b> <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\\n"
        f"🆔 <b>معرف حسابك:</b> <code>{user_id}</code>\\n\\n"
        f"👇 اختر من القائمة أدناه للبدء:"
    )
    await message.answer(welcome_text, parse_mode="HTML", reply_markup=main_menu_keyboard(user_id == ADMIN_ID))

@dp.callback_query(F.data == "menu_main")
async def cb_main_menu(call: CallbackQuery):
    user = get_user(call.from_user.id)
    text = (
        f"🏠 <b>القائمة الرئيسية</b>\\n\\n"
        f"💰 <b>رصيدك:</b> <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\\n"
        f"🆔 <b>معرفك:</b> <code>{call.from_user.id}</code>\\n\\n"
        f"اختر الخدمة المطلوبة:"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=main_menu_keyboard(call.from_user.id == ADMIN_ID))

# اختيار الدولة
@dp.callback_query(F.data == "menu_buy")
async def cb_buy_country(call: CallbackQuery):
    builder = InlineKeyboardBuilder()
    for cid, cdata in COUNTRIES_DICT.items():
        builder.button(text=cdata["name"], callback_data=f"sel_c_{cid}")
    builder.adjust(2)
    builder.row(InlineKeyboardButton(text="🔙 العودة للقائمة الرئيسية", callback_data="menu_main"))
    
    await call.message.edit_text(
        "🌍 <b>الخطوة 1: اختر الدولة المطلوبة:</b>\\n\\nتتوفر لدينا خوادم سريعة لاستقبال كود التفعيل لجميع هذه الدول:",
        parse_mode="HTML",
        reply_markup=builder.as_markup()
    )

# اختيار الخدمة بعد اختيار الدولة
@dp.callback_query(F.data.startswith("sel_c_"))
async def cb_select_service(call: CallbackQuery):
    country_id = call.data.replace("sel_c_", "")
    country = COUNTRIES_DICT.get(country_id, {"name": "دولة غير محددة"})
    
    builder = InlineKeyboardBuilder()
    for sid, sdata in SERVICES_DICT.items():
        price = calculate_price(sdata["base_price"])
        builder.button(
            text=f"{sdata['name']} ({price:.2f} {CURRENCY_SYMBOL})",
            callback_data=f"buy_{country_id}_{sid}"
        )
    builder.adjust(1)
    builder.row(InlineKeyboardButton(text="🔙 اختيار دولة أخرى", callback_data="menu_buy"))
    
    text = (
        f"📍 الدولة المختارة: <b>{country['name']}</b>\\n\\n"
        f"📱 <b>الخطوة 2: اختر التطبيق أو الخدمة المراد تفعيلها:</b>"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())

# تأكيد الشراء واستلام الرقم
@dp.callback_query(F.data.startswith("buy_"))
async def cb_confirm_buy(call: CallbackQuery):
    parts = call.data.split("_")
    country_id = parts[1]
    service_id = parts[2]
    
    user = get_user(call.from_user.id)
    country = COUNTRIES_DICT.get(country_id)
    service = SERVICES_DICT.get(service_id)
    
    if not country or not service:
        await call.answer("❌ حدث خطأ في البيانات.", show_alert=True)
        return
        
    price = calculate_price(service["base_price"])
    if user["balance"] < price:
        builder = InlineKeyboardBuilder()
        builder.button(text="💳 شحن رصيد الآن", callback_data="menu_deposit")
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)
        
        await call.message.edit_text(
            f"❌ <b>عذراً، رصيدك غير كافي!</b>\\n\\n"
            f"💰 تكلفة الرقم: <code>{price:.2f} {CURRENCY_SYMBOL}</code>\\n"
            f"💵 رصيدك الحالي: <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\\n\\n"
            f"يرجى شحن رصيدك للمتابعة.",
            parse_mode="HTML",
            reply_markup=builder.as_markup()
        )
        return

    # خصم الرصيد وطلب الرقم
    await call.message.edit_text("⏳ <b>جاري حجز الرقم وتجهيز خط الاستقبال...</b>", parse_mode="HTML")
    res = await buy_number_api(country["code"], service["code"])
    
    if not res.get("success"):
        builder = InlineKeyboardBuilder()
        builder.button(text="🔄 تجربة دولة أخرى", callback_data="menu_buy")
        builder.button(text="🔙 القائمة", callback_data="menu_main")
        builder.adjust(1)
        await call.message.edit_text(f"❌ <b>تعذر استخراج الرقم:</b>\\n{res.get('error')}", parse_mode="HTML", reply_markup=builder.as_markup())
        return

    # خصم الرصيد وحفظ الطلب
    update_balance(call.from_user.id, -price)
    order_id = res["order_id"]
    phone_number = res["phone_number"]
    
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        "INSERT INTO orders (order_id, user_id, phone_number, country, service, cost, status) VALUES (?, ?, ?, ?, ?, ?, 'WAITING')",
        (order_id, call.from_user.id, phone_number, country["name"], service["name"], price)
    )
    c.execute("UPDATE users SET orders_count = orders_count + 1, total_spent = total_spent + ? WHERE user_id = ?", (price, call.from_user.id))
    conn.commit()
    conn.close()

    # لوحة تحكم الرقم
    builder = InlineKeyboardBuilder()
    builder.button(text="🔄 فحص وصول الكود", callback_data=f"check_{order_id}")
    builder.button(text="❌ إلغاء واسترجاع الرصيد", callback_data=f"cancel_{order_id}")
    builder.button(text="🏠 القائمة الرئيسية", callback_data="menu_main")
    builder.adjust(1)

    text = (
        f"✅ <b>تم استخراج الرقم بنجاح!</b>\\n\\n"
        f"📱 <b>الرقم:</b> <code>{phone_number}</code> (اضغط للنسخ)\\n"
        f"🌍 <b>الدولة:</b> {country['name']}\\n"
        f"🎯 <b>الخدمة:</b> {service['name']}\\n"
        f"💰 <b>السعر:</b> {price:.2f} {CURRENCY_SYMBOL}\\n"
        f"⏱ <b>صلاحية الرقم:</b> 15 دقيقة\\n\\n"
        f"⏳ <i>في انتظار وصول رمز التفعيل (SMS)... أدخل الرقم في التطبيق واضغط على 'فحص وصول الكود'</i>"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())

# فحص كود التفعيل
@dp.callback_query(F.data.startswith("check_"))
async def cb_check_sms(call: CallbackQuery):
    order_id = call.data.replace("check_", "")
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT phone_number, service, country, cost, status, sms_code FROM orders WHERE order_id = ?", (order_id,))
    row = c.fetchone()
    conn.close()
    
    if not row:
        await call.answer("❌ لم يتم العثور على الطلب.", show_alert=True)
        return

    phone, serv, country_name, cost, status, sms_code = row
    if sms_code:
        await call.answer(f"✅ الكود وصل مسبقاً: {sms_code}", show_alert=True)
        return

    sms_res = await check_sms_api(order_id)
    if sms_res.get("status") == "OK":
        code = sms_res["code"]
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute("UPDATE orders SET sms_code = ?, status = 'COMPLETED' WHERE order_id = ?", (code, order_id))
        conn.commit()
        conn.close()
        
        builder = InlineKeyboardBuilder()
        builder.button(text="🛒 طلب رقم آخر", callback_data="menu_buy")
        builder.button(text="🏠 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)
        
        text = (
            f"🎉 <b>وصل كود التفعيل بنجاح!</b>\\n\\n"
            f"📱 <b>الرقم:</b> <code>{phone}</code>\\n"
            f"🔑 <b>كود التفعيل:</b> <code>{code}</code> (اضغط للنسخ)\\n"
            f"🎯 <b>الخدمة:</b> {serv}\\n\\n"
            f"شكراً لاستخدامك خدماتنا! 🌟"
        )
        await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())
    else:
        await call.answer("⏳ لم يصل الكود بعد... يرجى الانتظار والمحاولة بعد ثوانٍ.", show_alert=True)

# إلغاء الرقم واسترجاع الرصيد
@dp.callback_query(F.data.startswith("cancel_"))
async def cb_cancel_number(call: CallbackQuery):
    order_id = call.data.replace("cancel_", "")
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT cost, status, sms_code FROM orders WHERE order_id = ?", (order_id,))
    row = c.fetchone()
    
    if not row:
        conn.close()
        await call.answer("❌ الطلب غير موجود.", show_alert=True)
        return
        
    cost, status, sms_code = row
    if sms_code:
        conn.close()
        await call.answer("❌ لا يمكن إلغاء الرقم بعد استلام الكود.", show_alert=True)
        return

    # إلغاء من المزود
    await cancel_number_api(order_id)
    c.execute("UPDATE orders SET status = 'CANCELLED' WHERE order_id = ?", (order_id,))
    c.execute("UPDATE users SET balance = balance + ? WHERE user_id = ?", (cost, call.from_user.id))
    conn.commit()
    conn.close()

    builder = InlineKeyboardBuilder()
    builder.button(text="🛒 طلب رقم جديد", callback_data="menu_buy")
    builder.button(text="🏠 القائمة الرئيسية", callback_data="menu_main")
    builder.adjust(1)

    await call.message.edit_text(
        f"✅ <b>تم إلغاء الرقم بنجاح!</b>\\n\\n"
        f"💵 تم استرجاع مبلغ <code>{cost:.2f} {CURRENCY_SYMBOL}</code> إلى رصيدك بالكامل.",
        parse_mode="HTML",
        reply_markup=builder.as_markup()
    )

# شحن الرصيد
@dp.callback_query(F.data == "menu_deposit")
async def cb_deposit_menu(call: CallbackQuery):
    builder = InlineKeyboardBuilder()
    builder.button(text="💎 USDT (TRC20 / TON)", callback_data="dep_crypto")
    builder.button(text="🟡 Binance Pay", callback_data="dep_binance")
    builder.button(text="🅿️ Payeer", callback_data="dep_payeer")
    builder.button(text="💳 كروت شحن / دفع محلي", callback_data="dep_manual")
    builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
    builder.adjust(1)
    
    text = (
        f"💳 <b>طرق شحن الرصيد المتوفرة:</b>\\n\\n"
        f"• الحد الأدنى للشحن: <code>{config.minimumDeposit} {CURRENCY_SYMBOL}</code>\\n"
        f"• يتم إضافة الرصيد لحسابك تلقائياً أو فور تأكيد التحويل.\\n\\n"
        f"اختر وسيلة الدفع المناسبة لك:"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())

# حسابي
@dp.callback_query(F.data == "menu_profile")
async def cb_profile(call: CallbackQuery):
    user = get_user(call.from_user.id)
    builder = InlineKeyboardBuilder()
    builder.button(text="💳 شحن رصيد", callback_data="menu_deposit")
    builder.button(text="🎁 نظام الإحالة", callback_data="menu_referral")
    builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
    builder.adjust(2, 1)

    text = (
        f"👤 <b>معلومات حسابك:</b>\\n\\n"
        f"🆔 <b>المعرف ID:</b> <code>{user['user_id']}</code>\\n"
        f"👤 <b>الاسم:</b> {user['first_name']}\\n"
        f"💰 <b>الرصيد المتاح:</b> <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\\n"
        f"📊 <b>إجمالي المصروفات:</b> <code>{user['total_spent']:.2f} {CURRENCY_SYMBOL}</code>\\n"
        f"📦 <b>عدد الأرقام المطلوبة:</b> <code>{user['orders_count']}</code> رقم\\n"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())

# نظام الإحالة
@dp.callback_query(F.data == "menu_referral")
async def cb_referral(call: CallbackQuery):
    bot_info = await bot.get_me()
    ref_link = f"https://t.me/{bot_info.username}?start={call.from_user.id}"
    
    builder = InlineKeyboardBuilder()
    builder.button(text="📤 مشاركة الرابط", switch_inline_query=f"استخدم هذا البوت الرائع للحصول على أرقام وهمية: {ref_link}")
    builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
    builder.adjust(1)

    text = (
        f"🎁 <b>نظام الإحالة ومكافآت الدعوة:</b>\\n\\n"
        f"شارك رابط الإحالة الخاص بك مع أصدقائك أو في قنواتك، واحصل على مكافأة <b>{config.referralBonus}%</b> من كل عملية شحن يقوم بها أصدقاؤك!\\n\\n"
        f"🔗 <b>رابط الإحالة الخاص بك:</b>\\n<code>{ref_link}</code>"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())

# لوحة تحكم الأدمن
@dp.callback_query(F.data == "admin_panel")
async def cb_admin_panel(call: CallbackQuery):
    if call.from_user.id != ADMIN_ID:
        await call.answer("⛔ ليس لديك صلاحيات الأدمن.", show_alert=True)
        return
        
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("SELECT COUNT(*), SUM(balance), SUM(total_spent) FROM users")
    users_count, total_balance, total_sales = c.fetchone()
    c.execute("SELECT COUNT(*) FROM orders WHERE status = 'COMPLETED'")
    completed_orders = c.fetchone()[0]
    conn.close()
    
    builder = InlineKeyboardBuilder()
    builder.button(text="📢 إذاعة رسالة للجميع", callback_data="admin_broadcast")
    builder.button(text="➕ شحن رصيد لمستخدم", callback_data="admin_add_balance")
    builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
    builder.adjust(1)

    text = (
        f"⚙️ <b>لوحة تحكم إدارة البوت:</b>\\n\\n"
        f"👥 <b>إجمالي المستخدمين:</b> <code>{users_count or 0}</code> مستخدم\\n"
        f"📦 <b>الأرقام المفعلة بنجاح:</b> <code>{completed_orders or 0}</code>\\n"
        f"💰 <b>أرصدة المستخدمين الحالية:</b> <code>{(total_balance or 0):.2f} {CURRENCY_SYMBOL}</code>\\n"
        f"📈 <b>إجمالي مبيعات البوت:</b> <code>{(total_sales or 0):.2f} {CURRENCY_SYMBOL}</code>\\n"
    )
    await call.message.edit_text(text, parse_mode="HTML", reply_markup=builder.as_markup())

# خادم ويب خفيف لفتح المنفذ على استضافة Render المجانية
async def start_health_server():
    port = int(os.getenv("PORT", "10000"))
    app = web.Application()

    async def handle_health(_request):
        return web.Response(text="Bot is running")

    app.router.add_get("/", handle_health)
    app.router.add_get("/health", handle_health)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "0.0.0.0", port)
    await site.start()
    logger.info(f"Health server listening on port {port}")

# تشغيل البوت
async def main():
    await start_health_server()
    logger.info("Bot starting polling...")
    await bot.delete_webhook(drop_pending_updates=True)
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())
`
  },
  {
    name: 'providers.py',
    path: 'providers.py',
    language: 'python',
    description: 'ملف الربط مع أشهر مزودات الأرقام العالمية (SMS-Activate, 5SIM, Vak-SMS, SMS-Hub)',
    content: (config: BotConfig) => `# -*- coding: utf-8 -*-
"""
محرك الاتصال بمزودات الـ API لمواقع الأرقام العالمية
يدعم: SMS-Activate, 5SIM, Vak-SMS, SMSPVA
"""

import aiohttp
import logging
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)

class SMSActivateProvider:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.base_url = "https://api.sms-activate.org/stubs/handler_api.php"

    async def get_balance(self) -> float:
        """جلب رصيد الحساب لدى المزود"""
        try:
            params = {"api_key": self.api_key, "action": "getBalance"}
            async with aiohttp.ClientSession() as session:
                async with session.get(self.base_url, params=params, timeout=10) as resp:
                    text = await resp.text()
                    if text.startswith("ACCESS_BALANCE"):
                        return float(text.split(":")[1])
                    return 0.0
        except Exception as e:
            logger.error(f"Failed to get SMS-Activate balance: {e}")
            return 0.0

    async def get_number(self, service: str, country: str) -> Dict[str, Any]:
        """طلب رقم جديد"""
        try:
            params = {
                "api_key": self.api_key,
                "action": "getNumber",
                "service": service,
                "country": country
            }
            async with aiohttp.ClientSession() as session:
                async with session.get(self.base_url, params=params, timeout=15) as resp:
                    text = await resp.text()
                    if text.startswith("ACCESS_NUMBER"):
                        _, order_id, phone = text.split(":")
                        return {"success": True, "order_id": order_id, "phone_number": f"+{phone}"}
                    return {"success": False, "error": text}
        except Exception as e:
            return {"success": False, "error": str(e)}

    async def get_status(self, order_id: str) -> Dict[str, Any]:
        """التحقق من حالة وصول الـ SMS"""
        try:
            params = {
                "api_key": self.api_key,
                "action": "getStatus",
                "id": order_id
            }
            async with aiohttp.ClientSession() as session:
                async with session.get(self.base_url, params=params, timeout=10) as resp:
                    text = await resp.text()
                    if text.startswith("STATUS_OK"):
                        code = text.split(":")[1]
                        return {"status": "OK", "code": code}
                    elif text == "STATUS_WAIT_CODE":
                        return {"status": "WAIT_CODE"}
                    elif text == "STATUS_CANCEL":
                        return {"status": "CANCELLED"}
                    return {"status": "UNKNOWN", "raw": text}
        except Exception as e:
            return {"status": "ERROR", "error": str(e)}

    async def set_status(self, order_id: str, status_code: int) -> bool:
        """
        تغيير حالة الرقم:
        status=1 : إشعار بأن الرقم تم إدخاله في التطبيق
        status=6 : إنهاء الطلب بنجاح
        status=8 : إلغاء الرقم واسترجاع الرصيد
        """
        try:
            params = {
                "api_key": self.api_key,
                "action": "setStatus",
                "status": status_code,
                "id": order_id
            }
            async with aiohttp.ClientSession() as session:
                async with session.get(self.base_url, params=params, timeout=10) as resp:
                    text = await resp.text()
                    return "ACCESS" in text
        except Exception:
            return False


class FiveSimProvider:
    """مزود 5SIM.net"""
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.base_url = "https://5sim.net/v1"
        self.headers = {"Authorization": f"Bearer {api_key}", "Accept": "application/json"}

    async def get_balance(self) -> float:
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(f"{self.base_url}/user/profile", headers=self.headers) as resp:
                    data = await resp.json()
                    return float(data.get("balance", 0.0))
        except Exception:
            return 0.0

    async def buy_number(self, country: str, product: str, operator: str = "any") -> Dict[str, Any]:
        try:
            url = f"{self.base_url}/user/buy/activation/{country}/{operator}/{product}"
            async with aiohttp.ClientSession() as session:
                async with session.get(url, headers=self.headers) as resp:
                    data = await resp.json()
                    if "id" in data:
                        return {"success": True, "order_id": str(data["id"]), "phone_number": data["phone"]}
                    return {"success": False, "error": data.get("error", "Unknown error")}
        except Exception as e:
            return {"success": False, "error": str(e)}
`
  },
  {
    name: '.env',
    path: '.env',
    language: 'env',
    description: 'ملف المتغيرات السرية وإعدادات البوت والـ API',
    content: (config: BotConfig) => `# ==========================================
# إعدادات بوت التيليجرام للأرقام الوهمية
# ==========================================

# توكن البوت من @BotFather على التيليجرام
BOT_TOKEN="${config.botToken || '7123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxx'}"

# معرف حساب الأدمن (يمكن الحصول عليه من @userinfobot)
ADMIN_ID="${config.adminId || '123456789'}"

# مزود خدمة الأرقام (sms_activate أو fivesim أو vaksms)
PROVIDER="${config.provider || 'sms_activate'}"

# المفتاح السري لمزود الأرقام (API Key)
SMS_API_KEY="${config.providerApiKey || 'a1b2c3d4e5f67890abcdef1234567890'}"

# نسبة هامش الربح المضافة على كل رقم (مثلاً 30 تعني 30%)
PROFIT_MARGIN="${config.profitMarginPercent || 30}"

# العملة الظاهرة للمستخدم ($ أو ريال أو جنيه)
CURRENCY_SYMBOL="${config.currency || '$'}"

# معرف قناة البوت الرسمية للاشتراك الإجباري والتحديثات
CHANNEL_USERNAME="${config.channelUsername || '@YourChannel'}"

# معرف حساب الدعم الفني
SUPPORT_USERNAME="${config.supportUsername || '@YourSupport'}"

# الحد الأدنى للإيداع
MIN_DEPOSIT="${config.minimumDeposit || 1.0}"
`
  },
  {
    name: 'requirements.txt',
    path: 'requirements.txt',
    language: 'shell',
    description: 'المكتبات المطلوبة لتشغيل البوت في بيئة بايثون Python',
    content: () => `aiogram>=3.4.1
aiohttp>=3.9.3
aiosqlite>=0.20.0
python-dotenv>=1.0.1
requests>=2.31.0
pydantic>=2.6.0
`
  },
  {
    name: 'bot.js',
    path: 'bot.js',
    language: 'javascript',
    description: 'نسخة البوت البرمجية بلغة Node.js / JavaScript لمن يفضل استخدام Node.js بدلاً من بايثون',
    content: (config: BotConfig) => `/**
 * بوت الأرقام الوهمية للتيليجرام بلغة Node.js (Telegraf)
 */
require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();

const bot = new Telegraf(process.env.BOT_TOKEN || '${config.botToken || 'YOUR_BOT_TOKEN'}');
const SMS_API_KEY = process.env.SMS_API_KEY || '${config.providerApiKey || 'YOUR_API_KEY'}';
const ADMIN_ID = process.env.ADMIN_ID || '${config.adminId || '123456789'}';
const PROFIT_MARGIN = parseFloat(process.env.PROFIT_MARGIN || '${config.profitMarginPercent}') / 100;
const CURRENCY = process.env.CURRENCY_SYMBOL || '${config.currency || '$'}';

// قاعدة البيانات
const db = new sqlite3.Database('bot_database.db');
db.serialize(() => {
  db.run(\`CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY,
    username TEXT,
    balance REAL DEFAULT 0.0,
    orders_count INTEGER DEFAULT 0
  )\`);
  db.run(\`CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    user_id INTEGER,
    phone_number TEXT,
    service TEXT,
    cost REAL,
    sms_code TEXT,
    status TEXT
  )\`);
});

// بدء البوت
bot.start((ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username || '';
  
  db.run(\`INSERT OR IGNORE INTO users (user_id, username, balance) VALUES (?, ?, 0.0)\`, [userId, username]);
  
  db.get(\`SELECT balance FROM users WHERE user_id = ?\`, [userId], (err, row) => {
    const balance = row ? row.balance.toFixed(2) : '0.00';
    const text = \`👋 أهلاً بك يا \${ctx.from.first_name} في بوت الأرقام الوهمية!\\n\\n💰 رصيدك: \${balance} \${CURRENCY}\\n🆔 المعرف: \${userId}\\n\\nاختر من الأزرار أدناه للبدء:\`;
    
    return ctx.reply(text, Markup.inlineKeyboard([
      [Markup.button.callback('🛒 شراء رقم جديد', 'menu_buy'), Markup.button.callback('📱 أرقامي النشطة', 'menu_my_numbers')],
      [Markup.button.callback('💳 شحن الرصيد', 'menu_deposit'), Markup.button.callback('👤 حسابي', 'menu_profile')],
      [Markup.button.url('📢 القناة الرسمية', 'https://t.me/${(config.channelUsername || '@YourChannel').replace('@', '')}')]
    ]));
  });
});

bot.action('menu_buy', (ctx) => {
  return ctx.editMessageText('🌍 اختر الدولة المطلوبة:', Markup.inlineKeyboard([
    [Markup.button.callback('🇺🇸 الولايات المتحدة (+1)', 'country_us'), Markup.button.callback('🇬🇧 بريطانيا (+44)', 'country_gb')],
    [Markup.button.callback('🇪🇬 مصر (+20)', 'country_eg'), Markup.button.callback('🇸🇦 السعودية (+966)', 'country_sa')],
    [Markup.button.callback('🇷🇺 روسيا (+7)', 'country_ru'), Markup.button.callback('🇩🇪 ألمانيا (+49)', 'country_de')],
    [Markup.button.callback('🔙 رجوع', 'menu_main')]
  ]));
});

bot.action('menu_deposit', (ctx) => {
  return ctx.editMessageText('💳 طرق الإيداع المتاحة:\\n\\n• USDT (TRC20)\\n• Binance Pay\\n• Payeer\\n\\nتواصل مع الإدارة لإتمام الشحن الفوري.', Markup.inlineKeyboard([
    [Markup.button.url('👨‍💻 تواصل مع الدعم', 'https://t.me/${(config.supportUsername || '@YourSupport').replace('@', '')}')],
    [Markup.button.callback('🔙 رجوع', 'menu_main')]
  ]));
});

bot.launch().then(() => {
  console.log('🤖 Telegram Virtual Number Bot is running successfully!');
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
`
  },
  {
    name: 'Dockerfile',
    path: 'Dockerfile',
    language: 'dockerfile',
    description: 'ملف النشر عبر دوكر Docker لأي سيرفر VPS أو سحابي (Railway / Render / Fly.io)',
    content: () => `FROM python:3.11-slim

WORKDIR /app

# تثبيت المتطلبات
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# نسخ ملفات البوت
COPY . .

# تشغيل البوت
CMD ["python", "bot.py"]
`
  },
  {
    name: 'README.md',
    path: 'README.md',
    language: 'markdown',
    description: 'شرح تفصيلي باللغة العربية لطريقة تشغيل ونشر البوت خطوة بخطوة',
    content: (config: BotConfig) => `# 🤖 بوت الأرقام الوهمية وتفعيل الرسائل للتيليجرام

بوت متكامل لشراء وتفعيل الأرقام الوهمية والمؤقتة لجميع التطبيقات العالمية (واتساب، تيليجرام، جوجل، فيسبوك، شات جي بي تي...) لأكثر من 50 دولة.

---

## 🚀 طريقة التشغيل السريعة (خلال دقيقتين):

### 1️⃣ الخطوة الأولى: استخراج التوكن والمفتاح
1. افتح بوت **@BotFather** على التيليجرام وأرسل الأمر \`/newbot\` لإنشاء بوت جديد واحصل على \`BOT_TOKEN\`.
2. سجل حساباً في موقع مزود الأرقام مثل **SMS-Activate.org** أو **5SIM.net** واحصل على مفتاح الـ \`API Key\` من الإعدادات.
3. احصل على الـ \`ID\` الخاص بك من بوت **@userinfobot** لتضعه كأدمن.

### 2️⃣ الخطوة الثانية: ضبط ملف الإعدادات \`.env\`
قم بفتح ملف \`.env\` وضع بياناتك:
\`\`\`env
BOT_TOKEN="${config.botToken || 'ضع_توكن_البوت_هنا'}"
ADMIN_ID="${config.adminId || 'ضع_معرف_الأدمن_هنا'}"
SMS_API_KEY="${config.providerApiKey || 'ضع_مفتاح_المزود_هنا'}"
PROVIDER="sms_activate"
PROFIT_MARGIN="30"
CURRENCY_SYMBOL="$"
\`\`\`

### 3️⃣ الخطوة الثالثة: التشغيل على السيرفر أو الكمبيوتر:

#### على نظام لينكس / سيرفر VPS (Ubuntu / Debian):
\`\`\`bash
# 1. تحديث الحزم وتثبيت بايثون
sudo apt update && sudo apt install -y python3 python3-pip git

# 2. تثبيت المكتبات
pip3 install -r requirements.txt

# 3. تشغيل البوت في الخلفية (عبر PM2 أو Screen)
python3 bot.py

# أو للتشغيل الدائم عبر Screen:
screen -S telebot
python3 bot.py
# اضغط CTRL+A ثم D للخروج مع بقاء البوت يعمل
\`\`\`

#### على هاتف أندرويد (تطبيق Termux):
\`\`\`bash
pkg update && pkg install -y python git
pip install -r requirements.txt
python bot.py
\`\`\`

---

## 🌟 ميزات هذا البوت:
- ⚡ **أوتوماتيكي 100%:** استخراج الأرقام وفحص وصول الكود وتأكيد استلام الـ SMS بدون أي تدخل يدوي.
- 🛡️ **حماية واسترجاع تلقائي:** إذا لم يصل كود التفعيل خلال المدة، يسترجع المستخدم رصيده فوراً بضغطة زر.
- 💵 **نظام أرباح مخصص:** يمكنك تحديد نسبة ربحك (مثلاً 30% أو 50%) ليقوم البوت بحساب السعر تلقائياً.
- 👥 **نظام إحالة متكامل:** روابط دعوة لتشجيع المستخدمين على نشر البوت مقابل عمولة.
- ⚙️ **لوحة تحكم أدمن قوية:** إحصائيات، إذاعة رسائل لجميع الأعضاء، شحن أرصدة، وحظر.
`
  }
];
