# Lyria Web

Aplicación web para **Lyria**, una plataforma orientada a la experiencia de usuario en el sector de alimentos y bebidas. SPA renderizada completamente en el cliente.

---

## Stack tecnológico

| Tecnología       | Versión / Detalle               |
| ---------------- | ------------------------------- |
| React            | 19                              |
| TypeScript       | ~6.0 (modo estricto)            |
| Vite             | 8                               |
| Tailwind CSS     | v4 (`@tailwindcss/vite`)        |
| Lucide React     | Iconos SVG como componentes     |

---

## Arquitectura

El proyecto sigue una **Feature-Based Architecture**: cada dominio funcional vive en su propia carpeta dentro de `src/features/` y es autónomo en componentes, hooks, tipos y vistas.

### Estructura de carpetas

```
src/
  core/             # Configuración global: estilos, assets, App.tsx
    styles/         # Estilos globales (global.css con Tailwind)
  assets/           # Imágenes, fuentes y recursos estáticos
  layouts/          # Layouts globales (AppShell)
  features/         # Módulos funcionales por dominio
    home/           # Feature: pantalla de inicio
      components/   # Componentes UI de la feature
      data/         # Datos mock
      domain/       # Tipos del dominio
      HomeScreen.tsx
      index.ts
  main.tsx          # Entry point
```

### Convención interna de cada feature

```
features/NombreFeature/
  components/   # Componentes UI específicos
  hooks/        # Custom hooks
  types/        # Tipos TypeScript
  views/        # Vistas / páginas
  routes.ts     # Rutas (cuando se configure routing)
  index.ts      # Barrel export
```

---

## Instalación

```bash
# Clonar el repositorio
git clone <url-del-repositorio>
cd lyria-web

# Instalar dependencias
npm install
```

---

## Comandos disponibles

```bash
npm run dev       # Servidor de desarrollo con HMR
npm run build     # Type-check (tsc) + build de producción
npm run lint      # Revisión de código con ESLint
npm run preview   # Vista previa del build de producción
```

---

## Estado actual

- Navegación por estado en `src/core/App.tsx` (sin librería de routing). Sin estado global.
- Cliente HTTP único: `src/core/http/apiClient.ts`. Sesión: `src/core/auth/authSession.ts`.
- Seguridad de la cuenta integrada con el backend (ver la sección siguiente).
- Pantallas de comunidad, planes, soporte, mapa, favoritos y reseñas siguen con datos locales o mock (fuera del alcance de la integración de seguridad).

---

## Seguridad y sesiones (integración con el backend)

Contratos consumidos (base `/api/v1`; referencia: `docs/api/frontend-contract-inventory.md` del repositorio del backend):

| Funcionalidad | Endpoint | Auth |
| --- | --- | --- |
| Registro | `POST /mobile/registrations` | Público |
| Verificar correo / reenviar código | `POST /auth/email-verification/confirm` · `/resend` | Público |
| Login | `POST /auth/login` | Público |
| Renovar tokens (rotación de un solo uso) | `POST /auth/refresh` | Público |
| Cerrar sesión | `POST /auth/logout` | Público |
| Usuario autenticado / perfil | `GET /users/me` · `PUT /users/{userId}` | Bearer |
| Restricciones propias | `GET /users/{userId}/restrictions` | Bearer |
| Cambiar contraseña | `PATCH /users/me/password` | Bearer |
| Cambiar correo | `POST /users/me/email-change/request` · `/confirm` | Bearer |
| Recuperar contraseña | `POST /auth/password-reset/request` · `/confirm` | Público |

Comportamiento de la sesión:

- Los tokens se guardan en `localStorage` (clave `lyria.auth.session`). Las contraseñas y los códigos nunca se guardan.
- Las peticiones autenticadas usan `withAuth()`. Ante un 401 se renueva una sola vez (compartida entre peticiones y pestañas) y se repite la petición una vez. Un 403 no renueva ni cierra la sesión. Los errores de red o de servidor no se reintentan.
- Al arrancar, el splash restaura la sesión guardada (renueva y valida con `GET /users/me`): sin sesión → welcome; sesión válida → home; sesión inválida → login.
- `endSession(motivo)` termina la sesión localmente. Cambiar contraseña, cambiar correo y restablecerla la invalidan en todos los dispositivos: se vuelve al login con un aviso.
- Contraseña nueva: 8–128 caracteres (registro, cambio y recuperación). Código: 6 dígitos, tratado como texto.

---

## Pruebas

```bash
node --test tests/auth/session.test.mjs tests/auth/accountSecurity.test.mjs tests/auth/registerPassword.test.mjs
```

Usan `node:test` y `vite` (`ssrLoadModule`), con `fetch` y `localStorage` simulados: no requieren backend ni navegador. Cubren renovación y rotación de tokens, concurrencia, 401/403, logout, los cinco endpoints de seguridad, validaciones y la política de contraseña. No hay pruebas de componentes React.

---

## Estado de la integración y pendientes de despliegue

- Validado de forma automatizada (65 pruebas) y en un navegador real (Chrome) contra un **backend simulado**. **No se ha validado contra el backend real.**
- El backend debe tener aplicadas las migraciones `AddEmailChangeRequests` y `AddPasswordResetRequests`; sin ellas el cambio de correo y la recuperación de contraseña responden 500.
- El backend debe exponer `Retry-After` por CORS (`Access-Control-Expose-Headers`) para que el navegador lo lea; si no, la interfaz usa los límites documentados como orientación.
- HTTPS obligatorio en el despliegue: los códigos, contraseñas y tokens viajan en el cuerpo.
- Pendiente de validar con cuentas de prueba reales: el flujo completo con correos y la invalidación de sesiones en todos los dispositivos.

---

## Reglas de desarrollo

- TypeScript en modo estricto (`noUnusedLocals`, `noUnusedParameters`).
- Usar clases utilitarias de Tailwind; evitar CSS global innecesario.
- Cada feature es autónoma: no importar directamente entre features.
- Si algo es compartido entre features, evaluar si pertenece a `core/`.
- No agregar dependencias sin justificación.
- No crear carpetas globales `components/`, `hooks/`, `types/` o `pages/` en `src/`.

---

## Validaciones antes de subir cambios

Antes de hacer push, asegurarse de que pasen:

```bash
npm run build     # Debe compilar sin errores
npm run lint      # Debe pasar sin warnings ni errores
node --test tests/auth/session.test.mjs tests/auth/accountSecurity.test.mjs tests/auth/registerPassword.test.mjs
```

---

## Variables de entorno

- `VITE_API_BASE_URL`: URL base del API (ver `.env.example`). Se lee en `src/core/config/env.ts`.
- `.env` y `.env.*` no se versionan; `.env.example` sí.
- En Vite, las variables públicas deben usar el prefijo `VITE_`.
- Para apuntar a otro API sin tocar archivos: `VITE_API_BASE_URL=http://localhost:4010 npm run dev` (en PowerShell: `$env:VITE_API_BASE_URL="http://localhost:4010"; npm run dev`).

---

## Licencia

Proyecto privado. Todos los derechos reservados.
