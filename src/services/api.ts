import { semBarrasFinais } from '@/utils/textoIA';
import axios, { InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/**
 * URL absoluta de um caminho da API (para <Image> e downloads).
 * Junta sem barra dupla: o backend recusa "//api/..." com 403.
 */
export function urlApi(caminho: string): string {
  const base = semBarrasFinais(api.defaults.baseURL || '');
  return `${base}/${caminho.replace(/^\/+/, '')}`;
}

const MAX_GET_NETWORK_RETRIES = 2;
const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function normalizeToken(rawToken: string | null | undefined): string {
  if (!rawToken) return '';
  const semAspas = rawToken.trim().replace(/^"|"$/g, '');
  if (!semAspas) return '';
  return semAspas.toLowerCase().startsWith('bearer ') ? semAspas.substring(7).trim() : semAspas;
}

function isAuthenticationFailure(error: AxiosError): boolean {
  if ((error?.config as any)?.skipAuthRedirect) return false;
  const status = error?.response?.status;
  const data = error?.response?.data as any;
  const msg = typeof data === 'string' ? data : data?.message || data?.erro || '';
  if (status === 401) return true;
  if (status === 400 && /authentication failed|unauthorized|token/i.test(String(msg))) return true;
  return false;
}

async function clearSession() {
  try {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
  } catch (e) {
    console.warn('Falha ao limpar AsyncStorage:', e);
  }
}

api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const storedToken = await AsyncStorage.getItem('token');
  const token = normalizeToken(storedToken);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const config = error?.config as (InternalAxiosRequestConfig & { _retryCount?: number }) | undefined;
    const metodo = (config?.method || 'get').toLowerCase();
    const falhaDeRede = !error?.response && (error?.code === 'ERR_NETWORK' || error?.message === 'Network Error');

    // Retenta automaticamente requisições GET idempotentes em quedas momentâneas de conexão
    if (config && metodo === 'get' && falhaDeRede) {
      const tentativa = config._retryCount ?? 0;
      if (tentativa < MAX_GET_NETWORK_RETRIES) {
        config._retryCount = tentativa + 1;
        await esperar(400 * config._retryCount);
        return api.request(config);
      }
    }

    if (isAuthenticationFailure(error)) {
      await clearSession();
    }
    return Promise.reject(error);
  },
);

export default api;
