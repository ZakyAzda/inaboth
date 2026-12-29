/**
 * Same-origin admin API client. The session is an HttpOnly cookie the page
 * cannot read; writes carry the CSRF token returned by the server.
 */
export type Role = "OWNER" | "CATALOG_EDITOR" | "OPERATIONS" | "SUPPORT";

export class ApiFailure extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly problems: string[] = [],
    readonly requestId?: string,
  ) {
    super(code);
  }
}

export type Page<T> = { items: T[]; nextOffset: number | null };

let csrf = "";
export const setCsrf = (token: string) => {
  csrf = token;
};

let activeRole: Role = "CATALOG_EDITOR";
export const setActiveRole = (role: Role) => {
  activeRole = role;
};

export async function call<T>(
  method: string,
  path: string,
  body?: unknown,
  init: { raw?: Blob; contentType?: string } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(init.raw
          ? { "content-type": init.contentType ?? "application/octet-stream" }
          : {}),
        ...(method !== "GET" ? { "x-csrf-token": csrf } : {}),
        "x-admin-role": activeRole,
      },
      body: init.raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch {
    throw new ApiFailure("OFFLINE", 0);
  }
  if (response.status === 204) return undefined as T;
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    const data = type.includes("json")
      ? await response.json().catch(() => ({}))
      : {};
    throw new ApiFailure(
      typeof data.code === "string" ? data.code : "SERVER_ERROR",
      response.status,
      Array.isArray(data.problems) ? data.problems : [],
      data.requestId,
    );
  }
  if (type.startsWith("image/")) return (await response.blob()) as T;
  return (await response.json()) as T;
}

/** Which sections a role set may open (mirrors backend/src/admin.ts). */
export const sections = {
  catalog: ["CATALOG_EDITOR", "OWNER", "OPERATIONS", "SUPPORT"],
  ai: ["OWNER", "OPERATIONS"],
  subscriptions: ["OWNER", "OPERATIONS"],
  support: ["OWNER", "OPERATIONS", "SUPPORT"],
  audit: ["OWNER", "OPERATIONS"],
} as const satisfies Record<string, readonly Role[]>;
export type Section = keyof typeof sections;

export const can = {
  editCatalog: (roles: Role[]) =>
    roles.some((r) => r === "OWNER" || r === "CATALOG_EDITOR"),
  setLimits: (roles: Role[]) => roles.includes("OWNER"),
  setSwitches: (roles: Role[]) =>
    roles.some((r) => r === "OWNER" || r === "OPERATIONS"),
  editPresets: (roles: Role[]) => roles.includes("OWNER"),
  reconcile: (roles: Role[]) =>
    roles.some((r) => r === "OWNER" || r === "OPERATIONS"),
};

export function visible(roles: Role[]): Section[] {
  return (Object.keys(sections) as Section[]).filter((section) =>
    roles.some((role) => (sections[section] as readonly Role[]).includes(role)),
  );
}
