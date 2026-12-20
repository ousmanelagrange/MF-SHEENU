// Client HTTP mobile : jetons conservés sur l'appareil, rafraîchissement automatique, famille courante,
// et cache hors connexion : les dernières réponses des écrans de lecture sont gardées sur le
// téléphone et réaffichées quand le réseau manque (ENF-04). Les envois faits hors connexion
// passent par la file d'attente de sync.ts, qui les rejoue au retour du réseau.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const DEFAULT_API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
let _apiUrl = DEFAULT_API_URL;

export function getApiUrl() { return _apiUrl; }
export function getApiUrlSource() { return process.env.EXPO_PUBLIC_API_URL ? "EXPO_PUBLIC_API_URL" : _apiUrl !== DEFAULT_API_URL ? "appareil" : "defaut"; }
export async function loadApiUrl() {
  const saved = await AsyncStorage.getItem("sheenu.apiUrl");
  if (saved) _apiUrl = saved.replace(/\/$/, "");
  return _apiUrl;
}
export async function setApiUrl(url: string) {
  _apiUrl = (url.trim() || DEFAULT_API_URL).replace(/\/$/, "");
  await AsyncStorage.setItem("sheenu.apiUrl", _apiUrl);
  return _apiUrl;
}

const K = { access: "sheenu.access", refresh: "sheenu.refresh", family: "sheenu.family" };
let cache: { access: string | null; refresh: string | null; family: string | null } = {
  access: null,
  refresh: null,
  family: null,
};

export const session = {
  async load() {
    const [access, refresh, family] = await Promise.all([
      AsyncStorage.getItem(K.access),
      AsyncStorage.getItem(K.refresh),
      AsyncStorage.getItem(K.family),
    ]);
    cache = { access, refresh, family };
    return cache;
  },
  get access() {
    return cache.access;
  },
  get family() {
    return cache.family;
  },
  async setTokens(access: string, refresh: string) {
    cache.access = access;
    cache.refresh = refresh;
    await AsyncStorage.multiSet([
      [K.access, access],
      [K.refresh, refresh],
    ]);
  },
  async setFamily(id: string | null) {
    cache.family = id;
    if (id) await AsyncStorage.setItem(K.family, id);
    else await AsyncStorage.removeItem(K.family);
  },
  async clear() {
    cache = { access: null, refresh: null, family: null };
    // Les données familiales mises en cache partent avec la session
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith("sheenu.cache."));
    await AsyncStorage.multiRemove([K.access, K.refresh, K.family, ...keys]);
  },
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

// Un seul rafraîchissement à la fois : le jeton de rafraîchissement change à chaque usage
// (rotation), deux demandes simultanées avec le même jeton ressembleraient à un vol.
let refreshing: Promise<boolean> | null = null;

