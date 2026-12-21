/**
 * Pruebas focalizadas: restricciones del usuario autenticado en Home
 * (`GET /api/v1/users/me/restrictions`) y ausencia de credenciales de demo.
 *
 * Misma infraestructura que `accountSecurity.test.mjs` (`node:test` + `vite`
 * con `fetch` y `localStorage` simulados). Las pantallas React no se montan.
 *
 * Ejecutar:  node --test tests/auth/homeRestrictions.test.mjs
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const store = new Map();

globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => void store.set(k, String(v)),
    removeItem: (k) => void store.delete(k),
  },
  addEventListener: () => {},
};

let calls = [];
let handler = async () => new Response(null, { status: 500 });

globalThis.fetch = async (url, init = {}) => {
  const headers = new Headers(init.headers);
  const call = {
    url: String(url),
    path: new URL(url).pathname,
    method: init.method ?? "GET",
    authorization: headers.get("authorization"),
    body: init.body ? JSON.parse(init.body) : undefined,
  };
  calls.push(call);
  return handler(call);
};

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

let server;
let auth;
let profile;

before(async () => {
  server = await createServer({
    root,
    logLevel: "silent",
    appType: "custom",
    server: { middlewareMode: true },
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("http://api.test") },
  });
  auth = await server.ssrLoadModule("/src/core/auth/authSession.ts");
  profile = await server.ssrLoadModule("/src/features/Perfil/services/profile.api.ts");
});

after(async () => {
  await server.close();
});

const inMs = (ms) => new Date(Date.now() + ms).toISOString();

function seed({ access, refresh, userId, accessIn = 15 * 60_000 }) {
  auth.saveSession(
    auth.sessionFromAuthResponse({
      tokenType: "Bearer",
      accessToken: access,
      accessTokenExpiresAtUtc: inMs(accessIn),
      refreshToken: refresh,
      refreshTokenExpiresAtUtc: inMs(30 * 86_400_000),
      user: { userId, name: "Ana", lastName: "Pérez", email: "a@x.co", status: "Active" },
    }),
  );
}

beforeEach(() => {
  store.clear();
  calls = [];
  handler = async () => new Response(null, { status: 500 });
});

const row = (restrictionId, restrictionName) => ({ name: "Ana Pérez", restrictionId, restrictionName });

describe("getMyRestrictions", () => {
  it("consulta /users/me/restrictions con el token y sin userId", async () => {
    seed({ access: "A1", refresh: "R1", userId: "u1" });
    handler = async () => json(200, [row("r1", "Vegano")]);

    const result = await profile.getMyRestrictions();

    assert.equal(calls.length, 1);
    assert.equal(calls[0].path, "/api/v1/users/me/restrictions");
    assert.equal(calls[0].url.includes("u1"), false);
    assert.equal(calls[0].url.includes("?"), false);
    assert.equal(calls[0].authorization, "Bearer A1");
    assert.equal(result[0].restrictionName, "Vegano");
  });

  it("renueva un access token vencido antes de consultar", async () => {
    seed({ access: "OLD", refresh: "R1", userId: "u1", accessIn: -1000 });
    handler = async (call) =>
      call.path === "/api/v1/auth/refresh"
        ? json(200, {
            tokenType: "Bearer",
            accessToken: "NEW",
            accessTokenExpiresAtUtc: inMs(900_000),
            refreshToken: "R2",
            refreshTokenExpiresAtUtc: inMs(86_400_000),
            user: { userId: "u1", name: "Ana", lastName: "Pérez", email: "a@x.co", status: "Active" },
          })
        : json(200, [row("r1", "Vegano")]);

    const result = await profile.getMyRestrictions();

    assert.equal(result.length, 1);
    assert.equal(calls.at(-1).authorization, "Bearer NEW");
  });

  it("repite una vez tras un 401 renovando la sesión", async () => {
    seed({ access: "A1", refresh: "R1", userId: "u1" });
    let first = true;
    handler = async (call) => {
      if (call.path === "/api/v1/auth/refresh") {
        return json(200, {
          tokenType: "Bearer",
          accessToken: "A2",
          accessTokenExpiresAtUtc: inMs(900_000),
          refreshToken: "R2",
          refreshTokenExpiresAtUtc: inMs(86_400_000),
          user: { userId: "u1", name: "Ana", lastName: "Pérez", email: "a@x.co", status: "Active" },
        });
      }
      if (first) {
        first = false;
        return json(401, { status: 401, title: "t" });
      }
      return json(200, [row("r1", "Sin TACC")]);
    };

    const result = await profile.getMyRestrictions();

    assert.equal(result[0].restrictionName, "Sin TACC");
    assert.equal(calls.at(-1).authorization, "Bearer A2");
  });

  it("propaga el fallo del servidor sin inventar datos", async () => {
    seed({ access: "A1", refresh: "R1", userId: "u1" });
    handler = async () => json(500, { status: 500, title: "t" });

    await assert.rejects(() => profile.getMyRestrictions());
  });
});

describe("toRestrictionChips", () => {
  it("muestra exactamente las restricciones devueltas, usando restrictionId como clave", () => {
    const chips = profile.toRestrictionChips([
      row("r1", "Vegetariano"),
      row("r2", "Sin TACC"),
      row("r3", "Vegano"),
      row("r4", "Sin lactosa"),
    ]);

    assert.deepEqual(chips, [
      { id: "r1", label: "Vegetariano" },
      { id: "r2", label: "Sin TACC" },
      { id: "r3", label: "Vegano" },
      { id: "r4", label: "Sin lactosa" },
    ]);
  });

  it("soporta un usuario con una sola restricción", () => {
    assert.deepEqual(profile.toRestrictionChips([row("r9", "Keto")]), [{ id: "r9", label: "Keto" }]);
  });

  it("devuelve vacío para un arreglo vacío o ausente (sin valores predeterminados)", () => {
    assert.deepEqual(profile.toRestrictionChips([]), []);
    assert.deepEqual(profile.toRestrictionChips(null), []);
  });

  it("no oculta restricciones desconocidas ni sin nombre", () => {
    const chips = profile.toRestrictionChips([row("r1", "Sin gluten raro"), row("r2", null)]);

    assert.deepEqual(chips, [
      { id: "r1", label: "Sin gluten raro" },
      { id: "r2", label: "Restricción" },
    ]);
  });

  it("descarta duplicados de restrictionId", () => {
    assert.equal(profile.toRestrictionChips([row("r1", "Vegano"), row("r1", "Vegano")]).length, 1);
  });

  it("usuarios distintos reciben solo sus propias restricciones", async () => {
    seed({ access: "AA", refresh: "RA", userId: "ua" });
    handler = async (call) =>
      json(200, call.authorization === "Bearer AA" ? [row("r1", "Vegano")] : [row("r2", "Keto")]);
    const a = profile.toRestrictionChips(await profile.getMyRestrictions());

    store.clear();
    seed({ access: "BB", refresh: "RB", userId: "ub" });
    const b = profile.toRestrictionChips(await profile.getMyRestrictions());

    assert.deepEqual(a.map((c) => c.label), ["Vegano"]);
    assert.deepEqual(b.map((c) => c.label), ["Keto"]);
  });
});

describe("sesión y login", () => {
  it("al cerrar sesión no queda usuario ni nombre del anterior", async () => {
    seed({ access: "A1", refresh: "R1", userId: "u1" });
    assert.equal(auth.loadSession()?.user.name, "Ana");

    handler = async () => new Response(null, { status: 204 });
    await auth.signOut();

    assert.equal(auth.loadSession(), null);
  });

  it("LoginScreen no trae credenciales de demostración", () => {
    const source = readFileSync(path.join(root, "src/features/Login/LoginScreen.tsx"), "utf8");

    assert.match(source, /email:\s*"",\s*password:\s*""/);
    assert.equal(/cliente@empresa/i.test(source), false);
    assert.equal(/defaultValue/.test(source), false);
  });
});
