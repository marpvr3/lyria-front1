/**
 * Pruebas focalizadas: mapa de sedes (`GET /api/v1/public/branches/map`).
 *
 * Misma infraestructura que `tests/restaurants/*` (`node:test` + `vite` con
 * `fetch` simulado). Las pantallas React no se montan.
 *
 * Ejecutar:  node --test tests/map/map.test.mjs
 */

import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

globalThis.window = {
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  addEventListener: () => {},
};

let calls = [];
let handler = async () => new Response(null, { status: 500 });

globalThis.fetch = async (url, init) => {
  const parsed = new URL(url);
  const call = { url: String(url), path: parsed.pathname, params: parsed.searchParams, signal: init?.signal };
  calls.push(call);
  return handler(call);
};

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let server;
let api;
let map;
let location;
let view;
let errors;

before(async () => {
  server = await createServer({
    root,
    logLevel: "silent",
    appType: "custom",
    server: { middlewareMode: true },
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("http://api.test") },
  });
  api = await server.ssrLoadModule("/src/features/restaurants/services/establishments.api.ts");
  map = await server.ssrLoadModule("/src/features/map/useMapBranches.ts");
  location = await server.ssrLoadModule("/src/features/map/useUserLocation.ts");
  view = await server.ssrLoadModule("/src/features/restaurants/domain/establishmentView.ts");
  errors = await server.ssrLoadModule("/src/core/http/apiClient.ts");
});

after(async () => {
  await server.close();
});

beforeEach(() => {
  calls = [];
  handler = async () => new Response(null, { status: 500 });
});

const item = (id, overrides = {}) => ({
  branchId: id,
  name: `Sede ${id}`,
  establishment: {
    id: `e-${id}`,
    name: `Local ${id}`,
    slug: `local-${id}`,
    logoUrl: null,
    category: { id: "c1", name: "Restaurante" },
  },
  location: { latitude: -34.6, longitude: -58.4 },
  address: { street: "Juncal", number: "2124", addressComplement: null, neighborhood: "Barrio Norte", city: "Buenos Aires", province: null, postalCode: null, country: null },
  primaryImage: null,
  restrictions: [
    { id: "r1", name: "Sin TACC", description: null, complianceLevel: 2, complianceLevelName: "Parcial", isCertified: true, observation: null },
  ],
  availability: { isOpen: false, status: "NoSchedule", statusName: "Horario no disponible", opensAtLocal: null, closesAtLocal: null },
  distanceKm: null,
  ...overrides,
});

const page = (items, pageNumber, totalPages, totalItems) => ({
  items,
  page: pageNumber,
  pageSize: 100,
  totalItems,
  totalPages,
});

