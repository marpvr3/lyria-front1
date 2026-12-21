/**
 * Pruebas focalizadas de F03: cambio de contraseña, cambio de correo y
 * recuperación de contraseña (capa de servicios, validación y sesión).
 *
 * Misma infraestructura que `session.test.mjs`: `node:test` + `vite`
 * (`ssrLoadModule`), con `fetch` y `localStorage` simulados. NO hay backend
 * real ni navegador: las pantallas React no se montan aquí; su
 * comportamiento visual queda como validación manual.
 *
 * Ejecutar:  node --test tests/auth/
 */

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// --- Entorno de navegador simulado -----------------------------------------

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
    path: new URL(url).pathname,
    method: init.method ?? "GET",
    authorization: headers.get("authorization"),
    rawBody: init.body,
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
let sec; // Perfil/services/accountSecurity.api.ts
let reset; // Login/services/passwordReset.api.ts
let rules; // core/validation/accountRules.ts
let flightMod; // core/validation/singleFlight.ts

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
  sec = await server.ssrLoadModule("/src/features/Perfil/services/accountSecurity.api.ts");
  reset = await server.ssrLoadModule("/src/features/Login/services/passwordReset.api.ts");
  rules = await server.ssrLoadModule("/src/core/validation/accountRules.ts");
  flightMod = await server.ssrLoadModule("/src/core/validation/singleFlight.ts");
});

after(async () => {
  await server.close();
});

// --- Utilidades -------------------------------------------------------------

const inMs = (ms) => new Date(Date.now() + ms).toISOString();

function tokens({ access, refresh, userId = "u1", accessIn = 15 * 60_000 }) {
  return {
    tokenType: "Bearer",
    accessToken: access,
    accessTokenExpiresAtUtc: inMs(accessIn),
    refreshToken: refresh,
    refreshTokenExpiresAtUtc: inMs(30 * 86_400_000),
    user: { userId, name: "Ana", lastName: "P", email: "a@x.co", status: "Active" },
  };
}

function seed(options) {
  const session = auth.sessionFromAuthResponse(tokens(options));
  auth.saveSession(session);
  return session;
}

let ended = [];
let unsubscribe;

function resetEnv() {
  unsubscribe?.();
  store.clear();
  calls = [];
  ended = [];
  handler = async () => new Response(null, { status: 500 });
  unsubscribe = auth.onSessionEnded((reason) => ended.push(reason));
}

const refreshCalls = () => calls.filter((c) => c.path === "/api/v1/auth/refresh");
const stored = () => auth.loadSession();

/** Error HTTP con `ProblemDetails` como el del backend. */
const problem = (status, code, headers) => json(status, { status, code, title: "t", detail: "d" }, headers);

// --- Endpoints autenticados --------------------------------------------------

describe("cambio de contraseña: contrato HTTP", () => {
  it("PATCH /api/v1/users/me/password con Bearer y solo currentPassword/newPassword", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(204);

    const form = { currentPassword: "Actual123", newPassword: "Nueva1234", confirmPassword: "Nueva1234" };
    await sec.changePassword(sec.buildChangePasswordRequest(form));

    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, "PATCH");
    assert.equal(calls[0].path, "/api/v1/users/me/password");
    assert.equal(calls[0].authorization, "Bearer a1");
    assert.deepEqual(calls[0].body, { currentPassword: "Actual123", newPassword: "Nueva1234" });
    assert.ok(!("confirmPassword" in calls[0].body)); // la confirmación nunca viaja
  });

  it("access token vencido: renueva una vez y luego envía el PATCH con el token nuevo", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1", accessIn: -1000 });
    handler = async (c) =>
      c.path === "/api/v1/auth/refresh" ? json(200, tokens({ access: "a2", refresh: "r2" })) : empty(204);

    await sec.changePassword({ currentPassword: "x", newPassword: "yyyyyyyy" });

    assert.deepEqual(calls.map((c) => [c.path, c.authorization]), [
      ["/api/v1/auth/refresh", null],
      ["/api/v1/users/me/password", "Bearer a2"],
    ]);
  });

  it("401 en el PATCH: renueva y repite UNA vez (la operación no se ejecutó antes)", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") return json(200, tokens({ access: "a2", refresh: "r2" }));
      return c.authorization === "Bearer a1" ? empty(401) : empty(204);
    };

    await sec.changePassword({ currentPassword: "x", newPassword: "yyyyyyyy" });
    assert.equal(calls.filter((c) => c.path === "/api/v1/users/me/password").length, 2);
    assert.equal(refreshCalls().length, 1);
  });
});

