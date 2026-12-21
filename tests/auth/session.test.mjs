/**
 * Pruebas focalizadas de sesión (renovación, 401/403, logout, concurrencia).
 *
 * Sin dependencias nuevas: `node:test` + `vite` (ya instalado) para cargar los
 * módulos TypeScript. `fetch` y `localStorage` se simulan; NO hay backend real.
 *
 * Ejecutar:  node --test tests/auth/
 */

import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// --- Entorno de navegador simulado -----------------------------------------

const store = new Map();
const storageListeners = [];

globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => void store.set(k, String(v)),
    removeItem: (k) => void store.delete(k),
  },
  addEventListener: (type, listener) => {
    if (type === "storage") storageListeners.push(listener);
  },
};

/** Llamadas a `fetch` registradas y respuestas programadas. */
let calls = [];
let handler = async () => new Response(null, { status: 500 });

globalThis.fetch = async (url, init = {}) => {
  const headers = new Headers(init.headers);
  const call = {
    path: new URL(url).pathname,
    method: init.method ?? "GET",
    authorization: headers.get("authorization"),
    body: init.body ? JSON.parse(init.body) : undefined,
  };
  calls.push(call);
  return handler(call);
};

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
const empty = (status, headers = {}) => new Response(null, { status, headers });

// --- Carga de módulos TS ----------------------------------------------------

let server;
let auth;
let http;
let loginApi;

before(async () => {
  server = await createServer({
    root,
    logLevel: "silent",
    appType: "custom",
    server: { middlewareMode: true },
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("http://api.test") },
  });
  http = await server.ssrLoadModule("/src/core/http/apiClient.ts");
  auth = await server.ssrLoadModule("/src/core/auth/authSession.ts");
  loginApi = await server.ssrLoadModule("/src/features/Login/services/auth.api.ts");
});

after(async () => {
  await server.close();
});

// --- Utilidades -------------------------------------------------------------

const inMs = (ms) => new Date(Date.now() + ms).toISOString();

function tokens({ access, refresh, userId = "u1", accessIn = 15 * 60_000, refreshIn = 30 * 86_400_000 }) {
  return {
    tokenType: "Bearer",
    accessToken: access,
    accessTokenExpiresAtUtc: inMs(accessIn),
    refreshToken: refresh,
    refreshTokenExpiresAtUtc: inMs(refreshIn),
    user: { userId, name: "Ana", lastName: "P", email: "a@x.co", status: "Active" },
  };
}

function seed(options) {
  const session = auth.sessionFromAuthResponse(tokens(options));
  auth.saveSession(session);
  return session;
}

const stored = () => auth.loadSession();
const authedGet = (p = "/api/v1/users/me", opts = {}) =>
  http.apiClient.get(p, auth.withAuth(opts));
const refreshCalls = () => calls.filter((c) => c.path === "/api/v1/auth/refresh");

let ended = [];
let unsubscribe;

function reset() {
  unsubscribe?.();
  store.clear();
  calls = [];
  ended = [];
  handler = async () => new Response(null, { status: 500 });
  unsubscribe = auth.onSessionEnded((reason) => ended.push(reason));
}

afterEach(() => unsubscribe?.());

// --- Pruebas ---------------------------------------------------------------

