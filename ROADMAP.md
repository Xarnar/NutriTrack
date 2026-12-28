# ROADMAP.md — NutriTrack

## Decisiones tomadas

| Fecha | Tema | Decisión | Motivo |
|---|---|---|---|
| 2026-12-28 | Stack frontend | **Expo + Expo Router + TypeScript** (Android + Web en Vercel) | Un solo código para registro rápido en móvil y planificación cómoda en Web |
| 2026-12-28 | Arquitectura de datos | **Offline-first** (UUIDs `v4` en cliente + caché local + outbox) | Funcionar en cocina y supermercado sin depender de señal |
| 2026-12-28 | Backend gratuito | **Esquema `nutritrack` dentro del Supabase de `S.A.R.A` (`pkxqfdkrenveiykskzyi`)** con RLS estricta | Evita crear un 3.er proyecto gratuito (límite 2/2 activo), reutiliza Auth/RLS/Outbox y mantiene aislamiento total de `public` |
| 2026-12-28 | Preset inicial de meta | **Subir de peso y masa muscular** (con soporte configurable para mantener/bajar) | Alineado al uso principal personal; seguimiento no médico |
| 2026-12-28 | Preparación S.A.R.A | Campos limpios (`prep_minutes`, dificultad, `meal_prep_friendly`, estado, UUIDs) | Listo para futura integración sin acoplar hoy |
| 2026-12-28 | Identidad visual | Cocina cálida y sobria: lino `#FAF7F2`, albahaca `#2D6A4F`, terracota `#C96A2B` + oscuro carbón | Cálido, preciso y despejado; evita estética fitness agresiva |
| 2026-12-28 | Tipografía | `Fraunces` + `Plus Jakarta Sans` + `JetBrains Mono` | Carácter de recetario moderno + lectura limpia + números alineados |
| 2026-12-28 | Fuera del MVP | Escáner de códigos de barras, IA nutricional, bases de datos comerciales masivas | Evitar sobre-ingeniería y mantener el MVP ágil |

## Pendientes antes de programar / desplegar

- [x] Crear repositorio vacío en GitHub y conectar `origin`.
- [x] Exponer el esquema `nutritrack` en PostgREST desde el panel de Supabase (`pkxqfdkrenveiykskzyi`).
- [ ] Revisar y aprobar `DESIGN.md` tras inspeccionar visualmente las pantallas en móvil/web (quitar marca `BORRADOR`).
- [ ] Definir y conectar el login de Supabase en NutriTrack (Auth + `flushOutbox`) cuando se active la sincronización remota.

## Plan por sprints

### Fase 0 — Base documental y repo *(completada)*
- [x] Auditar entorno local, carpeta y proyectos Supabase.
- [x] Decidir backend gratuito, identidad visual y tipografía.
- [x] Crear `.gitignore`, `README.md`, `AGENTS.md`, `DESIGN.md`, `ROADMAP.md` y reporte inicial.
- [x] Inicializar repositorio Git local + primer commit + conectar GitHub.

### Sprint 1 — Base Expo + Tema + Navegación *(completado)*
- [x] Scaffolding Expo SDK 58 + Expo Router + TypeScript (compatible con Android Expo Go y Web `output: "static"`).
- [x] `app/+html.tsx` con `{headNodes}` y `{bodyNodes}` de `useServerDocumentContext()`.
- [x] Configuración de fuentes (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`), tokens claro/oscuro de `DESIGN.md`.
- [x] Navegación base (Hoy, Recetas, Despensa, Compras, Progreso/Metas) con estados vacíos reales.
- [x] Validación de entorno con Zod + `.env.example` + scripts `typecheck`, `lint`, `test` y `build:web`.

### Sprint 2 — Dominio puro + Pruebas unitarias *(completado)*
- [x] Esquemas Zod v4 (`create` y `patch` explícitos **sin `.default(...)`**) + `createClientId()` (UUID `v4`).
- [x] Lógica pura desacoplada de UI:
  - [x] Cálculo de progreso diario (`kcal`, proteína, agua, tendencia de peso) según meta (subir/mantener/bajar).
  - [x] Motor *«¿Qué puedo cocinar hoy?»* (cruce inventario + tiempo disponible + stock).
  - [x] Rotación para variar recetas y evitar repeticiones recientes (`last_cooked_at`).
  - [x] Generador de lista de compras (plan de comidas − inventario).
- [x] Pruebas unitarias completas del dominio (`28/28` pruebas aprobadas en 13 suites).

### Sprint 3 — Esquema Supabase `nutritrack` + Auth + Outbox offline-first *(completado)*
- [x] Migración `0001_nutritrack_schema.sql` exclusiva del esquema `nutritrack` aplicada en Supabase (`pkxqfdkrenveiykskzyi`, RLS en las 8 tablas con `(select auth.uid())`, índices en FKs, validación anti-IDOR).
- [x] Cliente Supabase tipado apuntando a `.schema('nutritrack')` sin secretos de servidor.
- [x] Almacenamiento local + cola *outbox* idempotente con UUIDs `v4` (`expo-crypto` en Android nativo).
- [x] Esquema `nutritrack` expuesto en **Project Settings → Data API → Exposed schemas**.
- [x] Auth/sesión en el cliente y sincronización real (`flushOutbox` + `pullUserSnapshot`) probados en Web y Android.

### Sprint 4 — Pantallas core de registro rápido («Hoy» + Progreso) *(completado)*
- [x] Flujo de 1–2 toques: `+250 ml` / `+500 ml` agua, repetir comida frecuente, registrar deposición (escala visual simple + nota opcional), registrar peso.
- [x] Configuración de metas (preset subir de peso y masa muscular; soporte `gain | maintain | lose`).
- [x] Vista de tendencia de peso (7 y 30 días) e historial diario.

### Sprint 5 — Despensa + Recetas + Compras *(completado)*
- [x] CRUD de inventario (cantidades, unidades, vencimiento opcional, alertas de stock bajo, ajustes `-1`/`+1`).
- [x] CRUD de recetas (ingredientes dinámicos, pasos de cocina claros, `prep_minutes`, dificultad, `meal_prep_friendly`, macros estimados).
- [x] Vista *«¿Qué puedo cocinar hoy?»* + rotación anti-repetición (`markRecipeCooked`).
- [x] Plan de comidas y lista de compras generada (funcional offline en supermercado + traslado a despensa).

### Sprint 6 — Pulido, accesibilidad y deploy *(completado)*
- [x] **Sprint 6P:** «Hoy» rediseñado en cuadrícula 2×2, deposición en 1 toque («Sí, fui hoy» + detalle opcional), auto-sync al volver (`AppState` / `visibilitychange` / `focus`), pull-to-refresh y catálogo local de 42 alimentos en español (`63/63` pruebas).
- [x] **Sprint 6B:** Íconos oficiales (`assets/icon.png`, `adaptive-icon.png`, `favicon.png`), `vercel.json`, `eas.json` (`preview` APK), auditoría de seguridad/accesibilidad (`0` hallazgos) y `DESIGN.md` `APROBADO — v1.0`.
- [ ] Verificar deploy Web en Vercel y primer APK Android vía EAS Build.
