# AGENTS.md — Reglas obligatorias de NutriTrack

Todo agente que trabaje en este repositorio debe leer este archivo y `DESIGN.md` antes de crear o modificar código.

## 1. Idioma y convenciones

- **100% español** en interfaz de usuario (UI), documentación, mensajes de error para usuario, commits y reportes.
- Los identificadores técnicos de código (tipos, tablas, columnas, helpers) pueden usar inglés técnico consistente o español sin tildes; **no mezclar ambos dentro del mismo módulo**.
- Nunca uses texto de relleno (*lorem ipsum*) ni claims de marketing vacíos.

## 2. Arquitectura y ecosistema (S.A.R.A / CineShelf)

- **App independiente primero:** NutriTrack es dueña de sus datos y su UX. No acoples ni importes código de `S.A.R.A` o `CineShelf`.
- **Preparación ligera para S.A.R.A:** mantén siempre limpios en recetas/planes los campos `prep_minutes`, `difficulty` (`quick | medium | elaborate` mapeado a `rápida | media | elaborada`), `meal_prep_friendly`, `status` y **UUIDs `v4` estables generados en cliente**. No construyas integraciones ni webhooks hacia S.A.R.A todavía.
- **Modular por *feature*:** separa la lógica pura de dominio (cálculos de metas, cruce inventario ↔ recetas, rotación, lista de compras, outbox) de los componentes de UI. La lógica de dominio debe poder probarse con tests unitarios sin renderizar React Native.
- **Offline-first:** las escrituras del usuario deben funcionar sin red mediante UUIDs `v4` en cliente, caché local y cola *outbox* idempotente.
- **Expo Router / Web estática:** en Expo SDK 58+ con `output: "static"`, `app/+html.tsx` **debe** renderizar `{children}`, `{...htmlAttributes}`, `{...bodyAttributes}`, `{headNodes}` y `{bodyNodes}` de `useServerDocumentContext()`.
- **Dependencias ligeras:** antes de añadir un paquete nuevo, verifica compatibilidad con el SDK de Expo instalado (y vigila `react-native-worklets` / `react-native-reanimated` en `bundledNativeModules.json` si se usa EAS Build Android).

## 3. Seguridad obligatoria

- **Secretos:** nunca hardcodees claves API, tokens, contraseñas ni URLs privadas. Usa `.env` (ignorado por Git) y mantén `.env.example` sin valores reales. Valida variables de entorno al arrancar con **Zod**.
- **Supabase cliente:** **nunca** incluyas `service_role` ni secretos de servidor en el código cliente móvil/web.
- **Validación con Zod:** valida toda entrada de usuario y payloads de red con Zod. Para actualizaciones parciales (`PATCH`), define **esquemas explícitos SIN `.default(...)`** (en Zod v4, `.partial()` conserva defaults y puede sobrescribir columnas omitidas).
- **Esquema Postgres `nutritrack`:**
  - Todas las tablas, tipos y funciones de NutriTrack viven **exclusivamente en el esquema `nutritrack`** del proyecto Supabase `S.A.R.A` (`pkxqfdkrenveiykskzyi`). **Prohibido tocar el esquema `public` de S.A.R.A.**
  - **RLS habilitada en todas las tablas** desde la migración `0001`.
  - Políticas explícitas por operación (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) usando `(select auth.uid())`.
  - Validación cruzada de FKs (anti-IDOR) e índices cubriendo todas las FKs.
  - Consultas parametrizadas / SDK oficial; nunca concatenar SQL.
- **Seguridad Web:** sin `dangerouslySetInnerHTML`, `innerHTML` ni enlaces externos sin validar protocolo `http:`/`https:`.
- **Errores:** nunca devolver stack traces ni detalles internos de BD en mensajes al usuario.

## 4. Diseño y accesibilidad

- Lee `DESIGN.md` antes de crear o editar cualquier pantalla.
- Usa únicamente los tokens de color y fuentes definidos en `DESIGN.md`.
- Contraste mínimo **WCAG AA** (`>= 4.5:1` en texto normal).
- Asigna `accessibilityLabel` (móvil) / `<label>` o `aria-label` (web) a todo input y botón de icono.
- Foco visible en Web (`:focus-visible`).
- Sin gradientes morados/neón, sin *glassmorphism*, sin animaciones decorativas ni librerías de movimiento salvo solicitud explícita.
- Revisa siempre los estados reales: carga, vacío, error, offline y responsive móvil/web.

## 5. Flujo de trabajo, Git y reportes

- **No hagas `git push`** ni acciones destructivas sin confirmación explícita del usuario.
- Al finalizar cada sprint o tarea asignada, ejecuta las verificaciones aplicables (`typecheck`, `lint`, `test`, build) y guarda un reporte en `reportes/AAAA-MM-DD-tema-corto.md` con:
  1. Objetivo / encargo recibido
  2. Resumen ejecutivo (3–5 viñetas)
  3. Hallazgos / diseño / implementación detallada
  4. Resultados exactos de verificación
  5. Decisiones pendientes, riesgos y próximos pasos