describe("cambio de correo: contrato HTTP", () => {
  it("POST /email-change/request con Bearer, cuerpo exacto y respuesta expiresAtUtc", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    const expires = inMs(15 * 60_000);
    handler = async () => json(202, { expiresAtUtc: expires });

    const payload = sec.buildRequestEmailChangeRequest({
      newEmail: "  nuevo@correo.com  ",
      currentPassword: "Actual123",
    });
    const response = await sec.requestEmailChange(payload);

    assert.equal(response.expiresAtUtc, expires);
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].path, "/api/v1/users/me/email-change/request");
    assert.equal(calls[0].authorization, "Bearer a1");
    assert.deepEqual(calls[0].body, { currentPassword: "Actual123", newEmail: "nuevo@correo.com" });
  });

  it("POST /email-change/confirm con Bearer y el código como TEXTO (conserva ceros iniciales)", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(204);

    await sec.confirmEmailChange(sec.buildConfirmEmailChangeRequest("012345"));

    assert.equal(calls[0].path, "/api/v1/users/me/email-change/confirm");
    assert.equal(calls[0].authorization, "Bearer a1");
    assert.deepEqual(calls[0].body, { code: "012345" });
    assert.equal(calls[0].rawBody, '{"code":"012345"}'); // string, no número
  });

  it("no envía userId (la identidad sale del token)", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1", userId: "u-secreto" });
    handler = async () => json(202, { expiresAtUtc: inMs(1000) });
    await sec.requestEmailChange({ currentPassword: "x", newEmail: "n@x.co" });
    assert.ok(!calls[0].path.includes("u-secreto"));
    assert.ok(!calls[0].rawBody.includes("u-secreto"));
  });
});

// --- Recuperación de contraseña (pública) -------------------------------------

describe("recuperación de contraseña: contrato HTTP y ausencia de autenticación", () => {
  it("request: POST público, sin Authorization aunque exista sesión, cuerpo {email}", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => json(202, { message: "Mensaje genérico del backend." });

    const message = await reset.requestPasswordReset(
      reset.buildRequestPasswordResetRequest("  user@correo.com "),
    );

    assert.equal(message, "Mensaje genérico del backend.");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].path, "/api/v1/auth/password-reset/request");
    assert.equal(calls[0].authorization, null);
    assert.deepEqual(calls[0].body, { email: "user@correo.com" });
  });

  it("request: si el 202 llega sin message usa el texto genérico documentado", async () => {
    resetEnv();
    handler = async () => json(202, {});
    const message = await reset.requestPasswordReset({ email: "a@b.co" });
    assert.equal(message, reset.PASSWORD_RESET_REQUESTED_FALLBACK);
  });

  it("confirm: POST público, {email, code, newPassword} sin confirmPassword y código como texto", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(204);

    const form = { code: "000123", newPassword: "Nueva1234", confirmPassword: "Nueva1234" };
    await reset.confirmPasswordReset(reset.buildConfirmPasswordResetRequest(" user@correo.com ", form));

    assert.equal(calls[0].path, "/api/v1/auth/password-reset/confirm");
    assert.equal(calls[0].authorization, null);
    assert.deepEqual(calls[0].body, {
      email: "user@correo.com",
      code: "000123",
      newPassword: "Nueva1234",
    });
    assert.ok(calls[0].rawBody.includes('"code":"000123"'));
  });

  it("un 401 en un endpoint público NO dispara refresh ni cierra la sesión", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => problem(401, "Whatever");

    await assert.rejects(reset.requestPasswordReset({ email: "a@b.co" }), (e) => e.status === 401);
    assert.equal(refreshCalls().length, 0);
    assert.equal(calls.length, 1);
    assert.equal(stored().accessToken, "a1");
  });

  it("confirm 429 sin autenticación: sin refresh y con el mensaje de espera", async () => {
    resetEnv();
    handler = async () => empty(429, { "Retry-After": "120" });
    await assert.rejects(reset.confirmPasswordReset({ email: "a@b.co", code: "123456", newPassword: "12345678" }), (e) => {
      assert.equal(e.retryAfterSeconds, 120);
      assert.match(reset.getConfirmPasswordResetErrorMessage(e), /2 minutos/);
      return true;
    });
    assert.equal(refreshCalls().length, 0);
  });
});

