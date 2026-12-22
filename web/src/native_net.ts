// Ersatz für die Pakete @supabase/node-fetch und ws (vite.config.ts, resolve.alias): Jeder unterstützte Browser hat
// fetch und WebSocket selbst. supabase-js lädt die Pakete nur nach, wenn sie fehlen.
export default globalThis.fetch;
export const Headers = globalThis.Headers;
export const Request = globalThis.Request;
export const Response = globalThis.Response;
export const WebSocket = globalThis.WebSocket;