export function refresh(): Promise<boolean> {
  if (!cache.refresh) return Promise.resolve(false);
  refreshing ??= fetch(`${_apiUrl}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: cache.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false;
      const t = await r.json();
      await session.setTokens(t.access_token, t.refresh_token);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** fetch avec délai maximal : sur un réseau qui ne répond plus, on bascule hors connexion. */
function fetchWithTimeout(url: string, init: RequestInit, ms = 15_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

// ---------- Cache hors connexion ----------

/** Écrans relus hors connexion. Les actions (POST, PATCH…) ne sont jamais rejouées. */
const CACHED = ["/families", "/persons", "/tree", "/feed", "/posts", "/stories", "/proposals", "/narratives", "/albums", "/timeline", "/contributions/events", "/diaspora", "/notifications"];
const cacheKey = (url: string) => `sheenu.cache.${cache.family ?? "-"}.${url}`;

let offline = false;
const listeners = new Set<(offline: boolean) => void>();
export function setOffline(value: boolean) {
  if (value === offline) return;
  offline = value;
  listeners.forEach((l) => l(value));
}
export const isOffline = () => offline;

/** Le serveur répond-il ? (appelé régulièrement tant qu'on est hors connexion) */
export async function ping(): Promise<boolean> {
  try {
    const r = await fetchWithTimeout(`${_apiUrl}/health`, {}, 5_000);
    setOffline(!r.ok);
    return r.ok;
  } catch {
    setOffline(true);
    return false;
  }
}

function buildUrl(path: string, query?: Record<string, string | number | undefined>) {
  const qs = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return `${_apiUrl}/api/v1${path}${qs ? `?${qs}` : ""}`;
}

/** Dernière réponse gardée pour cette adresse (lecture hors connexion), ou null. */
export async function readCache<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T | null> {
  const saved = await AsyncStorage.getItem(cacheKey(buildUrl(path, query))).catch(() => null);
  return saved ? (JSON.parse(saved) as T) : null;
}
/** S'abonner au passage hors connexion / en ligne ; renvoie la fonction de désabonnement. */
export function onConnectivity(listener: (offline: boolean) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export type ApiOptions = {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  family?: string | null; // famille visée, si ce n'est pas la famille courante (rejeu de la file)
  idempotencyKey?: string; // rend l'envoi rejouable sans doublon
};

export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const url = buildUrl(path, opts.query);
  const method = opts.method ?? "GET";
  const cacheable = method === "GET" && CACHED.some((prefix) => path.startsWith(prefix));
  const send = () => {
    const headers: Record<string, string> = {};
    if (cache.access) headers.Authorization = `Bearer ${cache.access}`;
    const family = opts.family !== undefined ? opts.family : cache.family;
    if (family) headers["X-Family-Id"] = family;
    if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    return fetchWithTimeout(url, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  };

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && (await refresh())) res = await send();
    setOffline(false);
  } catch {
    // Pas de réseau : on ressert la dernière réponse connue, s'il y en a une
    setOffline(true);
    const saved = cacheable ? await AsyncStorage.getItem(cacheKey(url)) : null;
    if (saved) return JSON.parse(saved) as T;
    throw new ApiError(0, "offline", "Pas de connexion. Réessayez quand le réseau revient.");
  }
  if (!res.ok) {
    let code = "error";
    let message = `Erreur ${res.status}`;
    try {
      const d = await res.json();
      if (d?.detail?.code) {
        code = d.detail.code;
        message = d.detail.message;
      }
    } catch {
      /* corps non JSON */
    }
    throw new ApiError(res.status, code, message);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json();
  if (cacheable) void AsyncStorage.setItem(cacheKey(url), JSON.stringify(data)).catch(() => undefined);
  return data;
}

type UploadAsset = { uri: string; mimeType?: string | null; fileName?: string | null; name?: string | null };

async function postForm<T>(path: string, asset: UploadAsset, fallbackName: string, fallbackType: string): Promise<T> {
  const name = asset.fileName ?? asset.name ?? fallbackName;
  const type = asset.mimeType ?? fallbackType;
  const form = new FormData();
  if (asset.uri.startsWith("blob:") || asset.uri.startsWith("data:")) {
    form.append("file", await (await fetch(asset.uri)).blob(), name);
  } else {
    form.append("file", { uri: asset.uri, name, type } as unknown as Blob);
  }
  const headers: Record<string, string> = {};
  if (cache.access) headers.Authorization = `Bearer ${cache.access}`;
  if (cache.family) headers["X-Family-Id"] = cache.family;

  // expo/fetch (SDK 58 / RN 0.79+) rejette les objets React Native {uri,name,type} comme FormData part.
  // XMLHttpRequest supporte ce format natif sur Android/iOS ; sur web on garde fetch.
  if (Platform.OS === "web") {
    const res = await fetch(`${_apiUrl}/api/v1${path}`, { method: "POST", headers, body: form });
    const body = await res.text();
    if (!res.ok) {
      try {
        const d = JSON.parse(body);
        if (d?.detail?.code) throw new ApiError(res.status, d.detail.code, d.detail.message);
      } catch (e) {
        if (e instanceof ApiError) throw e;
      }
      throw new ApiError(res.status, "upload_failed", `L'envoi a échoué (${res.status}).`);
    }
    return JSON.parse(body) as T;
  }

  return await new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${_apiUrl}/api/v1${path}`);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.onload = () => {
      const body = xhr.responseText;
      const ok = xhr.status >= 200 && xhr.status < 300;
      if (!ok) {
        try {
          const d = JSON.parse(body);
          if (d?.detail?.code) return reject(new ApiError(xhr.status, d.detail.code, d.detail.message));
        } catch {
          /* corps non JSON */
        }
        return reject(new ApiError(xhr.status, "upload_failed", `L'envoi a échoué (${xhr.status}).`));
      }
      try {
        resolve(JSON.parse(body) as T);
      } catch {
        reject(new ApiError(xhr.status, "upload_failed", "Réponse d'envoi invalide."));
      }
    };
    xhr.onerror = () => reject(new ApiError(0, "offline", "Pas de connexion. Réessayez quand le réseau revient."));
    xhr.send(form);
  });
}

/** Envoie une photo choisie sur l'appareil (expo-image-picker) et renvoie son adresse. */
export async function uploadImage(asset: UploadAsset): Promise<string> {
  return (await postForm<{ url: string }>("/uploads/image", asset, "photo.jpg", "image/jpeg")).url;
}

/** Envoie la photo d'une fiche : la route dédiée enregistre aussi l'audit. */
export async function uploadPersonPhoto(personId: string, asset: UploadAsset): Promise<unknown> {
  return await postForm(`/persons/${personId}/photo`, asset, "photo.jpg", "image/jpeg");
}

/** Envoie un enregistrement audio/vidéo et renvoie son adresse et sa nature. */
export async function uploadMedia(asset: UploadAsset): Promise<{ url: string; kind: "audio" | "video" }> {
  return await postForm<{ url: string; kind: "audio" | "video" }>("/uploads/media", asset, "recit.m4a", "audio/m4a");
}