// --- Sesión tras éxito / errores ----------------------------------------------

describe("sesión local tras las operaciones", () => {
  it("cambio de contraseña 204 + endSession('security-change'): sesión borrada, sin refresh", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(204);

    await sec.changePassword({ currentPassword: "x", newPassword: "yyyyyyyy" });
    auth.endSession("security-change");

    assert.equal(stored(), null);
    assert.deepEqual(ended, ["security-change"]);
    assert.equal(refreshCalls().length, 0);
    assert.equal(calls.filter((c) => c.path === "/api/v1/auth/logout").length, 0);
  });

  it("restablecer contraseña 204 + endSession: limpia una sesión previa y no emite tokens", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => empty(204);

    await reset.confirmPasswordReset({ email: "a@b.co", code: "123456", newPassword: "12345678" });
    auth.endSession("security-change");

    assert.equal(stored(), null);
    assert.deepEqual(calls.map((c) => c.path), ["/api/v1/auth/password-reset/confirm"]);
  });

  it("endSession sin sesión previa (flujo anónimo) no falla", () => {
    resetEnv();
    assert.doesNotThrow(() => auth.endSession("security-change"));
    assert.equal(stored(), null);
  });

  it("400 de validación: la sesión se conserva, sin refresh ni reintentos", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => problem(400, "Users.CurrentPasswordIncorrect");

    await assert.rejects(sec.changePassword({ currentPassword: "mal", newPassword: "yyyyyyyy" }), (e) => {
      assert.equal(sec.getChangePasswordErrorMessage(e), "La contraseña actual no es correcta.");
      return true;
    });
    assert.equal(calls.length, 1);
    assert.equal(refreshCalls().length, 0);
    assert.equal(stored().accessToken, "a1");
    assert.deepEqual(ended, []);
  });

  it("403: mensaje de acceso denegado, sin refresh y sin cerrar la sesión", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async () => problem(403, "Forbidden");

    await assert.rejects(sec.confirmEmailChange({ code: "123456" }), (e) => {
      assert.match(sec.getConfirmEmailChangeErrorMessage(e), /permiso/);
      return true;
    });
    assert.equal(refreshCalls().length, 0);
    assert.deepEqual(ended, []);
  });

  it("401 definitivo (refresh rechazado): la sesión termina y el mensaje es de sesión vencida", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    handler = async (c) => (c.path === "/api/v1/auth/refresh" ? problem(401, "Authentication.InvalidRefreshToken") : empty(401));

    await assert.rejects(sec.changePassword({ currentPassword: "x", newPassword: "yyyyyyyy" }), (e) => {
      assert.match(sec.getChangePasswordErrorMessage(e), /sesión venció/);
      return true;
    });
    assert.equal(stored(), null);
    assert.deepEqual(ended, ["expired"]);
  });

  it("error de red / 5xx: NO se reintenta (la operación pudo ejecutarse) y se avisa sin éxito", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });

    handler = async () => {
      throw new TypeError("fetch failed");
    };
    await assert.rejects(sec.changePassword({ currentPassword: "x", newPassword: "yyyyyyyy" }), (e) => {
      assert.match(sec.getChangePasswordErrorMessage(e), /no pudimos confirmar el resultado/);
      return true;
    });
    assert.equal(calls.length, 1);

    calls = [];
    handler = async () => empty(500);
    await assert.rejects(sec.confirmEmailChange({ code: "123456" }), (e) => e.status === 500);
    assert.equal(calls.length, 1);
    assert.equal(stored().accessToken, "a1");
  });
});

