import type { User } from '@supabase/supabase-js';
import type { AccountProgressSnapshot, UserProfile } from '@/lib/store';
import { getSupabaseClient, supabaseConfigured } from '@/lib/supabase';

const LOCAL_SESSION_KEY = 'hobbyleague:local-auth:session';
const LOCAL_ACCOUNTS_KEY = 'hobbyleague:local-auth:accounts';
const PASSWORD_ITERATIONS = 180_000;

export type AccountRole = 'admin' | 'organizer' | 'member';

export interface AuthSession {
  user: UserProfile & { id: string; email: string; role?: AccountRole };
  mode: 'cloud' | 'local';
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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hasCloudAuth(): boolean {
  return supabaseConfigured;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password: string): string | null {
  if (password.length < 6) return 'Пароль должен содержать не менее 6 символов.';
  if (password.length > 128) return 'Пароль не должен быть длиннее 128 символов.';
  return null;
}

export function validateNickname(nickname: string): string | null {
  const normalized = nickname.trim();
  if (normalized.length < 2) return 'Придумайте ник длиной от 2 символов.';
  if (normalized.length > 24) return 'Ник должен быть не длиннее 24 символов.';
  return null;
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

export function makeCloudSession(user: User): AuthSession {
  const email = normalizeEmail(user.email ?? '');
  return {
    user: {
      id: user.id,
      email,
      name: user.user_metadata?.full_name?.trim() || email.split('@')[0],
      role: user.app_metadata?.role === 'admin' || user.app_metadata?.role === 'organizer' ? user.app_metadata.role : 'member',
      joinedAt: Date.parse(user.created_at) || Date.now(),
    },
    mode: 'cloud',
  };
}

function storeLocalSession(session: AuthSession): AuthSession {
  try { sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session)); } catch { /* memory session still works */ }
  return session;
}

export function clearStoredSession(): void {
  try { sessionStorage.removeItem(LOCAL_SESSION_KEY); } catch { /* ignore */ }
}

export async function readStoredSession(): Promise<AuthSession | null> {
  try {
    const localSession = sessionStorage.getItem(LOCAL_SESSION_KEY);
    if (localSession) return JSON.parse(localSession) as AuthSession;
  } catch { clearStoredSession(); }

  const client = await getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getSession();
    if (error) return null;
    return data.session ? makeCloudSession(data.session.user) : null;
  } catch {
    return null;
  }
}

function translatedAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials') || normalized.includes('invalid credentials')) return 'Неверный адрес почты или пароль.';
  if (normalized.includes('already registered') || normalized.includes('already been registered') || normalized.includes('user already exists')) return 'Эта почта уже зарегистрирована. Выберите «Вход».';
  if (normalized.includes('email not confirmed') || normalized.includes('not confirmed')) return 'Подтвердите почту по ссылке из письма, затем войдите.';
  if (normalized.includes('password') && (normalized.includes('short') || normalized.includes('weak') || normalized.includes('at least'))) return 'Слишком короткий пароль: используйте не менее 6 символов.';
  if (normalized.includes('fetch') || normalized.includes('network') || normalized.includes('timeout')) return 'Ошибка сети. Проверьте интернет и попробуйте снова.';
  return 'Не удалось выполнить запрос. Проверьте данные и попробуйте ещё раз.';
}

export async function registerWithEmail(emailInput: string, password: string, nameInput: string): Promise<AuthResult> {
  const email = normalizeEmail(emailInput);
  const name = nameInput.trim();
  const passwordError = validatePassword(password);
  const nicknameError = validateNickname(name);
  if (!isValidEmail(email)) throw new Error('Введите корректный адрес электронной почты.');
  if (passwordError) throw new Error(passwordError);
  if (nicknameError) throw new Error(nicknameError);

  if (hasCloudAuth()) {
    const client = await getSupabaseClient();
    if (!client) throw new Error('Облачный клиент не настроен.');
    const { data, error } = await client.auth.signUp({ email, password, options: { data: { full_name: name } } });
    if (error) throw new Error(translatedAuthError(error.message));
    if (!data.session || !data.user) return { confirmationRequired: true, message: 'Аккаунт создан. Подтвердите почту по ссылке из письма, затем войдите.' };
    return { session: makeCloudSession(data.user) };
  }

  const accounts = readLocalAccounts();
  if (accounts.some((account) => account.email === email)) throw new Error('Аккаунт с этой почтой уже существует. Выберите «Вход».');
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = toHex(saltBytes);
  const account: LocalAccount = { id: randomId(), email, name, salt, passwordHash: await passwordDigest(password, salt), joinedAt: Date.now() };
  accounts.push(account);
  try { localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts)); }
  catch { throw new Error('Не удалось сохранить локальный аккаунт. Проверьте свободное место в хранилище браузера.'); }
  return { session: storeLocalSession({ user: { id: account.id, email, name, joinedAt: account.joinedAt }, mode: 'local' }) };
}

