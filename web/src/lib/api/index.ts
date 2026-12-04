import type { Api } from "../types";
import { HttpApi } from "./http";
import { MockApi } from "./mock";

export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/$/, "");

let instance: Api | null = null;

// Tarayıcıda tek örnek (refresh kilidi ve SignalR bağlantısı paylaşılsın diye).
export function getApi(): Api {
  instance ??= IS_DEMO ? new MockApi() : new HttpApi(API_URL);
  return instance;
}

export { ApiError, errorMessage } from "./errors";
export { DEMO_CREDENTIALS } from "./mock";
