# NutriTrack

App personal de nutrición, alimentación diaria, inventario de despensa, recetas y lista de compras.  
Diseñada para **mínima fricción en móvil** (registro en 1–2 toques) y **planificación cómoda en Web**.

> **Nota:** NutriTrack es una herramienta de seguimiento personal y organización culinaria, **no** constituye consejo médico ni nutricional profesional.

## Estado actual

- **Fase:** Sprint 6B completado — íconos oficiales generados y enlazados, configuración lista para deploy Web en Vercel (`vercel.json`), configuración de APK Android en EAS Build (`eas.json`) y auditoría final de seguridad y accesibilidad aprobada.
- **Repositorio:** conectado a `https://github.com/Xarnar/NutriTrack.git` (`main`).
- **Siguiente paso:** ejecutar deploy en Vercel y generar el primer APK de prueba con `eas build --platform android --profile preview`.

## Stack principal

- **Frontend multiplataforma:** Expo + Expo Router + TypeScript (un solo código para Android y Web)
  - Android: Expo Go (desarrollo) + APK vía EAS Build
  - Web: Expo Web desplegado en Vercel (`output: "static"`)
- **Offline-first:** UUIDs `v4` generados en cliente + caché local + cola *outbox*
- **Backend / Sync:** Esquema Postgres separado **`nutritrack`** dentro del proyecto Supabase de **S.A.R.A** (`pkxqfdkrenveiykskzyi`), con **RLS estricta** por usuario (`(select auth.uid())`)
- **Validación:** Zod (incluyendo validación de variables de entorno al arrancar)

## Funciones del MVP

- **Seguimiento diario (1–2 toques):**
  - Comidas consumidas (con duplicado rápido de comidas frecuentes)
  - Agua bebida (botones rápidos como `+250 ml`)
  - Deposiciones (escala visual simple + nota opcional)
  - Progreso de peso y tendencia
- **Metas configurables:** soporta subir, mantener o bajar de peso; **preset inicial:** subir de peso y masa muscular (superávit calórico `kcal`, proteína, agua y tendencia de peso).
- **Inventario de alimentos:** cantidades, unidades, fecha de vencimiento opcional y alertas de stock bajo.
- **Recetas:** ingredientes, pasos claros para aprender a cocinar, porciones, `prep_minutes`, dificultad (`rápida | media | elaborada`), etiqueta `meal_prep_friendly` y valores nutricionales estimados.
- **Motor para no repetir comidas:**
  - *«¿Qué puedo cocinar hoy?»* cruzando inventario disponible + tiempo disponible
  - Rotación para descubrir y variar recetas
  - Lista de compras generada automáticamente (plan de comidas − inventario)
- **Preparación ligera para S.A.R.A:** datos limpios (`prep_minutes`, dificultad, `meal_prep_friendly`, estado y UUIDs estables) sin integraciones ni acoplamiento todavía.

### Fuera del MVP

- Escáner de códigos de barras
- IA nutricional
- Bases de datos comerciales masivas de alimentos

## Requisitos locales

- Node.js `>= 22` (entorno actual: `v24.22.1`)
- npm `>= 10` (entorno actual: `11.19.1`)
- Git `>= 2.40`
- EAS CLI (instalado globalmente para builds Android)

## Comandos principales

```bash
npm install
npm run start          # Expo dev server
npm run web            # Expo Web
npm run build:web      # Export estático Web en dist/
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm test               # Pruebas unitarias de dominio
```

## Deploy Web en Vercel

El repositorio incluye [`vercel.json`](vercel.json) configurado para exportar la versión Web estática (`npm run build:web` → `dist/`), con rewrite SPA para rutas de Expo Router y cabeceras básicas de seguridad (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

### Variables de entorno requeridas en Vercel

Configurar en **Vercel → Project Settings → Environment Variables** (solo claves públicas de cliente; nunca incluir `service_role`):

| Variable | Descripción |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL pública del proyecto Supabase (`https://<project-ref>.supabase.co`) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clave pública `anon` / publishable de Supabase (protegida por RLS en el esquema `nutritrack`) |

### Pasos de deploy

1. Importar el repositorio `Xarnar/NutriTrack` en Vercel (o ejecutar `vercel` desde la raíz).
2. Confirmar que Vercel detecte `buildCommand: "npm run build:web"` y `outputDirectory: "dist"` desde `vercel.json`.
3. Añadir `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` para los entornos deseados (`Production`, `Preview`).
4. Lanzar el despliegue y verificar carga de rutas, sesión de Supabase y cabeceras HTTP.
5. En Supabase (**Authentication → URL Configuration**), agregar la URL final de Vercel en **Site URL / Redirect URLs** si se usan flujos de redirección.

## Build de APK Android (EAS Build)

El repositorio incluye [`eas.json`](eas.json) con perfiles `development`, `preview` (genera un `.apk` instalable directamente sin Play Store) y `production` (`app-bundle`).

```bash
eas login
eas build:configure
eas build --platform android --profile preview
```

> Configura `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` como variables de entorno en el proyecto de EAS (o vía `eas env:create`) antes de compilar el APK.

## Estructura documental

| Archivo | Propósito |
|---|---|
| `README.md` | Visión general, stack, alcance y estado actual |
| `AGENTS.md` | Reglas obligatorias para todo agente que modifique el repo |
| `DESIGN.md` | Identidad visual, tokens claro/oscuro, tipografía y accesibilidad |
| `ROADMAP.md` | Decisiones tomadas, pendientes y plan por sprints |
| `reportes/` | Informes locales entre chats/agentes (ignorado en `.gitignore`) |
