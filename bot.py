# -*- coding: utf-8 -*-
"""
بوت التيليجرام للأرقام الوهمية وتفعيل الرسائل النصية (Aiogram 3.x)
جاهز للتشغيل المباشر على Render و VPS والمحلي.
"""

import asyncio
import logging
import os
import random
import sqlite3
from typing import Optional

import aiohttp
from aiohttp import web
from aiogram import Bot, Dispatcher, F
from aiogram.filters import CommandStart, Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import CallbackQuery, InlineKeyboardButton, Message
from aiogram.utils.keyboard import InlineKeyboardBuilder
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


def _safe_int(val: Optional[str], default: int = 0) -> int:
    try:
        return int((val or "").strip())
    except ValueError:
        return default


def _safe_float(val: Optional[str], default: float = 0.0) -> float:
    try:
        return float((val or "").strip())
    except ValueError:
        return default


BOT_TOKEN = (os.getenv("BOT_TOKEN") or "").strip()
ADMIN_ID = _safe_int(os.getenv("ADMIN_ID"), 0)
SMS_API_KEY = (os.getenv("SMS_API_KEY") or "").strip()
PROVIDER = (os.getenv("PROVIDER") or "sms_activate").strip()
PROFIT_MARGIN = _safe_float(os.getenv("PROFIT_MARGIN"), 30.0) / 100.0
FIXED_MARGIN_USD = _safe_float(os.getenv("FIXED_MARGIN_USD"), 0.05)
CHANNEL_USERNAME = (os.getenv("CHANNEL_USERNAME") or "@VirtualNumsNews").strip()
SUPPORT_USERNAME = (os.getenv("SUPPORT_USERNAME") or "@VirtualNumsSupport").strip()
CURRENCY_SYMBOL = (os.getenv("CURRENCY_SYMBOL") or "$").strip()
MIN_DEPOSIT = _safe_float(os.getenv("MIN_DEPOSIT"), 1.0)
REFERRAL_BONUS = _safe_float(os.getenv("REFERRAL_BONUS"), 10.0)

DB_FILE = "bot_database.db"


class AdminStates(StatesGroup):
    waiting_broadcast = State()
    waiting_add_balance = State()


def init_db() -> None:
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        """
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
        """
    )
    c.execute(
        """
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
        """
    )
    conn.commit()
    conn.close()


init_db()


def get_user(
    user_id: int,
    username: str = "",
    first_name: str = "",
    ref_id: Optional[int] = None,
):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute(
        "SELECT user_id, username, first_name, balance, total_spent, orders_count, is_banned FROM users WHERE user_id = ?",
        (user_id,),
    )
    row = c.fetchone()
    if not row:
        c.execute(
            "INSERT INTO users (user_id, username, first_name, balance, referred_by) VALUES (?, ?, ?, 0.0, ?)",
            (user_id, username, first_name, ref_id),
        )
        conn.commit()
        c.execute(
            "SELECT user_id, username, first_name, balance, total_spent, orders_count, is_banned FROM users WHERE user_id = ?",
            (user_id,),
        )
        row = c.fetchone()
    conn.close()
    return {
        "user_id": row[0],
        "username": row[1],
        "first_name": row[2],
        "balance": row[3],
        "total_spent": row[4],
        "orders_count": row[5],
        "is_banned": bool(row[6]),
    }


def update_balance(user_id: int, amount: float) -> None:
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("UPDATE users SET balance = balance + ? WHERE user_id = ?", (amount, user_id))
    conn.commit()
    conn.close()


COUNTRIES_DICT = {
    "us": {"name": "🇺🇸 الولايات المتحدة", "code": "187", "dial": "+1"},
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
    return round(base_price * (1.0 + PROFIT_MARGIN) + FIXED_MARGIN_USD, 2)


async def buy_number_api(country_id: str, country_code: str, service_code: str):
    if not SMS_API_KEY or SMS_API_KEY.startswith("YOUR_"):
        sim_id = str(random.randint(100000000, 999999999))
        dial = COUNTRIES_DICT.get(country_id, {}).get("dial", "+1")
        sim_num = dial + str(random.randint(2000000000, 9999999999))
        return {"success": True, "order_id": sim_id, "phone_number": sim_num}

    try:
        url = (
            f"https://api.sms-activate.org/stubs/handler_api.php"
            f"?api_key={SMS_API_KEY}&action=getNumber&service={service_code}&country={country_code}"
        )
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=15)) as resp:
                text = await resp.text()
                if text.startswith("ACCESS_NUMBER"):
                    parts = text.split(":")
                    return {"success": True, "order_id": parts[1], "phone_number": "+" + parts[2]}
                if "NO_NUMBERS" in text:
                    return {"success": False, "error": "لا توجد أرقام متوفرة لهذه الخدمة حالياً، جرب دولة أخرى."}
                if "NO_BALANCE" in text:
                    return {"success": False, "error": "رصيد حساب المزود غير كافٍ."}
                return {"success": False, "error": f"رد المزود: {text}"}
    except Exception as exc:
        logger.error("Error calling SMS API: %s", exc)
        return {"success": False, "error": "تعذر الاتصال بمزود الأرقام، حاول مرة أخرى."}