describe("inicio de sesión y restauración", () => {
  it("convierte la respuesta de login en sesión y la persiste", () => {
    reset();
    const session = loginApi.toAuthSession(tokens({ access: "a1", refresh: "r1" }));
    assert.equal(auth.saveSession(session), true);
    assert.equal(stored().accessToken, "a1");
    assert.equal(stored().refreshToken, "r1");
    assert.equal(stored().user.userId, "u1");
  });

  it("rechaza una respuesta sin accessToken o sin userId", () => {
    assert.equal(auth.sessionFromAuthResponse({ accessToken: "", user: { userId: "u" } }), null);
    assert.equal(auth.sessionFromAuthResponse({ accessToken: "a", user: {} }), null);
  });

  it("restaura tras recargar: sesión vigente valida con /users/me sin renovar", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => json(200, { userId: "u1", name: "Ana B", lastName: "P", email: "a@x.co", status: "Active" });

    assert.equal(await loginApi.restoreSession(), "restored");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].authorization, "Bearer a1");
    assert.equal(refreshCalls().length, 0);
    assert.equal(stored().user.name, "Ana B"); // datos del usuario sincronizados
  });

  it("sin sesión guardada devuelve 'none' y no llama al API", async () => {
    reset();
    assert.equal(await loginApi.restoreSession(), "none");
    assert.equal(calls.length, 0);
  });

  it("access token vencido: renueva primero y luego consulta /users/me con el token nuevo", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    handler = async (c) =>
      c.path === "/api/v1/auth/refresh"
        ? json(200, tokens({ access: "a2", refresh: "r2" }))
        : json(200, { userId: "u1", name: "Ana", lastName: "P", email: "a@x.co", status: "Active" });

    assert.equal(await loginApi.restoreSession(), "restored");
    assert.deepEqual(calls.map((c) => c.path), ["/api/v1/auth/refresh", "/api/v1/users/me"]);
    assert.equal(calls[1].authorization, "Bearer a2");
  });

  it("refresh token vencido: termina la sesión sin llamar a refresh", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000, refreshIn: -1000 });

    assert.equal(await loginApi.restoreSession(), "ended");
    assert.equal(calls.length, 0);
    assert.equal(stored(), null);
    assert.deepEqual(ended, ["expired"]);
  });

  it("refresh rechazado al restaurar: 'ended' y sesión limpia", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    handler = async () => json(401, { status: 401, code: "Authentication.InvalidRefreshToken" });

    assert.equal(await loginApi.restoreSession(), "ended");
    assert.equal(stored(), null);
  });

  it("error de red al restaurar: 'unverified' y la sesión se conserva", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => {
      throw new TypeError("fetch failed");
    };

    assert.equal(await loginApi.restoreSession(), "unverified");
    assert.equal(stored().refreshToken, "r1");
    assert.deepEqual(ended, []);
  });
});

