import { isTauri } from "../utils/tauri";

const API_BASE =
  import.meta.env.VITE_API_URL || (isTauri() ? "http://localhost:8000" : "");

export function getApiBase() {
  return API_BASE;
}

export function getStoredToken() {
  return localStorage.getItem("ghostlab_token");
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem("ghostlab_token", token);
  } else {
    localStorage.removeItem("ghostlab_token");
  }
}

export function getRoomGuestToken(roomId) {
  return sessionStorage.getItem(`ghostlab_guest_${roomId}`);
}

export function setRoomGuestToken(roomId, token) {
  if (token) {
    sessionStorage.setItem(`ghostlab_guest_${roomId}`, token);
  } else {
    sessionStorage.removeItem(`ghostlab_guest_${roomId}`);
  }
}

export function getEffectiveRoomToken(roomId) {
  return getStoredToken() || getRoomGuestToken(roomId);
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {}, tokenOverride } = options;
  const token = tokenOverride !== undefined ? tokenOverride : getStoredToken();

  const reqHeaders = { ...headers };
  if (!(body instanceof FormData) && !(body instanceof Blob) && body !== undefined && !reqHeaders["Content-Type"]) {
    reqHeaders["Content-Type"] = "application/json";
  }

  if (token) {
    reqHeaders["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: reqHeaders,
    body:
      body instanceof FormData || body instanceof Blob
        ? body
        : body !== undefined
        ? JSON.stringify(body)
        : undefined,
  });

  let data = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json().catch(() => null);
  } else {
    data = await res.text().catch(() => null);
  }

  if (!res.ok) {
    const message =
      (data && typeof data === "object" && (data.detail || data.message)) ||
      (typeof data === "string" && data) ||
      `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data);
  }

  return data;
}

export const authApi = {
  register: (payload) => apiRequest("/api/auth/register", { method: "POST", body: payload }),
  login: (payload) => apiRequest("/api/auth/login", { method: "POST", body: payload }),
  logout: () => apiRequest("/api/auth/logout", { method: "POST" }),
  me: () => apiRequest("/api/auth/me"),
  updateProfile: (payload) => apiRequest("/api/auth/me", { method: "PATCH", body: payload }),
  health: () => apiRequest("/api/health"),
};

export const roomsApi = {
  list: () => apiRequest("/api/rooms"),
  create: (payload) => apiRequest("/api/rooms", { method: "POST", body: payload }),
  join: (payload) => apiRequest("/api/rooms/join", { method: "POST", body: payload }),
  get: (roomId) =>
    apiRequest(`/api/rooms/${roomId}`, { tokenOverride: getEffectiveRoomToken(roomId) }),
  close: (roomId) => apiRequest(`/api/rooms/${roomId}`, { method: "DELETE" }),
  revokeMember: (roomId, memberId) =>
    apiRequest(`/api/rooms/${roomId}/members/${memberId}`, { method: "DELETE" }),
};

export const filesApi = {
  list: (roomId) =>
    apiRequest(`/api/rooms/${roomId}/files`, { tokenOverride: getEffectiveRoomToken(roomId) }),
  createUploadSession: (roomId, payload) =>
    apiRequest(`/api/rooms/${roomId}/files/upload-session`, {
      method: "POST",
      body: payload,
      tokenOverride: getEffectiveRoomToken(roomId),
    }),
  completeUpload: (roomId, payload) =>
    apiRequest(`/api/rooms/${roomId}/files/complete`, {
      method: "POST",
      body: payload,
      tokenOverride: getEffectiveRoomToken(roomId),
    }),
  getDownloadUrl: (fileId, roomId) =>
    apiRequest(`/api/files/${fileId}/download`, {
      tokenOverride: getEffectiveRoomToken(roomId),
    }),
  deleteFile: (fileId) => apiRequest(`/api/files/${fileId}`, { method: "DELETE" }),
  listTransfers: (roomId) =>
    apiRequest(`/api/rooms/${roomId}/transfers`, {
      tokenOverride: getEffectiveRoomToken(roomId),
    }),
};