async def check_sms_api(order_id: str):
    if not SMS_API_KEY or SMS_API_KEY.startswith("YOUR_"):
        return {"status": "WAIT_CODE"}
    try:
        url = (
            f"https://api.sms-activate.org/stubs/handler_api.php"
            f"?api_key={SMS_API_KEY}&action=getStatus&id={order_id}"
        )
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                text = await resp.text()
                if text.startswith("STATUS_OK"):
                    return {"status": "OK", "code": text.split(":")[1]}
                if text == "STATUS_WAIT_CODE":
                    return {"status": "WAIT_CODE"}
                if text == "STATUS_CANCEL":
                    return {"status": "CANCELLED"}
                return {"status": "UNKNOWN", "raw": text}
    except Exception as exc:
        logger.error("Error checking SMS: %s", exc)
        return {"status": "ERROR"}


async def cancel_number_api(order_id: str) -> bool:
    if not SMS_API_KEY or SMS_API_KEY.startswith("YOUR_"):
        return True
    try:
        url = (
            f"https://api.sms-activate.org/stubs/handler_api.php"
            f"?api_key={SMS_API_KEY}&action=setStatus&status=8&id={order_id}"
        )
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                text = await resp.text()
                return "ACCESS_CANCEL" in text
    except Exception:
        return False


def main_menu_keyboard(is_admin: bool = False):
    builder = InlineKeyboardBuilder()
    builder.row(
        InlineKeyboardButton(text="🛒 شراء رقم جديد", callback_data="menu_buy"),
        InlineKeyboardButton(text="📱 أرقامي النشطة", callback_data="menu_my_numbers"),
    )
    builder.row(
        InlineKeyboardButton(text="💳 شحن الرصيد", callback_data="menu_deposit"),
        InlineKeyboardButton(text="👤 حسابي", callback_data="menu_profile"),
    )
    builder.row(
        InlineKeyboardButton(
            text="📢 قناة البوت",
            url=f"https://t.me/{CHANNEL_USERNAME.replace('@', '')}",
        ),
        InlineKeyboardButton(
            text="👨‍💻 الدعم الفني",
            url=f"https://t.me/{SUPPORT_USERNAME.replace('@', '')}",
        ),
    )
    builder.row(
        InlineKeyboardButton(text="🎁 رابط الإحالة", callback_data="menu_referral"),
        InlineKeyboardButton(text="❓ طريقة الاستخدام", callback_data="menu_help"),
    )
    if is_admin:
        builder.row(
            InlineKeyboardButton(text="⚙️ لوحة تحكم الأدمن", callback_data="admin_panel")
        )
    return builder.as_markup()


