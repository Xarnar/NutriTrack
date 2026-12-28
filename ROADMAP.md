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

- [ ] Crear repositorio vacío en GitHub y conectar `origin` (no hay `gh` CLI instalado).
- [ ] Exponer el esquema `nutritrack` en PostgREST desde el panel de Supabase (`pkxqfdkrenveiykskzyi`).
- [ ] Revisar y aprobar `DESIGN.md` tras ver las primeras pantallas en Sprint 1 (quitar marca `BORRADOR`).
- [ ] Definir si el login de Supabase en NutriTrack usará el mismo correo/usuario de S.A.R.A (recomendado: sí, RLS por `auth.uid()`).

## Plan por sprints

### Fase 0 — Base documental y repo *(actual)*
- [x] Auditar entorno local, carpeta y proyectos Supabase.
- [x] Decidir backend gratuito, identidad visual y tipografía.
- [x] Crear `.gitignore`, `README.md`, `AGENTS.md`, `DESIGN.md`, `ROADMAP.md` y reporte inicial.
- [ ] Inicializar repositorio Git local + primer commit + conectar GitHub.

### Sprint 1 — Base Expo + Tema + Navegación
- Scaffolding Expo + Expo Router + TypeScript (compatible con Android Expo Go y Web `output: "static"`).
- `app/+html.tsx` con `{headNodes}` y `{bodyNodes}` de `useServerDocumentContext()`.
- Configuración de fuentes (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`), tokens claro/oscuro de `DESIGN.md`.
- Navegación base (Hoy, Recetas, Despensa, Compras, Progreso/Metas) con estados vacíos reales.
- Validación de entorno con Zod + `.env.example` + scripts `typecheck`, `lint`, `test`.

### Sprint 2 — Dominio puro + Pruebas unitarias
- Esquemas Zod (`create` y `patch` explícitos **sin `.default(...)`**).
- Lógica pura desacoplada de UI:
  - Cálculo de progreso diario (`kcal`, proteína, agua, tendencia de peso) según meta (subir/mantener/bajar).
  - Motor *«¿Qué puedo cocinar hoy?»* (cruce inventario + tiempo disponible + stock).
  - Rotación para variar recetas y evitar repeticiones recientes.
  - Generador de lista de compras (plan de comidas − inventario).
- Pruebas unitarias completas del dominio.

### Sprint 3 — Esquema Supabase `nutritrack` + Auth + Outbox offline-first
- Migración `0001` exclusiva del esquema `nutritrack` (RLS en todas las tablas con `(select auth.uid())`, índices en FKs, validación anti-IDOR).
- Cliente Supabase tipado apuntando a `.schema('nutritrack')` sin secretos de servidor.
- Almacenamiento local + cola *outbox* idempotente con UUIDs `v4` y sincronización al recuperar red.
- Login/sesión con estados offline seguros.

### Sprint 4 — Pantallas core de registro rápido («Hoy» + Progreso)
- Flujo de 1–2 toques: `+250 ml` / `+500 ml` agua, repetir comida frecuente, registrar deposición (escala visual simple + nota opcional), registrar peso.
- Configuración de metas (preset subir de peso y masa muscular).
- Vista de tendencia de peso e historial diario.

### Sprint 5 — Despensa + Recetas + Compras
- CRUD de inventario (cantidades, unidades, vencimiento opcional, alertas de stock bajo).
- CRUD de recetas (ingredientes, pasos de cocina claros, `prep_minutes`, dificultad, `meal_prep_friendly`, macros estimados).
- Vista *«¿Qué puedo cocinar hoy?»* + rotación.
- Plan semanal simple y lista de compras generada (funcional offline en supermercado).

### Sprint 6 — Pulido, accesibilidad y deploy
- Auditoría de accesibilidad (WCAG AA, labels, `:focus-visible`) y seguridad (`security-audit`).
- Deploy de Expo Web en Vercel (CORS/env revisados).
- Build de APK Android con EAS Build (verificando `react-native-worklets` / `react-native-reanimated` si aplica).
