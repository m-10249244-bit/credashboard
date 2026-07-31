import { Customer, InstallmentPlan, AuditLog } from '../types';

const API_BASE = '/api';

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${path} failed (${res.status}): ${text}`);
  }
  return res.json() as Promise<T>;
}

// ── Company Config ────────────────────────────────────────────────────────────
export interface DBCompanyConfig {
  name: string;
  logoUrl: string;
  phoneNumber?: string;
  terms?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  qrType?: 'duitnow' | 'tng';
  qrMerchantName?: string;
  qrImageUrl?: string;
  showWatermark?: boolean;
  stampColor?: 'red' | 'indigo' | 'slate';
  showBankDetails?: boolean;
  showQrCode?: boolean;
}

export async function fetchCompanyConfigFromDB(): Promise<DBCompanyConfig | null> {
  try {
    const row = await apiFetch<any>('/company-config');
    if (!row) return null;
    return {
      name: row.name,
      logoUrl: row.logo_url,
      phoneNumber: row.phone_number,
      terms: row.terms,
      bankName: row.bank_name,
      bankAccountName: row.bank_account_name,
      bankAccountNumber: row.bank_account_number,
      qrType: row.qr_type,
      qrMerchantName: row.qr_merchant_name,
      qrImageUrl: row.qr_image_url,
      showWatermark: row.show_watermark ?? true,
      stampColor: row.stamp_color ?? 'red',
      showBankDetails: row.show_bank_details ?? false,
      showQrCode: row.show_qr_code ?? true,
    };
  } catch (err) {
    console.error('fetchCompanyConfigFromDB:', err);
    return null;
  }
}

export async function saveCompanyConfigToDB(config: DBCompanyConfig): Promise<void> {
  await apiFetch('/company-config', {
    method: 'PUT',
    body: JSON.stringify({
      name: config.name,
      logo_url: config.logoUrl,
      phone_number: config.phoneNumber,
      terms: config.terms,
      bank_name: config.bankName,
      bank_account_name: config.bankAccountName,
      bank_account_number: config.bankAccountNumber,
      qr_type: config.qrType,
      qr_merchant_name: config.qrMerchantName,
      qr_image_url: config.qrImageUrl,
      show_watermark: config.showWatermark,
      stamp_color: config.stampColor,
      show_bank_details: config.showBankDetails,
      show_qr_code: config.showQrCode,
    }),
  });
}

// ── Customers ────────────────────────────────────────────────────────────────
export async function fetchCustomersFromDB(): Promise<Customer[]> {
  try {
    return await apiFetch<Customer[]>('/customers');
  } catch (err) {
    console.error('fetchCustomersFromDB:', err);
    return [];
  }
}

export async function saveCustomerToDB(customer: Customer): Promise<void> {
  await apiFetch('/customers', {
    method: 'POST',
    body: JSON.stringify(customer),
  });
}

export async function deleteCustomerFromDB(customerId: string): Promise<void> {
  await apiFetch(`/customers/${customerId}`, { method: 'DELETE' });
}

// ── Installment Plans ────────────────────────────────────────────────────────
export async function fetchPlansFromDB(): Promise<InstallmentPlan[]> {
  try {
    return await apiFetch<InstallmentPlan[]>('/plans');
  } catch (err) {
    console.error('fetchPlansFromDB:', err);
    return [];
  }
}

export async function savePlanToDB(plan: InstallmentPlan): Promise<void> {
  await apiFetch('/plans', {
    method: 'POST',
    body: JSON.stringify(plan),
  });
}

export async function deletePlanFromDB(planId: string): Promise<void> {
  await apiFetch(`/plans/${planId}`, { method: 'DELETE' });
}

// ── Audit Logs ───────────────────────────────────────────────────────────────
export async function fetchLogsFromDB(): Promise<AuditLog[]> {
  try {
    return await apiFetch<AuditLog[]>('/logs');
  } catch (err) {
    console.error('fetchLogsFromDB:', err);
    return [];
  }
}

export async function saveLogToDB(log: AuditLog): Promise<void> {
  await apiFetch('/logs', {
    method: 'POST',
    body: JSON.stringify(log),
  });
}

// ── Google Sheets (kept for compatibility) ────────────────────────────────────
let cachedAccessToken: string | null = null;

export const getCachedAccessToken = () => cachedAccessToken;
export const setCachedAccessToken = (token: string | null) => { cachedAccessToken = token; };

export async function appendLogToGoogleSheets(log: AuditLog): Promise<void> {
  if (!cachedAccessToken) return;
  try {
    const spreadsheetId = '1Lk4-23rlanQNaRjkPsDZVPHlDRib8cSkI1Z_zJ71qzM';
    const range = 'Sheet1!A:E';
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cachedAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [[log.timestamp, log.userEmail, log.userRole, log.action, log.details]],
      }),
    });
    if (!response.ok) console.error('GSheets append failed:', await response.text());
    else console.log('Log synced to Google Sheets.');
  } catch (err) {
    console.error('appendLogToGoogleSheets error:', err);
  }
}
