/**
 * Pruebas focalizadas: listado y detalle real de establecimientos.
 *
 * Misma infraestructura que `tests/auth/*` (`node:test` + `vite` con `fetch`
 * simulado). Las pantallas React no se montan.
 *
 * Ejecutar:  node --test tests/restaurants/restaurants.test.mjs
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

globalThis.fetch = async (url) => {
  const parsed = new URL(url);
  const call = { url: String(url), path: parsed.pathname, search: parsed.search };
  calls.push(call);
  return handler(call);
};

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let server;
let api;
let hook;
let filters;
let view;
let store;
let match;
let mapBranches;

before(async () => {
  server = await createServer({
    root,
    logLevel: "silent",
    appType: "custom",
    server: { middlewareMode: true },
    define: { "import.meta.env.VITE_API_BASE_URL": JSON.stringify("http://api.test") },
  });
  api = await server.ssrLoadModule("/src/features/restaurants/services/establishments.api.ts");
  hook = await server.ssrLoadModule("/src/features/restaurants/hooks/useRestaurants.ts");
  filters = await server.ssrLoadModule("/src/features/home/domain/filterRestaurants.ts");
  view = await server.ssrLoadModule("/src/features/restaurants/domain/establishmentView.ts");
  store = await server.ssrLoadModule("/src/features/restaurants/services/establishmentsStore.ts");
  match = await server.ssrLoadModule("/src/features/home/domain/matchRestaurants.ts");
  mapBranches = await server.ssrLoadModule("/src/features/map/useMapBranches.ts");
});

after(async () => {
  await server.close();
});

beforeEach(() => {
  calls = [];
  handler = async () => new Response(null, { status: 500 });
});

const SIN_TACC = { id: "id-tacc", name: "Sin TACC" };
const VEGANO = { id: "id-vegano", name: "Vegano" };
const VEGETARIANO = { id: "id-veggie", name: "Vegetariano" };

const summary = (overrides) => ({
  id: "e1",
  name: "Café",
  slug: "cafe",
  description: null,
  logoUrl: null,
  primaryImageUrl: null,
  category: null,
  branchCount: 1,
  openBranchCount: 0,
  hasOpenBranch: false,
  cities: ["Buenos Aires"],
  services: [],
  restrictions: [],
  ...overrides,
});

describe("toRestaurant", () => {
  it("prioriza primaryImageUrl, luego logoUrl y no inventa foto", () => {
    const both = hook.toRestaurant(summary({ primaryImageUrl: "p.jpg", logoUrl: "l.png" }));
    const logo = hook.toRestaurant(summary({ logoUrl: "l.png" }));
    const none = hook.toRestaurant(summary());

    assert.equal(both.photo, "p.jpg");
    assert.equal(logo.photo, "l.png");
    assert.equal(none.photo, null);
  });

  it("conserva ids de restricciones, ciudades y sedes; hasOpenBranch=false no es «Cerrado»", () => {
    const closed = hook.toRestaurant(
      summary({ restrictions: [SIN_TACC], branchCount: 3, cities: [" Rosario "] }),
    );
    const open = hook.toRestaurant(summary({ hasOpenBranch: true }));

    assert.deepEqual(closed.restrictions, [SIN_TACC]);
    assert.deepEqual(closed.diets, ["Sin TACC"]);
    assert.deepEqual(closed.cities, ["Rosario"]);
    assert.equal(closed.branchCount, 3);
    assert.equal(closed.isOpen, undefined);
    assert.equal(closed.rating, null);
    assert.equal(open.isOpen, true);
  });
});

describe("listAllEstablishments", () => {
  it("recorre todas las páginas de GET /api/v1/public/establishments", async () => {
    handler = async ({ search }) => {
      const page = Number(new URLSearchParams(search).get("page"));
      return json(200, {
        items: [summary({ id: `e${page}` })],
        page,
        pageSize: 100,
        totalItems: 2,
        totalPages: 2,
      });
    };

    const all = await api.listAllEstablishments();

    assert.deepEqual(all.map((item) => item.id), ["e1", "e2"]);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].path, "/api/v1/public/establishments");
    assert.equal(new URLSearchParams(calls[0].search).get("pageSize"), "100");
  });

  it("propaga el error en lugar de devolver datos alternativos", async () => {
    handler = async () => json(500, { title: "boom" });
    await assert.rejects(() => api.listAllEstablishments());
  });
});

describe("getEstablishmentBySlug", () => {
  it("consulta el detalle por slug codificado", async () => {
    handler = async () => json(200, { id: "e1", branches: [] });
    await api.getEstablishmentBySlug("café sin tacc");
    assert.equal(calls[0].path, "/api/v1/public/establishments/caf%C3%A9%20sin%20tacc");
  });
});

describe("búsqueda y filtrado", () => {
  const items = [
    summary({
      id: "a",
      name: "Árbol Verde",
      description: "Cocina natural y orgánica",
      cities: ["Córdoba"],
      restrictions: [SIN_TACC, VEGANO],
    }),
    summary({
      id: "b",
      name: "Pizzería Don José",
      description: "Pizzas al horno de barro",
      cities: ["Buenos Aires"],
      restrictions: [VEGETARIANO, SIN_TACC],
    }),
    summary({ id: "c", name: "Sin restricciones", restrictions: [] }),
  ];

  const restaurants = () => items.map((item) => hook.toRestaurant(item));
  const ids = (list) => list.map((item) => item.id);

  it("normaliza mayúsculas, tildes y espacios", () => {
    assert.equal(filters.normalizeText("  ÁRBOL   Verde "), "arbol verde");
    assert.equal(filters.normalizeText(null), "");
  });

  it("busca por nombre, descripción y ciudad, con o sin tildes y parcial", () => {
    const all = restaurants();
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "arbol")), ["a"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "ÁRB")), ["a"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "organica")), ["a"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "cordoba")), ["a"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "jose pizz")), ["b"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "zzz")), []);
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "   ")), ["a", "b", "c"]);
  });

  it("exige todas las restricciones elegidas (AND) y compara por id", () => {
    const all = restaurants();
    assert.deepEqual(ids(filters.filterRestaurants(all, [], "")), ["a", "b", "c"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, ["id-tacc"], "")), ["a", "b"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, ["id-tacc", "id-vegano"], "")), ["a"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, ["id-vegano", "id-veggie"], "")), []);
    // El nombre no basta: solo cuenta el identificador.
    assert.deepEqual(ids(filters.filterRestaurants(all, ["Sin TACC"], "")), []);
  });

  it("combina la búsqueda con las restricciones", () => {
    const all = restaurants();
    assert.deepEqual(ids(filters.filterRestaurants(all, ["id-tacc"], "pizzeria")), ["b"]);
    assert.deepEqual(ids(filters.filterRestaurants(all, ["id-vegano"], "pizzeria")), []);
  });
});

describe("vista del detalle", () => {
  it("indica «Horario no disponible» cuando el estado es NoSchedule", () => {
    const result = view.availabilityView({
      isOpen: false,
      status: "NoSchedule",
      statusName: "Horario no disponible",
      opensAtLocal: null,
      closesAtLocal: null,
    });
    assert.equal(result.text, "Horario no disponible");
    assert.equal(result.open, false);
    assert.equal(result.hours, null);
    assert.equal(view.availabilityView(null).text, "Horario no disponible");
  });

  it("usa availability para estado y horario reales", () => {
    const open = view.availabilityView({
      isOpen: true,
      status: "Open",
      statusName: "Abierto",
      opensAtLocal: "2026-12-20T12:00:00",
      closesAtLocal: "23:30",
    });
    assert.equal(open.text, "Abierto · Cierra 23:30");
    assert.equal(open.hours, "12:00 – 23:30");

    const closed = view.availabilityView({
      isOpen: false,
      status: "Closed",
      statusName: "Cerrado",
      opensAtLocal: "19:00",
      closesAtLocal: "23:00",
    });
    assert.equal(closed.text, "Cerrado · Abre 19:00");
  });

  it("nombra los niveles de cumplimiento del backend", () => {
    const level = (complianceLevel, complianceLevelName = null) =>
      view.complianceLabel({
        id: "x",
        name: "n",
        description: null,
        complianceLevel,
        complianceLevelName,
        isCertified: false,
        observation: null,
      });
    assert.equal(level(1), "Garantizado");
    assert.equal(level(2), "Parcial");
    assert.equal(level(3), "Bajo solicitud");
    assert.equal(level(2, "Parcial"), "Parcial");
    assert.equal(level(9), null);
  });

  it("solo enlaza URLs http(s) y normaliza Instagram", () => {
    assert.equal(view.safeWebUrl("javascript:alert(1)"), null);
    assert.equal(view.safeWebUrl("example.com/menu"), "https://example.com/menu");
    assert.equal(view.safeWebUrl(null), null);
    assert.deepEqual(view.instagramView("@lyria.ok"), {
      handle: "lyria.ok",
      url: "https://instagram.com/lyria.ok",
    });
    assert.equal(view.instagramView("https://www.instagram.com/lyria/").handle, "lyria");
    assert.equal(view.instagramView("no valido!"), null);
  });

  it("arma dirección, galería y mapa sin inventar datos", () => {
    assert.equal(
      view.addressLine({
        street: "Costa Rica",
        number: "5893",
        addressComplement: null,
        neighborhood: "Palermo",
        city: "Buenos Aires",
        province: null,
        postalCode: null,
        country: null,
      }),
      "Costa Rica 5893, Palermo, Buenos Aires",
    );
    assert.equal(view.addressLine(null), null);

    const branch = {
      id: "b",
      name: "s",
      address: null,
      location: null,
      contact: null,
      restrictions: [],
      availability: null,
      images: [
        { id: "2", url: "b.jpg", alternativeText: null, isPrimary: false, sortOrder: 1 },
        { id: "1", url: "a.jpg", alternativeText: null, isPrimary: true, sortOrder: 5 },
      ],
    };
    const detail = {
      id: "e",
      name: "n",
      slug: "n",
      description: null,
      website: null,
      instagram: null,
      logoUrl: "logo.png",
      branches: [branch],
    };

    assert.deepEqual(view.galleryUrls(detail), ["a.jpg", "b.jpg"]);
    assert.deepEqual(view.galleryUrls({ ...detail, branches: [] }), ["logo.png"]);
    assert.deepEqual(view.galleryUrls({ ...detail, logoUrl: null, branches: [] }), []);
    assert.equal(
      view.directionsUrl({ ...branch, location: { latitude: -34.5, longitude: -58.4 } }).includes("-34.5,-58.4"),
      true,
    );
    assert.equal(view.directionsUrl(branch), null);
  });
});

describe("listado compartido entre pantallas", () => {
  const onePage = () =>
    json(200, { items: [summary({ id: "s1" })], page: 1, pageSize: 100, totalItems: 1, totalPages: 1 });

  it("reutiliza la petición en curso y el resultado reciente", async () => {
    handler = async () => onePage();

    const [a, b] = await Promise.all([store.loadEstablishments({ force: true }), store.loadEstablishments()]);
    assert.equal(calls.length, 1);
    assert.equal(a, b);

    await store.loadEstablishments();
    assert.equal(calls.length, 1);

    await store.loadEstablishments({ force: true });
    assert.equal(calls.length, 2);
  });

  it("propaga el fallo sin datos alternativos y permite reintentar", async () => {
    handler = async () => json(500, {});
    await assert.rejects(() => store.loadEstablishments({ force: true }));

    handler = async () => onePage();
    const items = await store.loadEstablishments({ force: true });
    assert.equal(items[0].id, "s1");
  });
});

describe("recomendados y mapa con datos reales", () => {
  it("ordena los recomendados por restricciones propias, comparando ids", () => {
    const list = [
      summary({ id: "a", name: "B", restrictions: [VEGANO] }),
      summary({ id: "b", name: "A", restrictions: [VEGANO, SIN_TACC] }),
      summary({ id: "c", name: "C", restrictions: [VEGETARIANO] }),
    ].map((item) => hook.toRestaurant(item));

    const result = match.matchRestaurants(list, ["id-vegano", "id-tacc"]);
    assert.deepEqual(result.map((item) => item.restaurant.id), ["b", "a"]);
    assert.equal(match.matchRestaurants(list, ["Vegano"]).length, 0);
    assert.equal(match.matchRestaurants(list, []).length, 3);
  });

  it("las sedes sin coordenadas no se ubican y conservan los ids reales", () => {
    const branch = (id, location) => ({
      id,
      name: null,
      address: null,
      location,
      contact: null,
      restrictions: [
        { id: "id-tacc", name: "Sin TACC", description: null, complianceLevel: 3, complianceLevelName: null, isCertified: false, observation: null },
      ],
      images: [],
      availability: { isOpen: false, status: "NoSchedule", statusName: "Horario no disponible", opensAtLocal: null, closesAtLocal: null },
    });

    const result = mapBranches.toMapBranches({
      id: "e1",
      name: "Café",
      slug: "cafe",
      description: null,
      website: null,
      instagram: null,
      logoUrl: null,
      branches: [branch("b1", { latitude: -34.6, longitude: -58.4 }), branch("b2", null)],
    });

    assert.deepEqual(result[0].position, [-34.6, -58.4]);
    assert.equal(result[1].position, null);
    assert.equal(result[0].establishmentId, "e1");
    assert.equal(result[0].establishmentSlug, "cafe");
    assert.equal(result[0].restrictions[0].level, "Bajo solicitud");
    assert.equal(result[0].imageUrl, null);
  });
});

describe("estado de navegación del listado", () => {
  let nav;
  before(async () => {
    nav = await server.ssrLoadModule("/src/features/home/domain/listNavigation.ts");
  });

  const tacc = { id: "id-tacc", label: "Sin TACC" };

  it("cargar más conserva filtros y texto y suma una tanda", () => {
    let state = nav.withSelected(nav.initialListNav("u1"), [tacc]);
    state = nav.withQuery(state, "árbol");
    state = nav.withMore(nav.withMore(state));

    assert.equal(state.visible, nav.PAGE_SIZE * 3);
    assert.deepEqual(state.selected, [tacc]);
    assert.equal(state.query, "árbol");
  });

  it("cambiar el texto o las restricciones reinicia la paginación", () => {
    const loaded = nav.withMore(nav.withMore(nav.withSelected(nav.initialListNav("u1"), [tacc])));
    assert.equal(loaded.visible, nav.PAGE_SIZE * 3);

    const byQuery = nav.withQuery(loaded, "pizza");
    assert.equal(byQuery.visible, nav.PAGE_SIZE);
    assert.deepEqual(byQuery.selected, [tacc]);

    const byRestrictions = nav.withSelected(loaded, []);
    assert.equal(byRestrictions.visible, nav.PAGE_SIZE);
    assert.equal(byRestrictions.query, loaded.query);
  });

  it("el estado se conserva para la misma cuenta y se reinicia al cambiar de cuenta", () => {
    const state = nav.withMore(nav.withQuery(nav.withSelected(nav.initialListNav("u1"), [tacc]), "x"));

    assert.equal(nav.forAccount(state, "u1"), state);

    const other = nav.forAccount(state, "u2");
    assert.equal(other.ownerId, "u2");
    assert.deepEqual(other.selected, []);
    assert.equal(other.query, "");
    assert.equal(other.visible, nav.PAGE_SIZE);
  });

  it("recuerda el scroll solo de su cuenta y lo olvida al reiniciar", () => {
    nav.forgetScroll();
    assert.equal(nav.recalledScroll("u1"), 0);

    nav.rememberScroll("u1", 640);
    assert.equal(nav.recalledScroll("u1"), 640);
    assert.equal(nav.recalledScroll("u2"), 0);

    nav.forgetScroll();
    assert.equal(nav.recalledScroll("u1"), 0);
  });
});
