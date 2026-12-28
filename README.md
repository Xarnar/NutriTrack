# NutriTrack

App personal de nutrición, alimentación diaria, inventario de despensa, recetas y lista de compras.  
Diseñada para **mínima fricción en móvil** (registro en 1–2 toques) y **planificación cómoda en Web**.

> **Nota:** NutriTrack es una herramienta de seguimiento personal y organización culinaria, **no** constituye consejo médico ni nutricional profesional.

## Estado actual

- **Fase:** Sprint 6A completado y probado en real (Android Expo Go + Web) — Auth de Supabase y sincronización bidireccional contra el esquema `nutritrack`, modo offline-first garantizado y `expo-crypto` activo en móvil.
- **Repositorio:** conectado a `https://github.com/Xarnar/NutriTrack.git` (`main`).
- **Siguiente paso:** Pulido UX (**Sprint 6P**: pantalla «Hoy» en cuadrícula 2×2, deposición 1-toque, focus-sync/pull-to-refresh, catálogo rápido local y logo oficial) y **Sprint 6B** (deploy Vercel + APK EAS).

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

## Comandos previstos (desde Sprint 1)

```bash
npm install
npm run start          # Expo dev server
npm run web            # Expo Web
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
npm test               # Pruebas unitarias de dominio
```

## Estructura documental

| Archivo | Propósito |
|---|---|
| `README.md` | Visión general, stack, alcance y estado actual |
| `AGENTS.md` | Reglas obligatorias para todo agente que modifique el repo |
| `DESIGN.md` | Identidad visual, tokens claro/oscuro, tipografía y accesibilidad |
| `ROADMAP.md` | Decisiones tomadas, pendientes y plan por sprints |
| `reportes/` | Informes locales entre chats/agentes (ignorado en `.gitignore`) |