describe("renovación (refresh)", () => {
  it("401 → refresh → repite UNA vez; guarda ambos tokens y las fechas nuevas", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    const next = tokens({ access: "a2", refresh: "r2", accessIn: 900_000, refreshIn: 2_000_000_000 });
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") return json(200, next);
      return c.authorization === "Bearer a1" ? json(401, { status: 401 }) : json(200, { ok: true });
    };

    assert.deepEqual(await authedGet(), { ok: true });
    assert.deepEqual(calls.map((c) => [c.path, c.authorization]), [
      ["/api/v1/users/me", "Bearer a1"],
      ["/api/v1/auth/refresh", null],
      ["/api/v1/users/me", "Bearer a2"],
    ]);
    assert.deepEqual(refreshCalls()[0].body, { refreshToken: "r1" });
    const s = stored();
    assert.equal(s.accessToken, "a2");
    assert.equal(s.refreshToken, "r2");
    assert.equal(s.accessTokenExpiresAtUtc, next.accessTokenExpiresAtUtc);
    assert.equal(s.refreshTokenExpiresAtUtc, next.refreshTokenExpiresAtUtc);
    assert.equal(s.user.userId, "u1");
  });

  it("no reutiliza un refresh token consumido: la segunda renovación usa r2", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    let n = 0;
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        n += 1;
        return json(200, tokens({ access: `a${n + 1}`, refresh: `r${n + 1}`, accessIn: -1000 }));
      }
      return json(200, {});
    };

    await authedGet();
    await authedGet();
    assert.deepEqual(refreshCalls().map((c) => c.body.refreshToken), ["r1", "r2"]);
  });

  it("solicitudes simultáneas comparten UNA sola renovación", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    let release;
    const gate = new Promise((r) => (release = r));
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        await gate;
        return json(200, tokens({ access: "a2", refresh: "r2" }));
      }
      return json(200, { auth: c.authorization });
    };

    const all = Promise.all([authedGet("/p/1"), authedGet("/p/2"), authedGet("/p/3"), authedGet("/p/4")]);
    await new Promise((r) => setTimeout(r, 20));
    release();
    const results = await all;

    assert.equal(refreshCalls().length, 1);
    assert.ok(results.every((r) => r.auth === "Bearer a2"));
    assert.equal(stored().refreshToken, "r2");
  });

  it("varios 401 simultáneos con token viejo → una sola renovación y todas se repiten", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        await new Promise((r) => setTimeout(r, 15));
        return json(200, tokens({ access: "a2", refresh: "r2" }));
      }
      return c.authorization === "Bearer a1" ? json(401, {}) : json(200, { ok: true });
    };

    const results = await Promise.all([authedGet("/q/1"), authedGet("/q/2"), authedGet("/q/3")]);
    assert.equal(refreshCalls().length, 1);
    assert.equal(results.length, 3);
    assert.equal(calls.filter((c) => c.authorization === "Bearer a2").length, 3);
  });

  it("refresh rechazado (401): limpia la sesión, avisa 'expired' y propaga el 401 sin bucles", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) =>
      c.path === "/api/v1/auth/refresh"
        ? json(401, { status: 401, code: "Authentication.InvalidRefreshToken" })
        : json(401, { status: 401 });

    await assert.rejects(authedGet(), (e) => e instanceof http.HttpError && e.status === 401);
    assert.equal(calls.length, 2); // original + refresh; nada más
    assert.equal(stored(), null);
    assert.deepEqual(ended, ["expired"]);
  });

  it("el token renovado también recibe 401: sesión 'revoked', exactamente 3 llamadas", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) =>
      c.path === "/api/v1/auth/refresh"
        ? json(200, tokens({ access: "a2", refresh: "r2" }))
        : json(401, {});

    await assert.rejects(authedGet(), (e) => e.status === 401);
    assert.equal(calls.length, 3);
    assert.equal(stored(), null);
    assert.deepEqual(ended, ["revoked"]);
  });

  it("refresh con error transitorio (503): conserva la sesión y propaga el error", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) => (c.path === "/api/v1/auth/refresh" ? empty(503) : json(401, {}));

    await assert.rejects(authedGet(), (e) => e.status === 503);
    assert.equal(stored().refreshToken, "r1");
    assert.deepEqual(ended, []);
    assert.equal(refreshCalls().length, 1);
  });

  it("refresh con 429: sesión intacta y Retry-After expuesto", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) =>
      c.path === "/api/v1/auth/refresh" ? empty(429, { "Retry-After": "42" }) : json(401, {});

    await assert.rejects(authedGet(), (e) => e.status === 429 && e.retryAfterSeconds === 42);
    assert.equal(stored().refreshToken, "r1");
  });

  it("otra pestaña ya rotó el token: un 401 del refresh adopta su sesión", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        // La otra pestaña terminó primero y guardó r2/a2.
        seed({ access: "a2", refresh: "r2" });
        return json(401, { code: "Authentication.InvalidRefreshToken" });
      }
      return json(200, { auth: c.authorization });
    };

    assert.deepEqual(await authedGet(), { auth: "Bearer a2" });
    assert.equal(stored().refreshToken, "r2");
    assert.deepEqual(ended, []);
  });
});

