import type { AccountProgressSnapshot, UserProfile } from '@/lib/store';

const AUTH_SESSION_KEY = 'hobbyleague:auth-session';
const LOCAL_ACCOUNTS_KEY = 'hobbyleague:local-auth:accounts';
const PASSWORD_ITERATIONS = 180_000;

export interface AuthSession {
  user: UserProfile & { id: string; email: string };
  mode: 'cloud' | 'local';
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
}

export interface AuthResult {
  session?: AuthSession;
  confirmationRequired?: boolean;
  message?: string;
}

interface LocalAccount {
  id: string;
  email: string;
  name: string;
  salt: string;
  passwordHash: string;
  joinedAt: number;
}

interface SupabaseAuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id: string; email?: string; user_metadata?: { full_name?: string } };
  msg?: string;
  message?: string;
  error_description?: string;
}

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '';

export function hasCloudAuth(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Пароль должен содержать не менее 8 символов.';
  if (password.length > 128) return 'Пароль не должен быть длиннее 128 символов.';
  return null;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readLocalAccounts(): LocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    const accounts = raw ? JSON.parse(raw) as LocalAccount[] : [];
    return Array.isArray(accounts) ? accounts : [];
  } catch {
    return [];
  }
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function randomSalt(): Uint8Array {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return salt;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function passwordDigest(password: string, saltHex: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('Безопасная проверка пароля недоступна в этом браузере. Откройте приложение по HTTPS.');
  const salt = new Uint8Array(saltHex.match(/.{2}/g)?.map((part) => Number.parseInt(part, 16)) ?? []);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PASSWORD_ITERATIONS }, key, 256);
  return toHex(new Uint8Array(bits));
}

function storeSession(session: AuthSession): AuthSession {
  try { sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session)); } catch { /* session can still be used in memory */ }
  return session;
}

export function clearStoredSession(): void {
  try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch { /* ignore */ }
}

export async function readStoredSession(): Promise<AuthSession | null> {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AuthSession;
    if (session.mode === 'cloud') {
      if (!session.refreshToken) return null;
      if ((session.expiresAt ?? 0) < Date.now() + 30_000) return await refreshCloudSession(session);
    }
    return session;
  } catch {
    clearStoredSession();
    return null;
  }
}