describe("consulta al endpoint del mapa", () => {
  it("repite restrictionIds y envía restrictionMatch, ubicación y área", async () => {
    handler = async () => json(200, page([], 1, 0, 0));

    await api.listMapBranches({
      search: "vegan",
      restrictionIds: ["r1", "r2"],
      restrictionMatch: "any",
      lat: -34.6,
      lng: -58.4,
      radiusKm: 3,
      minLat: -35,
      minLng: -59,
      maxLat: -34,
      maxLng: -58,
      page: 2,
      pageSize: 100,
    });

    const { path: requestPath, params } = calls[0];
    assert.equal(requestPath, "/api/v1/public/branches/map");
    assert.deepEqual(params.getAll("restrictionIds"), ["r1", "r2"]);
    assert.equal(params.get("restrictionMatch"), "any");
    assert.equal(params.get("search"), "vegan");
    assert.equal(params.get("radiusKm"), "3");
    assert.equal(params.get("minLng"), "-59");
    assert.equal(params.get("page"), "2");
    assert.equal(params.get("pageSize"), "100");
  });

  it("no envía parámetros vacíos", async () => {
    handler = async () => json(200, page([], 1, 0, 0));
    await api.listMapBranches({ search: "", restrictionIds: [] });
    assert.equal(calls[0].url, "http://api.test/api/v1/public/branches/map");
  });

  it("recorre todas las páginas con pageSize 100 y no repite sedes", async () => {
    handler = async ({ params }) => {
      const current = Number(params.get("page"));
      assert.equal(params.get("pageSize"), "100");
      if (current === 1) return json(200, page([item("a"), item("b")], 1, 3, 5));
      if (current === 2) return json(200, page([item("b"), item("c")], 2, 3, 5));
      return json(200, page([item("d"), item("e")], 3, 3, 5));
    };

    const result = await api.listAllMapBranches({ restrictionIds: ["r1"], restrictionMatch: "all" });

    assert.deepEqual(result.items.map((entry) => entry.branchId), ["a", "b", "c", "d", "e"]);
    assert.equal(result.totalItems, 5);
    assert.equal(result.truncated, false);
    assert.equal(calls.length, 3);
    for (const call of calls) assert.deepEqual(call.params.getAll("restrictionIds"), ["r1"]);
  });

  it("marca el resultado como truncado en lugar de ocultar sedes en silencio", async () => {
    handler = async ({ params }) =>
      json(200, page([item(`p${params.get("page")}`)], Number(params.get("page")), 25, 2500));

    const result = await api.listAllMapBranches();

    assert.equal(calls.length, 10);
    assert.equal(result.truncated, true);
    assert.equal(result.totalItems, 2500);
  });

  it("una petición cancelada no completa y no queda pendiente", async () => {
    handler = ({ signal }) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason ?? new Error("abort"))));

    const controller = new AbortController();
    const pending = api.listAllMapBranches({}, { signal: controller.signal });
    controller.abort(new Error("reemplazada"));

    await assert.rejects(pending, /reemplazada/);
  });

  it("propaga el error HTTP 400 con su mensaje de usuario", async () => {
    handler = async () =>
      json(400, { title: "Error de validación", status: 400, detail: "restrictionMatch no es válido.", code: "General.Validation" });

    await assert.rejects(api.listAllMapBranches({}), (cause) => {
      assert.ok(cause instanceof errors.HttpError);
      assert.equal(map.mapErrorMessage(cause), "Los filtros seleccionados no son válidos.");
      return true;
    });
  });

  it("distingue falla de red, timeout y error del servidor", () => {
    assert.match(map.mapErrorMessage(new errors.NetworkError("x")), /conectar/);
    assert.match(map.mapErrorMessage(new errors.TimeoutError(1000)), /conectar/);
    assert.match(map.mapErrorMessage(new errors.HttpError(500, "Error", undefined)), /No pudimos cargar/);
  });
});

describe("estado de pantalla → parámetros", () => {
  const base = { search: "", restrictionIds: [], restrictionMatch: "all", user: null, radiusKm: 5, bounds: null };

  it("sin criterios no envía nada", () => {
    assert.deepEqual(map.buildMapFilters(base), {});
  });

  it("restrictionMatch=all por defecto y solo cuando hay restricciones", () => {
    assert.deepEqual(map.buildMapFilters({ ...base, restrictionIds: ["r1", "r2"] }), {
      restrictionIds: ["r1", "r2"],
      restrictionMatch: "all",
    });
    assert.equal(map.buildMapFilters({ ...base, restrictionMatch: "any" }).restrictionMatch, undefined);
    assert.equal(
      map.buildMapFilters({ ...base, restrictionIds: ["r1", "r2"], restrictionMatch: "any" }).restrictionMatch,
      "any",
    );
  });

  it("recorta la búsqueda y limita a 10 restricciones", () => {
    const ids = Array.from({ length: 12 }, (_, index) => `r${index}`);
    const filters = map.buildMapFilters({ ...base, search: "  pizza  ", restrictionIds: ids });
    assert.equal(filters.search, "pizza");
    assert.equal(filters.restrictionIds.length, 10);
  });

  it("la ubicación va con su radio y redondeada a ~100 m", () => {
    const filters = map.buildMapFilters({ ...base, user: { lat: -34.603722, lng: -58.381592 }, radiusKm: 3 });
    assert.deepEqual(filters, { lat: -34.604, lng: -58.382, radiusKm: 3 });
  });

  it("el área visible se limita al rango que acepta el API", () => {
    const filters = map.buildMapFilters({
      ...base,
      bounds: { minLat: -95, minLng: -200, maxLat: 95, maxLng: 250 },
    });
    assert.deepEqual(filters, { minLat: -90, minLng: -180, maxLat: 90, maxLng: 180 });
  });
});