describe("logout y carreras", () => {
  it("signOut limpia al instante y revoca el refresh token por la vía pública", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(204);

    const pending = auth.signOut();
    assert.equal(stored(), null); // local inmediato, sin esperar a la red
    await pending;

    assert.deepEqual(calls.map((c) => [c.path, c.authorization, c.body]), [
      ["/api/v1/auth/logout", null, { refreshToken: "r1" }],
    ]);
    assert.deepEqual(ended, ["logout"]);
  });

  it("si el logout falla por red, la sesión local igualmente desaparece", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => {
      throw new TypeError("offline");
    };
    await auth.signOut();
    assert.equal(stored(), null);
  });

  it("logout durante un refresh pendiente: no resucita la sesión y revoca el token nuevo", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    let release;
    const gate = new Promise((r) => (release = r));
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        await gate;
        return json(200, tokens({ access: "a2", refresh: "r2" }));
      }
      if (c.path === "/api/v1/auth/logout") return empty(204);
      return json(200, {});
    };

    const request = authedGet().then(
      () => "ok",
      (e) => e,
    );
    await new Promise((r) => setTimeout(r, 20)); // el refresh ya está en vuelo
    const out = auth.signOut();
    release();
    const result = await request;
    await out;
    await new Promise((r) => setTimeout(r, 20)); // revocación en segundo plano

    assert.equal(stored(), null);
    assert.notEqual(result, "ok");
    const revoked = calls.filter((c) => c.path === "/api/v1/auth/logout").map((c) => c.body.refreshToken);
    assert.deepEqual(revoked.sort(), ["r1", "r2"]);
  });

  it("otra persona inicia sesión durante un refresh pendiente: no se sobrescribe su sesión", async () => {
    reset();
    seed({ access: "a1", refresh: "r1", userId: "u1", accessIn: -1000 });
    let release;
    const gate = new Promise((r) => (release = r));
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        await gate;
        return json(200, tokens({ access: "a2", refresh: "r2", userId: "u1" }));
      }
      return json(200, {});
    };

    const request = authedGet().then(
      () => "ok",
      (e) => e,
    );
    await new Promise((r) => setTimeout(r, 20));
    auth.endSession("logout");
    seed({ access: "b1", refresh: "s1", userId: "u2" });
    release();
    await request;

    assert.equal(stored().user.userId, "u2");
    assert.equal(stored().accessToken, "b1");
    assert.equal(stored().refreshToken, "s1");
  });

  it("evento 'storage' sin sesión (logout en otra pestaña) avisa 'remote'", () => {
    reset();
    const previous = JSON.stringify(auth.sessionFromAuthResponse(tokens({ access: "a1", refresh: "r1" })));
    for (const l of storageListeners) {
      l({ key: "lyria.auth.session", oldValue: previous, newValue: null });
    }
    assert.deepEqual(ended, ["remote"]);
  });

  it("evento 'storage' por rotación de tokens de la misma persona se ignora", () => {
    reset();
    const a = JSON.stringify(auth.sessionFromAuthResponse(tokens({ access: "a1", refresh: "r1" })));
    const b = JSON.stringify(auth.sessionFromAuthResponse(tokens({ access: "a2", refresh: "r2" })));
    for (const l of storageListeners) l({ key: "lyria.auth.session", oldValue: a, newValue: b });
    assert.deepEqual(ended, []);
  });
});

describe("403, red y peticiones públicas", () => {
  it("403: propaga el error, NO renueva y NO cierra la sesión", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => json(403, { status: 403, code: "Forbidden" });

    await assert.rejects(authedGet(), (e) => http.isForbiddenError(e) && e.code === "Forbidden");
    assert.equal(calls.length, 1);
    assert.equal(stored().accessToken, "a1");
    assert.deepEqual(ended, []);
  });

  it("error de red en petición autenticada: sin reintento ni cierre de sesión", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => {
      throw new TypeError("fetch failed");
    };

    await assert.rejects(authedGet(), (e) => e instanceof http.NetworkError && http.isTransientError(e));
    assert.equal(calls.length, 1);
    assert.equal(stored().accessToken, "a1");
  });

  it("500 en petición autenticada: sin reintento", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(500);
    await assert.rejects(authedGet(), (e) => e.status === 500);
    assert.equal(calls.length, 1);
  });

  it("petición pública con 401: sin Authorization y sin refresh", async () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => json(401, { code: "Authentication.InvalidCredentials" });

    await assert.rejects(
      http.apiClient.post("/api/v1/auth/login", { email: "a", password: "b" }),
      (e) => e.status === 401 && e.code === "Authentication.InvalidCredentials",
    );
    assert.deepEqual(calls.map((c) => [c.path, c.authorization]), [["/api/v1/auth/login", null]]);
    assert.equal(stored().accessToken, "a1");
  });

  it("petición autenticada sin sesión: SessionEndedError y no sale ninguna petición", async () => {
    reset();
    await assert.rejects(authedGet(), (e) => e instanceof http.SessionEndedError);
    assert.equal(calls.length, 0);
  });

  it("HttpError expone code, title, detail y Retry-After (en segundos)", async () => {
    reset();
    handler = async () =>
      json(429, { title: "T", detail: "D", code: "C" }, { "Retry-After": "7" });
    await assert.rejects(http.apiClient.get("/x"), (e) => {
      assert.equal(e.code, "C");
      assert.equal(e.title, "T");
      assert.equal(e.detail, "D");
      assert.equal(e.retryAfterSeconds, 7);
      return true;
    });
  });
});

describe("mecanismo reutilizable de fin de sesión", () => {
  it("endSession('security-change') limpia y notifica sin llamar al API", () => {
    reset();
    seed({ access: "a1", refresh: "r1" });
    auth.endSession("security-change");
    assert.equal(stored(), null);
    assert.deepEqual(ended, ["security-change"]);
    assert.equal(calls.length, 0);
  });
});