async function cloudRequest(path: string, init: RequestInit = {}, accessToken?: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${supabaseUrl}${path}`, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(15_000),
      headers: {
        apikey: supabaseAnonKey,
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new Error('Не удалось связаться с облачным сервером. Проверьте подключение к интернету.');
  }
  if (!response.ok) {
    let message = '';
    try {
      const body = await response.json() as SupabaseAuthResponse;
      message = body.msg ?? body.message ?? body.error_description ?? '';
    } catch { /* use status only */ }
    const normalized = message.toLowerCase();
    if (normalized.includes('invalid login') || normalized.includes('invalid credentials')) message = 'Неверная почта или пароль.';
    else if (normalized.includes('already registered') || normalized.includes('already exists')) message = 'Аккаунт с этой почтой уже существует. Выберите «Вход».';
    else if (normalized.includes('not confirmed')) message = 'Подтвердите адрес электронной почты по ссылке из письма.';
    else if (normalized.includes('password') && (normalized.includes('weak') || normalized.includes('short'))) message = 'Пароль слишком короткий. Используйте не менее 8 символов.';
    else message = `Облачный сервер временно не принял запрос (${response.status}). Попробуйте ещё раз.`;
    throw new Error(message);
  }
  return response;
}

function cloudSession(data: SupabaseAuthResponse): AuthSession {
  if (!data.user?.id || !data.access_token) throw new Error('Сервер не вернул активную сессию. Проверьте почту и подтвердите адрес, затем войдите.');
  const email = normalizeEmail(data.user.email ?? '');
  return storeSession({
    user: { id: data.user.id, email, name: data.user.user_metadata?.full_name?.trim() || email.split('@')[0], joinedAt: Date.now() },
    mode: 'cloud',
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  });
}

async function refreshCloudSession(session: AuthSession): Promise<AuthSession | null> {
  if (!session.refreshToken || !hasCloudAuth()) return null;
  try {
    const response = await cloudRequest('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    return cloudSession(await response.json() as SupabaseAuthResponse);
  } catch {
    clearStoredSession();
    return null;
  }
}

export async function registerWithEmail(emailInput: string, password: string, nameInput: string): Promise<AuthResult> {
  const email = normalizeEmail(emailInput);
  const name = nameInput.trim() || email.split('@')[0];
  const passwordError = validatePassword(password);
  if (!isValidEmail(email)) throw new Error('Введите корректный адрес электронной почты.');
  if (passwordError) throw new Error(passwordError);

  if (hasCloudAuth()) {
    const response = await cloudRequest('/auth/v1/signup', {
      method: 'POST', body: JSON.stringify({ email, password, data: { full_name: name } }),
    });
    const data = await response.json() as SupabaseAuthResponse;
    if (!data.access_token) return { confirmationRequired: true, message: 'Аккаунт создан. Подтвердите адрес по ссылке из письма, затем войдите.' };
    return { session: cloudSession(data) };
  }

  const accounts = readLocalAccounts();
  if (accounts.some((account) => account.email === email)) throw new Error('Аккаунт с этой почтой уже существует. Выберите «Вход».');
  const salt = toHex(randomSalt());
  const account: LocalAccount = { id: randomId(), email, name, salt, passwordHash: await passwordDigest(password, salt), joinedAt: Date.now() };
  accounts.push(account);
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  return { session: storeSession({ user: { id: account.id, email, name, joinedAt: account.joinedAt }, mode: 'local' }) };
}

export async function signInWithEmail(emailInput: string, password: string): Promise<AuthSession> {
  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email)) throw new Error('Введите корректный адрес электронной почты.');
  if (!password) throw new Error('Введите пароль.');

  if (hasCloudAuth()) {
    const response = await cloudRequest('/auth/v1/token?grant_type=password', {
      method: 'POST', body: JSON.stringify({ email, password }),
    });
    return cloudSession(await response.json() as SupabaseAuthResponse);
  }

  const account = readLocalAccounts().find((candidate) => candidate.email === email);
  if (!account) throw new Error('Аккаунт с такой почтой не найден на этом устройстве. Проверьте адрес или зарегистрируйтесь.');
  const digest = await passwordDigest(password, account.salt);
  if (digest !== account.passwordHash) throw new Error('Неверный пароль. Проверьте его и попробуйте снова.');
  return storeSession({ user: { id: account.id, email: account.email, name: account.name, joinedAt: account.joinedAt }, mode: 'local' });
}

export async function signOut(session: AuthSession): Promise<void> {
  clearStoredSession();
  if (session.mode === 'cloud' && session.accessToken && hasCloudAuth()) {
    await cloudRequest('/auth/v1/logout', { method: 'POST' }, session.accessToken);
  }
}

export async function loadCloudProgress(session: AuthSession): Promise<AccountProgressSnapshot | null> {
  if (session.mode !== 'cloud' || !session.accessToken) return null;
  const query = `/rest/v1/hobbyleague_progress?user_id=eq.${encodeURIComponent(session.user.id)}&select=snapshot`;
  const response = await cloudRequest(query, {}, session.accessToken);
  const rows = await response.json() as Array<{ snapshot?: AccountProgressSnapshot }>;
  return rows[0]?.snapshot ?? null;
}

export async function saveCloudProgress(session: AuthSession, snapshot: AccountProgressSnapshot): Promise<void> {
  if (session.mode !== 'cloud' || !session.accessToken) return;
  await cloudRequest('/rest/v1/hobbyleague_progress?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: session.user.id, snapshot, updated_at: new Date().toISOString() }),
  }, session.accessToken);
}