def register_handlers(dp: Dispatcher, bot: Bot) -> None:
    @dp.message(CommandStart())
    async def cmd_start(message: Message):
        user_id = message.from_user.id
        username = message.from_user.username or ""
        first_name = message.from_user.first_name or "المستخدم"

        ref_id = None
        args = (message.text or "").split()
        if len(args) > 1 and args[1].isdigit():
            ref_id = int(args[1])
            if ref_id == user_id:
                ref_id = None

        user = get_user(user_id, username, first_name, ref_id)
        if user["is_banned"]:
            await message.answer("❌ عذراً، تم حظر حسابك من استخدام هذا البوت.")
            return

        welcome_text = (
            f"👋 أهلاً بك يا <b>{first_name}</b> في بوت الأرقام الوهمية!\n\n"
            f"📱 اطلب أرقاماً مؤقتة لتفعيل حساباتك بسهولة.\n\n"
            f"💰 <b>رصيدك الحالي:</b> <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\n"
            f"🆔 <b>معرف حسابك:</b> <code>{user_id}</code>\n\n"
            f"👇 اختر من القائمة أدناه:"
        )
        await message.answer(
            welcome_text,
            parse_mode="HTML",
            reply_markup=main_menu_keyboard(ADMIN_ID != 0 and user_id == ADMIN_ID),
        )

    @dp.message(Command("admin"))
    async def cmd_admin(message: Message):
        if ADMIN_ID == 0 or message.from_user.id != ADMIN_ID:
            await message.answer("⛔ هذا الأمر مخصص للأدمن فقط.")
            return
        builder = InlineKeyboardBuilder()
        builder.button(text="⚙️ فتح لوحة الأدمن", callback_data="admin_panel")
        await message.answer("لوحة الإدارة:", reply_markup=builder.as_markup())

    @dp.callback_query(F.data == "menu_main")
    async def cb_main_menu(call: CallbackQuery):
        user = get_user(call.from_user.id)
        text = (
            f"🏠 <b>القائمة الرئيسية</b>\n\n"
            f"💰 <b>رصيدك:</b> <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\n"
            f"🆔 <b>معرفك:</b> <code>{call.from_user.id}</code>\n\n"
            f"اختر الخدمة المطلوبة:"
        )
        await call.message.edit_text(
            text,
            parse_mode="HTML",
            reply_markup=main_menu_keyboard(ADMIN_ID != 0 and call.from_user.id == ADMIN_ID),
        )

    @dp.callback_query(F.data == "menu_buy")
    async def cb_buy_country(call: CallbackQuery):
        builder = InlineKeyboardBuilder()
        for cid, cdata in COUNTRIES_DICT.items():
            builder.button(text=cdata["name"], callback_data=f"sel_c_{cid}")
        builder.adjust(2)
        builder.row(InlineKeyboardButton(text="🔙 القائمة الرئيسية", callback_data="menu_main"))

        await call.message.edit_text(
            "🌍 <b>الخطوة 1: اختر الدولة المطلوبة:</b>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data.startswith("sel_c_"))
    async def cb_select_service(call: CallbackQuery):
        country_id = call.data.replace("sel_c_", "")
        country = COUNTRIES_DICT.get(country_id, {"name": "دولة غير محددة"})

        builder = InlineKeyboardBuilder()
        for sid, sdata in SERVICES_DICT.items():
            price = calculate_price(sdata["base_price"])
            builder.button(
                text=f"{sdata['name']} ({price:.2f} {CURRENCY_SYMBOL})",
                callback_data=f"buy_{country_id}_{sid}",
            )
        builder.adjust(1)
        builder.row(InlineKeyboardButton(text="🔙 اختيار دولة أخرى", callback_data="menu_buy"))

        await call.message.edit_text(
            f"📍 الدولة: <b>{country['name']}</b>\n\n📱 <b>الخطوة 2: اختر التطبيق أو الخدمة:</b>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data.startswith("buy_"))
    async def cb_confirm_buy(call: CallbackQuery):
        parts = call.data.split("_")
        country_id, service_id = parts[1], parts[2]
        user = get_user(call.from_user.id)
        country = COUNTRIES_DICT.get(country_id)
        service = SERVICES_DICT.get(service_id)

        if not country or not service:
            await call.answer("❌ بيانات غير صالحة.", show_alert=True)
            return

        price = calculate_price(service["base_price"])
        if user["balance"] < price:
            builder = InlineKeyboardBuilder()
            builder.button(text="💳 شحن رصيد الآن", callback_data="menu_deposit")
            builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
            builder.adjust(1)
            await call.message.edit_text(
                f"❌ <b>رصيدك غير كافٍ!</b>\n\n"
                f"💰 السعر: <code>{price:.2f} {CURRENCY_SYMBOL}</code>\n"
                f"💵 رصيدك: <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>",
                parse_mode="HTML",
                reply_markup=builder.as_markup(),
            )
            return

        await call.message.edit_text("⏳ <b>جاري حجز الرقم...</b>", parse_mode="HTML")
        res = await buy_number_api(country_id, country["code"], service["code"])
        if not res.get("success"):
            builder = InlineKeyboardBuilder()
            builder.button(text="🔄 تجربة دولة أخرى", callback_data="menu_buy")
            builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
            builder.adjust(1)
            await call.message.edit_text(
                f"❌ <b>تعذر استخراج الرقم:</b>\n{res.get('error')}",
                parse_mode="HTML",
                reply_markup=builder.as_markup(),
            )
            return

        update_balance(call.from_user.id, -price)
        order_id = res["order_id"]
        phone_number = res["phone_number"]

        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute(
            "INSERT INTO orders (order_id, user_id, phone_number, country, service, cost, status) VALUES (?, ?, ?, ?, ?, ?, 'WAITING')",
            (order_id, call.from_user.id, phone_number, country["name"], service["name"], price),
        )
        c.execute(
            "UPDATE users SET orders_count = orders_count + 1, total_spent = total_spent + ? WHERE user_id = ?",
            (price, call.from_user.id),
        )
        conn.commit()
        conn.close()

        builder = InlineKeyboardBuilder()
        builder.button(text="🔄 فحص وصول الكود", callback_data=f"check_{order_id}")
        builder.button(text="❌ إلغاء واسترجاع الرصيد", callback_data=f"cancel_{order_id}")
        builder.button(text="🏠 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)

        await call.message.edit_text(
            f"✅ <b>تم استخراج الرقم بنجاح!</b>\n\n"
            f"📱 <b>الرقم:</b> <code>{phone_number}</code>\n"
            f"🌍 <b>الدولة:</b> {country['name']}\n"
            f"🎯 <b>الخدمة:</b> {service['name']}\n"
            f"💰 <b>السعر:</b> {price:.2f} {CURRENCY_SYMBOL}\n\n"
            f"⏳ أدخل الرقم في التطبيق ثم اضغط <b>فحص وصول الكود</b>.",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data.startswith("check_"))
    async def cb_check_sms(call: CallbackQuery):
        order_id = call.data.replace("check_", "")
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute(
            "SELECT phone_number, service, sms_code FROM orders WHERE order_id = ?",
            (order_id,),
        )
        row = c.fetchone()
        conn.close()

        if not row:
            await call.answer("❌ لم يتم العثور على الطلب.", show_alert=True)
            return

        phone, serv, sms_code = row
        if sms_code:
            await call.answer(f"✅ الكود: {sms_code}", show_alert=True)
            return

        sms_res = await check_sms_api(order_id)
        if sms_res.get("status") == "OK":
            code = sms_res["code"]
            conn = sqlite3.connect(DB_FILE)
            c = conn.cursor()
            c.execute(
                "UPDATE orders SET sms_code = ?, status = 'COMPLETED' WHERE order_id = ?",
                (code, order_id),
            )
            conn.commit()
            conn.close()

            builder = InlineKeyboardBuilder()
            builder.button(text="🛒 طلب رقم آخر", callback_data="menu_buy")
            builder.button(text="🏠 القائمة الرئيسية", callback_data="menu_main")
            builder.adjust(1)

            await call.message.edit_text(
                f"🎉 <b>وصل كود التفعيل!</b>\n\n"
                f"📱 <b>الرقم:</b> <code>{phone}</code>\n"
                f"🔑 <b>الكود:</b> <code>{code}</code>\n"
                f"🎯 <b>الخدمة:</b> {serv}",
                parse_mode="HTML",
                reply_markup=builder.as_markup(),
            )
        else:
            await call.answer("⏳ لم يصل الكود بعد... انتظر قليلاً ثم أعد الفحص.", show_alert=True)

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
        if sms_code or status != "WAITING":
            conn.close()
            await call.answer("❌ لا يمكن إلغاء هذا الطلب.", show_alert=True)
            return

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
            f"✅ <b>تم إلغاء الرقم واسترجاع الرصيد:</b> <code>{cost:.2f} {CURRENCY_SYMBOL}</code>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data == "menu_my_numbers")
    async def cb_my_numbers(call: CallbackQuery):
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute(
            "SELECT order_id, phone_number, service, status FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 5",
            (call.from_user.id,),
        )
        rows = c.fetchall()
        conn.close()

        builder = InlineKeyboardBuilder()
        if not rows:
            builder.button(text="🛒 شراء رقم الآن", callback_data="menu_buy")
            builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
            builder.adjust(1)
            await call.message.edit_text(
                "ℹ️ ليس لديك أي طلبات سابقة أو نشطة حالياً.",
                reply_markup=builder.as_markup(),
            )
            return

        lines = ["📱 <b>آخر أرقامك المطلوبة:</b>\n"]
        for oid, phone, serv, st in rows:
            lines.append(f"• <code>{phone}</code> — {serv} ({st})")
            if st == "WAITING":
                builder.button(text=f"🔄 فحص {phone}", callback_data=f"check_{oid}")
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)
        await call.message.edit_text("\n".join(lines), parse_mode="HTML", reply_markup=builder.as_markup())

    @dp.callback_query(F.data == "menu_deposit")
    async def cb_deposit_menu(call: CallbackQuery):
        builder = InlineKeyboardBuilder()
        builder.button(text="💎 USDT (TRC20 / TON)", callback_data="dep_crypto")
        builder.button(text="🟡 Binance Pay", callback_data="dep_binance")
        builder.button(text="🅿️ Payeer", callback_data="dep_payeer")
        builder.button(text="💳 دفع يدوي / تواصل مع الدعم", callback_data="dep_manual")
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)

        await call.message.edit_text(
            f"💳 <b>طرق شحن الرصيد:</b>\n\nالحد الأدنى: <code>{MIN_DEPOSIT:.2f} {CURRENCY_SYMBOL}</code>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data.startswith("dep_"))
    async def cb_deposit_method(call: CallbackQuery):
        builder = InlineKeyboardBuilder()
        builder.button(
            text="👨‍💻 إرسال إيصال التحويل للدعم",
            url=f"https://t.me/{SUPPORT_USERNAME.replace('@', '')}",
        )
        builder.button(text="🔙 رجوع لطرق الدفع", callback_data="menu_deposit")
        builder.adjust(1)

        await call.message.edit_text(
            f"💳 لشحن رصيدك، تواصل مع الدعم الفني {SUPPORT_USERNAME} وأرسل له معرف حسابك:\n"
            f"🆔 <code>{call.from_user.id}</code>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data == "menu_profile")
    async def cb_profile(call: CallbackQuery):
        user = get_user(call.from_user.id)
        builder = InlineKeyboardBuilder()
        builder.button(text="💳 شحن رصيد", callback_data="menu_deposit")
        builder.button(text="🎁 نظام الإحالة", callback_data="menu_referral")
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(2, 1)

        await call.message.edit_text(
            f"👤 <b>حسابك:</b>\n\n"
            f"🆔 <b>المعرف:</b> <code>{user['user_id']}</code>\n"
            f"💰 <b>الرصيد:</b> <code>{user['balance']:.2f} {CURRENCY_SYMBOL}</code>\n"
            f"📊 <b>المصروفات:</b> <code>{user['total_spent']:.2f} {CURRENCY_SYMBOL}</code>\n"
            f"📦 <b>الطلبات:</b> <code>{user['orders_count']}</code>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data == "menu_referral")
    async def cb_referral(call: CallbackQuery):
        bot_info = await bot.get_me()
        ref_link = f"https://t.me/{bot_info.username}?start={call.from_user.id}"
        builder = InlineKeyboardBuilder()
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        await call.message.edit_text(
            f"🎁 <b>نظام الإحالة:</b>\n\n"
            f"تحصل على <b>{REFERRAL_BONUS:.0f}%</b> من شحن أصدقائك عبر رابطك:\n"
            f"<code>{ref_link}</code>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data == "menu_help")
    async def cb_help(call: CallbackQuery):
        builder = InlineKeyboardBuilder()
        builder.button(text="🛒 شراء رقم جديد", callback_data="menu_buy")
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)
        await call.message.edit_text(
            "❓ <b>طريقة الاستخدام:</b>\n\n"
            "1. اشحن رصيدك.\n"
            "2. اختر شراء رقم جديد ثم الدولة والتطبيق.\n"
            "3. انسخ الرقم وأدخله في التطبيق ثم اضغط فحص وصول الكود.",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data == "admin_panel")
    async def cb_admin_panel(call: CallbackQuery):
        if ADMIN_ID == 0 or call.from_user.id != ADMIN_ID:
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
        builder.button(text="📢 إذاعة للجميع", callback_data="admin_broadcast")
        builder.button(text="➕ شحن رصيد لمستخدم", callback_data="admin_add_balance")
        builder.button(text="🔙 القائمة الرئيسية", callback_data="menu_main")
        builder.adjust(1)

        await call.message.edit_text(
            f"⚙️ <b>لوحة تحكم الأدمن:</b>\n\n"
            f"👥 المستخدمون: <code>{users_count or 0}</code>\n"
            f"📦 الطلبات المكتملة: <code>{completed_orders or 0}</code>\n"
            f"💰 إجمالي الأرصدة: <code>{(total_balance or 0):.2f} {CURRENCY_SYMBOL}</code>\n"
            f"📈 إجمالي المبيعات: <code>{(total_sales or 0):.2f} {CURRENCY_SYMBOL}</code>",
            parse_mode="HTML",
            reply_markup=builder.as_markup(),
        )

    @dp.callback_query(F.data == "admin_broadcast")
    async def cb_admin_broadcast(call: CallbackQuery, state: FSMContext):
        if ADMIN_ID == 0 or call.from_user.id != ADMIN_ID:
            await call.answer("⛔ غير مصرح.", show_alert=True)
            return
        await state.set_state(AdminStates.waiting_broadcast)
        await call.message.answer("📢 أرسل الآن نص الرسالة التي تريد إذاعتها لجميع المستخدمين:")

    @dp.message(AdminStates.waiting_broadcast)
    async def msg_admin_broadcast(message: Message, state: FSMContext):
        if message.from_user.id != ADMIN_ID:
            return
        await state.clear()
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute("SELECT user_id FROM users WHERE is_banned = 0")
        user_ids = [row[0] for row in c.fetchall()]
        conn.close()

        sent = 0
        for uid in user_ids:
            try:
                await bot.send_message(uid, message.text or "")
                sent += 1
            except Exception:
                pass
        await message.answer(f"✅ تم إرسال الإذاعة إلى {sent} مستخدم.")

    @dp.callback_query(F.data == "admin_add_balance")
    async def cb_admin_add_balance(call: CallbackQuery, state: FSMContext):
        if ADMIN_ID == 0 or call.from_user.id != ADMIN_ID:
            await call.answer("⛔ غير مصرح.", show_alert=True)
            return
        await state.set_state(AdminStates.waiting_add_balance)
        await call.message.answer("➕ أرسل معرف المستخدم والمبلغ مفصولين بمسافة، مثال:\n<code>123456789 5</code>", parse_mode="HTML")

    @dp.message(AdminStates.waiting_add_balance)
    async def msg_admin_add_balance(message: Message, state: FSMContext):
        if message.from_user.id != ADMIN_ID:
            return
        await state.clear()
        parts = (message.text or "").strip().split()
        if len(parts) != 2 or not parts[0].isdigit():
            await message.answer("❌ الصيغة غير صحيحة. اكتب: <code>USER_ID AMOUNT</code>", parse_mode="HTML")
            return
        target_id = int(parts[0])
        amount = _safe_float(parts[1], 0.0)
        if amount <= 0:
            await message.answer("❌ يجب أن يكون المبلغ أكبر من صفر.")
            return
        get_user(target_id)
        update_balance(target_id, amount)
        await message.answer(f"✅ تمت إضافة <code>{amount:.2f} {CURRENCY_SYMBOL}</code> للمستخدم <code>{target_id}</code>.", parse_mode="HTML")


async def start_health_server() -> None:
    port = int(os.getenv("PORT", "10000"))
    app = web.Application()

    async def handle_health(_request):
        status = "running" if (BOT_TOKEN and ":" in BOT_TOKEN and "xxxx" not in BOT_TOKEN) else "waiting_for_bot_token"
        return web.json_response({"status": status})

    app.router.add_get("/", handle_health)
    app.router.add_get("/health", handle_health)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "0.0.0.0", port)
    await site.start()
    logger.info("HTTP health server listening on port %s", port)


async def main() -> None:
    await start_health_server()

    if not BOT_TOKEN or ":" not in BOT_TOKEN or "xxxx" in BOT_TOKEN or BOT_TOKEN.startswith("YOUR_"):
        logger.error("BOT_TOKEN is missing or placeholder. Set BOT_TOKEN in Render Environment Variables and redeploy.")
        await asyncio.Event().wait()
        return

    bot = Bot(token=BOT_TOKEN)
    dp = Dispatcher(storage=MemoryStorage())
    register_handlers(dp, bot)

    logger.info("Telegram bot polling started...")
    await bot.delete_webhook(drop_pending_updates=True)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
