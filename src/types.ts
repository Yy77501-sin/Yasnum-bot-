export type BotLanguage = 'python_aiogram' | 'python_telebot' | 'nodejs_telegraf';

export interface BotConfig {
  botToken: string;
  adminId: string;
  provider: 'sms_activate' | 'fivesim' | 'vaksms' | 'smshub' | 'custom';
  providerApiKey: string;
  profitMarginPercent: number;
  fixedMarginUsd: number;
  currency: string;
  usdToLocalRate: number;
  defaultCountry: string;
  channelUsername: string;
  supportUsername: string;
  minimumDeposit: number;
  enableReferrals: boolean;
  referralBonus: number;
}

export interface CountryItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  flag: string;
  dialCode: string;
  popular?: boolean;
}

export interface ServiceItem {
  id: string;
  code: string;
  name: string;
  nameAr: string;
  icon: string;
  basePrice: number;
  category: 'social' | 'messaging' | 'ai' | 'finance' | 'other';
}

export interface ActiveVirtualNumber {
  orderId: string;
  phoneNumber: string;
  country: CountryItem;
  service: ServiceItem;
  cost: number;
  status: 'WAITING_SMS' | 'SMS_RECEIVED' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED';
  smsCode: string | null;
  fullMessage: string | null;
  createdAt: number;
  expiresAt: number;
}

export interface TelegramChatUser {
  id: number;
  username: string;
  firstName: string;
  balance: number;
  spent: number;
  ordersCount: number;
  referralsCount: number;
  isAdmin: boolean;
}

export interface TelegramMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  replyMarkup?: {
    inlineKeyboard?: Array<Array<{ text: string; callbackData: string; url?: string }>>;
    keyboard?: Array<Array<{ text: string }>>;
    resizeKeyboard?: boolean;
  };
  specialPayload?: {
    type: 'number_active';
    data: ActiveVirtualNumber;
  } | {
    type: 'invoice';
    amount: number;
  };
}

export interface CodeFile {
  name: string;
  path: string;
  language: 'python' | 'javascript' | 'typescript' | 'json' | 'shell' | 'env' | 'dockerfile' | 'markdown';
  description: string;
  content: (config: BotConfig) => string;
}

export interface OrderRecord {
  id: string;
  phoneNumber: string;
  countryName: string;
  countryFlag: string;
  serviceName: string;
  cost: number;
  status: ActiveVirtualNumber['status'];
  smsCode: string | null;
  createdAt: number;
}