export async function signInWithEmail(emailInput: string, password: string): Promise<AuthSession> {
  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email)) throw new Error('Введите корректный адрес электронной почты.');
  if (!password) throw new Error('Введите пароль.');

  if (hasCloudAuth()) {
    const client = await getSupabaseClient();
    if (!client) throw new Error('Облачный клиент не настроен.');
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(translatedAuthError(error.message));
    return makeCloudSession(data.user);
  }

  const account = readLocalAccounts().find((candidate) => candidate.email === email);
  if (!account) throw new Error('Аккаунт с такой почтой не найден на этом устройстве. Проверьте адрес или зарегистрируйтесь.');
  const digest = await passwordDigest(password, account.salt);
  if (digest !== account.passwordHash) throw new Error('Неверный адрес почты или пароль.');
  return storeLocalSession({ user: { id: account.id, email: account.email, name: account.name, joinedAt: account.joinedAt }, mode: 'local' });
}

export async function updateAccountName(session: AuthSession, nameInput: string): Promise<AuthSession> {
  const name = nameInput.trim();
  const nicknameError = validateNickname(name);
  if (nicknameError) throw new Error(nicknameError);

  if (session.mode === 'cloud') {
    const client = await getSupabaseClient();
    if (!client) throw new Error('Облачный клиент не настроен.');
    const { data, error } = await client.auth.updateUser({ data: { full_name: name } });
    if (error) throw new Error(translatedAuthError(error.message));
    return makeCloudSession(data.user);
  }

  const accounts = readLocalAccounts();
  const accountIndex = accounts.findIndex((account) => account.id === session.user.id);
  if (accountIndex < 0) throw new Error('Не удалось найти локальный аккаунт на этом устройстве.');
  accounts[accountIndex] = { ...accounts[accountIndex], name };
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    throw new Error('Не удалось сохранить имя. Проверьте свободное место в хранилище браузера.');
  }
  const updatedSession: AuthSession = { ...session, user: { ...session.user, name } };
  return storeLocalSession(updatedSession);
}

export async function signOut(session: AuthSession): Promise<void> {
  clearStoredSession();
  if (session.mode === 'cloud' && hasCloudAuth()) {
    const client = await getSupabaseClient();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) throw new Error(translatedAuthError(error.message));
  }
}

export async function loadCloudProgress(session: AuthSession): Promise<AccountProgressSnapshot | null> {
  if (session.mode !== 'cloud') return null;
  const client = await getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('user_progress')
    .select('data')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.data as AccountProgressSnapshot | undefined) ?? null;
}

const cloudProgressSaveQueues = new Map<string, Promise<void>>();

export function saveCloudProgress(session: AuthSession, snapshot: AccountProgressSnapshot): Promise<void> {
  if (session.mode !== 'cloud') return Promise.resolve();
  const userId = session.user.id;
  const previousSave = cloudProgressSaveQueues.get(userId) ?? Promise.resolve();
  const save = previousSave.catch(() => undefined).then(async () => {
    const client = await getSupabaseClient();
    if (!client) return;
    const { error } = await client.from('user_progress').upsert({
      user_id: userId,
      email: session.user.email,
      data: snapshot,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (error) throw new Error(error.message);
  });
  cloudProgressSaveQueues.set(userId, save);
  void save.then(
    () => { if (cloudProgressSaveQueues.get(userId) === save) cloudProgressSaveQueues.delete(userId); },
    () => { if (cloudProgressSaveQueues.get(userId) === save) cloudProgressSaveQueues.delete(userId); },
  );
  return save;
}
