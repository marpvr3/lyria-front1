/**
 * Política de contraseña del registro (F04): 8–128 caracteres, igual que el
 * backend. Verifica los límites de la regla compartida y que `RegisterScreen`
 * la utiliza (comprobación sobre el código fuente: la pantalla no exporta su
 * validador y aquí no se monta React).
 *
 * Ejecutar:  node --test tests/auth/
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

let server;
let rules;

before(async () => {
  server = await createServer({ root, logLevel: "silent", appType: "custom", server: { middlewareMode: true } });
  rules = await server.ssrLoadModule("/src/core/validation/accountRules.ts");
});

after(async () => {
  await server.close();
});

describe("contraseña del registro: 8–128 caracteres", () => {
  it("límites aprobados", () => {
    assert.equal(rules.PASSWORD_MIN_LENGTH, 8);
    assert.equal(rules.PASSWORD_MAX_LENGTH, 128);
    assert.ok(rules.validateNewPassword("a".repeat(6))); // antes aceptada (mínimo 6)
    assert.ok(rules.validateNewPassword("a".repeat(7)));
    assert.equal(rules.validateNewPassword("a".repeat(8)), undefined);
    assert.equal(rules.validateNewPassword("a".repeat(128)), undefined);
    assert.ok(rules.validateNewPassword("a".repeat(129)));
  });

  it("el mensaje menciona el mínimo vigente", () => {
    assert.match(rules.validateNewPassword("abc"), /al menos 8 caracteres/);
  });

  it("RegisterScreen usa la regla compartida y ya no tiene el mínimo de 6", () => {
    const source = readFileSync(path.join(root, "src/features/Login/RegisterScreen.tsx"), "utf8");
    assert.match(source, /validateNewPassword/);
    assert.match(source, /@\/core\/validation\/accountRules/);
    assert.doesNotMatch(source, /MIN_PASSWORD_LENGTH\s*=\s*6/);
    assert.doesNotMatch(source, /Mínimo 6/);
  });
});