// --- Mensajes por contrato ---------------------------------------------------

describe("mensajes de error por status y code", () => {
  const err = (status, code, retryAfterSeconds) =>
    new http.HttpError(status, "", code ? { code } : undefined, retryAfterSeconds);

  it("cambio de contraseña", () => {
    const m = sec.getChangePasswordErrorMessage;
    assert.match(m(err(400, "Users.CurrentPasswordIncorrect")), /actual no es correcta/);
    assert.match(m(err(400, "Users.NewPasswordMustDiffer")), /distinta de la actual/);
    assert.match(m(err(400)), /entre 8 y 128/);
    assert.match(m(err(409, "Users.PasswordChangeConflict")), /Intenta nuevamente/);
    assert.match(m(err(429, undefined, 45)), /45 segundos/);
    assert.match(m(err(429)), /5 intentos cada 15 minutos/); // ventana documentada, sin fingir Retry-After
    assert.doesNotMatch(m(err(429)), /en \d+ (segundos|minutos)/);
    assert.match(m(err(401)), /sesión venció/);
    assert.match(m(err(403)), /permiso/);
    assert.match(m(err(503)), /no está disponible/);
    assert.match(m(new http.TimeoutError(1)), /no pudimos confirmar/);
  });

  it("solicitud de cambio de correo", () => {
    const m = sec.getRequestEmailChangeErrorMessage;
    assert.match(m(err(400, "Users.CurrentPasswordIncorrect")), /actual no es correcta/);
    assert.match(m(err(400, "Users.NewEmailMustDiffer")), /distinto del actual/);
    assert.match(m(err(409, "Users.EmailAlreadyExists")), /ya está en uso/);
    assert.match(m(err(409, "Users.EmailChangeConflict")), /Intenta nuevamente/);
    assert.match(m(err(429, "Users.EmailChangeTooManyRequests")), /demasiados códigos/);
    assert.match(m(err(429, undefined, 600)), /10 minutos/);
    assert.match(m(err(429)), /3 solicitudes cada 15 minutos/);
    assert.match(m(err(503, "Users.EmailChangeDeliveryFailed")), /No pudimos enviar el código/);
  });

  it("confirmación de cambio de correo", () => {
    const m = sec.getConfirmEmailChangeErrorMessage;
    assert.match(m(err(400, "Users.EmailChangeCodeInvalid")), /no es válido o ha vencido/);
    assert.match(m(err(409, "Users.EmailAlreadyExists")), /otra cuenta/);
    assert.match(m(err(429)), /10 intentos cada 15 minutos/);
    assert.match(m(new http.NetworkError("x")), /no pudimos confirmar/);
  });

  it("recuperación: un único mensaje de código inválido y nada que revele la cuenta", () => {
    const m = reset.getConfirmPasswordResetErrorMessage;
    assert.match(m(err(400, "PasswordReset.InvalidCode")), /no es válido o ha vencido/);
    assert.match(m(err(400)), /Revisa los datos/);
    assert.match(m(err(429, undefined, 30)), /30 segundos/);

    const r = reset.getRequestPasswordResetErrorMessage;
    assert.match(r(err(400)), /correo electrónico válido/);
    assert.match(r(err(429)), /5 solicitudes cada 15 minutos/);
    for (const text of [m(err(400, "PasswordReset.InvalidCode")), r(err(429))]) {
      assert.doesNotMatch(text, /no existe|inactiva|sin verificar|suspendida/i);
    }
  });
});