describe("sede en el mapa", () => {
  it("usa branchId, establishment.id y establishment.slug", () => {
    const branch = map.toMapBranch(item("b1"));
    assert.equal(branch.id, "b1");
    assert.equal(branch.establishmentId, "e-b1");
    assert.equal(branch.establishmentSlug, "local-b1");
    assert.deepEqual(branch.position, [-34.6, -58.4]);
    assert.equal(branch.address, "Juncal 2124, Barrio Norte, Buenos Aires");
    assert.deepEqual(branch.restrictions[0], { id: "r1", name: "Sin TACC", level: "Parcial", certified: true });
  });

  it("foto: primaryImage (aunque isPrimary sea false) → logo → ninguna", () => {
    const image = { id: "i", url: "http://img/a.jpg", alternativeText: null, isPrimary: false, sortOrder: 0 };

    assert.equal(map.toMapBranch(item("a", { primaryImage: image })).imageUrl, "http://img/a.jpg");

    const withLogo = item("b", { establishment: { ...item("b").establishment, logoUrl: "http://img/logo.png" } });
    assert.equal(map.toMapBranch(withLogo).imageUrl, "http://img/logo.png");

    assert.equal(map.toMapBranch(item("c")).imageUrl, null);
    assert.equal(map.toMapBranch(item("d", { primaryImage: { ...image, url: null } })).imageUrl, null);
  });

  it("NoSchedule se muestra como horario no disponible, nunca como cerrado", () => {
    const status = view.availabilityView(map.toMapBranch(item("a")).availability);
    assert.equal(status.text, "Horario no disponible");
    assert.equal(status.open, false);

    const closed = view.availabilityView({ isOpen: false, status: "Closed", statusName: "Cerrado", opensAtLocal: "2026-12-22T09:00:00", closesAtLocal: null });
    assert.match(closed.text, /^Cerrado/);
  });

  it("la distancia solo existe si el backend la devolvió", () => {
    assert.equal(map.distanceLabel(null), null);
    assert.equal(map.distanceLabel(0.819), "0,8 km");
    assert.equal(map.toMapBranch(item("a", { distanceKm: 2.34 })).distanceKm, 2.34);
  });

  it("Cómo llegar usa las coordenadas reales; sin ellas, la dirección", () => {
    const located = map.toMapBranch(item("a"));
    assert.equal(map.directionsTo(located), "https://www.google.com/maps/dir/?api=1&destination=-34.6,-58.4");

    const unlocated = map.toMapBranch(item("b", { location: null }));
    assert.equal(unlocated.position, null);
    assert.match(map.directionsTo(unlocated), /destination=Juncal/);

    assert.equal(map.directionsTo(map.toMapBranch(item("c", { location: null, address: null }))), null);
  });
});

describe("ubicación del usuario", () => {
  it("traduce los códigos del navegador", () => {
    assert.equal(location.failureFromCode(1), "denied");
    assert.equal(location.failureFromCode(2), "unavailable");
    assert.equal(location.failureFromCode(3), "timeout");
  });

  it("cada falla tiene su propio mensaje", () => {
    const messages = ["denied", "unavailable", "timeout", "unsupported"].map(location.locationFailureMessage);
    assert.equal(new Set(messages).size, 4);
    assert.match(messages[0], /permiso/);
    assert.match(messages[2], /demasiado/);
  });
});