// --- Validación de formularios -----------------------------------------------

describe("validación de formularios", () => {
  it("política de contraseña del backend: 8–128 caracteres", () => {
    assert.ok(rules.validateNewPassword("1234567")); // 7 → error
    assert.equal(rules.validateNewPassword("12345678"), undefined);
    assert.equal(rules.validateNewPassword("a".repeat(128)), undefined);
    assert.ok(rules.validateNewPassword("a".repeat(129)));
    assert.ok(rules.validateNewPassword(""));
  });

  it("cambio de contraseña: obligatorios, coincidencia y distinta de la actual", () => {
    assert.deepEqual(Object.keys(sec.validateChangePasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })).sort(), [
      "confirmPassword",
      "currentPassword",
      "newPassword",
    ]);

    const mismatch = sec.validateChangePasswordForm({ currentPassword: "Actual123", newPassword: "Nueva1234", confirmPassword: "Otra12345" });
    assert.deepEqual(Object.keys(mismatch), ["confirmPassword"]);
    assert.match(mismatch.confirmPassword, /no coinciden/);

    const same = sec.validateChangePasswordForm({ currentPassword: "Misma1234", newPassword: "Misma1234", confirmPassword: "Misma1234" });
    assert.match(same.newPassword, /distinta de la actual/);

    assert.deepEqual(sec.validateChangePasswordForm({ currentPassword: "Actual123", newPassword: "Nueva1234", confirmPassword: "Nueva1234" }), {});
  });

  it("cambio de correo: formato, longitud, distinto del actual (sin distinguir mayúsculas)", () => {
    const base = { currentPassword: "x" };
    assert.ok(sec.validateEmailChangeForm({ ...base, newEmail: "" }, "a@x.co").newEmail);
    assert.ok(sec.validateEmailChangeForm({ ...base, newEmail: "no-es-correo" }, "a@x.co").newEmail);
    assert.ok(sec.validateEmailChangeForm({ ...base, newEmail: `${"a".repeat(250)}@x.co` }, "a@x.co").newEmail);
    assert.match(sec.validateEmailChangeForm({ ...base, newEmail: " A@X.co " }, "a@x.co").newEmail, /distinto del actual/);
    assert.ok(sec.validateEmailChangeForm({ newEmail: "n@x.co", currentPassword: "" }, "a@x.co").currentPassword);
    assert.deepEqual(sec.validateEmailChangeForm({ ...base, newEmail: "n@x.co" }, "a@x.co"), {});
  });

  it("recuperación: correo, código de 6 dígitos, contraseña y confirmación", () => {
    assert.ok(reset.validatePasswordResetRequestEmail("mal"));
    assert.equal(reset.validatePasswordResetRequestEmail("a@b.co"), undefined);

    const errors = reset.validateResetPasswordForm({ code: "123", newPassword: "corta", confirmPassword: "otra" });
    assert.deepEqual(Object.keys(errors).sort(), ["code", "confirmPassword", "newPassword"]);
    assert.deepEqual(reset.validateResetPasswordForm({ code: "000123", newPassword: "12345678", confirmPassword: "12345678" }), {});
  });

  it("códigos con ceros iniciales se conservan como texto", () => {
    assert.equal(rules.normalizeVerificationCode("0a1-2 3456789"), "012345");
    assert.equal(rules.normalizeVerificationCode("000001"), "000001");
    assert.equal(typeof rules.normalizeVerificationCode("012345"), "string");
    assert.equal(rules.validateVerificationCode("012345"), undefined);
    assert.ok(rules.validateVerificationCode("12345"));
    assert.ok(rules.validateVerificationCode("12345a"));
    assert.ok(rules.validateVerificationCode(""));
  });
});

// --- Prevención de envíos duplicados -----------------------------------------

describe("prevención de envíos duplicados (singleFlight)", () => {
  it("el segundo envío mientras hay uno en curso no ejecuta la tarea", async () => {
    const flight = flightMod.createSingleFlight();
    let runs = 0;
    let release;
    const gate = new Promise((r) => (release = r));

    const first = flight.run(async () => {
      runs += 1;
      await gate;
      return "ok";
    });
    const second = flight.run(async () => {
      runs += 1;
      return "dup";
    });

    assert.equal(second, undefined);
    assert.equal(flight.busy, true);
    release();
    assert.equal(await first, "ok");
    assert.equal(runs, 1);
    assert.equal(flight.busy, false);
  });

  it("se libera tras un error y permite reintentar manualmente", async () => {
    const flight = flightMod.createSingleFlight();
    await assert.rejects(flight.run(async () => Promise.reject(new Error("fallo"))));
    assert.equal(flight.busy, false);
    assert.equal(await flight.run(async () => "de nuevo"), "de nuevo");
  });

  it("doble envío real del cambio de contraseña: una sola petición HTTP", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1" });
    let release;
    const gate = new Promise((r) => (release = r));
    handler = async () => {
      await gate;
      return empty(204);
    };

    const flight = flightMod.createSingleFlight();
    const submit = () => flight.run(() => sec.changePassword({ currentPassword: "x", newPassword: "yyyyyyyy" }));
    const a = submit();
    const b = submit();
    release();
    await a;

    assert.equal(b, undefined);
    assert.equal(calls.filter((c) => c.path === "/api/v1/users/me/password").length, 1);
  });
});

// --- Regresión F02: refresh y cambio de cuenta -------------------------------

describe("regresión de autenticación y refresh (F02)", () => {
  it("la cuenta cambia durante una renovación pendiente: la petición original NO se repite con la sesión de otra persona", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1", userId: "u1" });
    let release;
    const gate = new Promise((r) => (release = r));
    handler = async (c) => {
      if (c.path === "/api/v1/auth/refresh") {
        await gate;
        return json(200, tokens({ access: "a2", refresh: "r2", userId: "u1" }));
      }
      if (c.path === "/api/v1/auth/logout") return empty(204);
      return empty(401); // la petición original recibe 401 con el token de u1
    };

    const pending = http.apiClient
      .get("/api/v1/private/x", auth.withAuth())
      .then(() => "ok", (e) => e);
    await new Promise((r) => setTimeout(r, 20)); // refresh en vuelo

    auth.endSession("logout");
    seed({ access: "b1", refresh: "s1", userId: "u2" });
    release();
    const result = await pending;

    assert.equal(result.status, 401); // se propaga el 401 original
    assert.equal(
      calls.filter((c) => c.path === "/api/v1/private/x" && c.authorization === "Bearer b1").length,
      0,
    );
    assert.equal(stored().user.userId, "u2");
    assert.equal(stored().accessToken, "b1");
    assert.equal(stored().refreshToken, "s1");
  });

  it("la cuenta cambia ANTES de que llegue el 401: tampoco se reutiliza la sesión nueva", async () => {
    resetEnv();
    seed({ access: "a1", refresh: "r1", userId: "u1" });
    let release;
    const gate = new Promise((r) => (release = r));
    handler = async (c) => {
      if (c.path === "/api/v1/private/y") {
        await gate; // la respuesta tarda; mientras tanto entra otra persona
        return empty(401);
      }
      return empty(204);
    };

    const pending = http.apiClient
      .get("/api/v1/private/y", auth.withAuth())
      .then(() => "ok", (e) => e);
    await new Promise((r) => setTimeout(r, 20));

    auth.endSession("logout");
    seed({ access: "b1", refresh: "s1", userId: "u2" });
    release();
    const result = await pending;

    assert.equal(result.status, 401);
    assert.equal(calls.filter((c) => c.path === "/api/v1/private/y").length, 1); // sin repetición
    assert.equal(refreshCalls().length, 0);
    assert.equal(stored().accessToken, "b1"); // la sesión de la otra persona sigue intacta
  });
});
