# DESIGN.md — NutriTrack

> **Estado:** `APROBADO — v1.0` (identidad visual, paleta WCAG AA, tipografía y logo oficial verificados en Web y Android).

## 1. Identidad de marca

- **Nombre y rol:** **NutriTrack** — cuaderno de cocina y bitácora personal de alimentación.
- **Tono (3 adjetivos):** **cálido · preciso · despejado**.
- **Qué debe evitar transmitir:**
  - Estética *fitness* agresiva (fondos negros con verde neón o tonos militares).
  - Aspecto de clínica fría u hoja de cálculo hospitalaria.
  - Estilo genérico SaaS (gradientes morados/azules, *glassmorphism*, tarjetas KPI idénticas sin jerarquía).

## 2. Paleta de colores (tokens)

Diseñada con verificación de contraste **WCAG AA** (`>= 4.5:1` en texto normal y `>= 3:1` en elementos UI grandes).

### Modo claro *(Cocina de día / planificación en Web)*

| Token | Hex | Uso principal | Contraste aprox. |
|---|---|---|---|
| `bg` | `#FAF7F2` | Fondo dominante (lino cálido) | — |
| `surface` | `#FFFFFF` | Tarjetas, modales, barra de navegación | — |
| `surface-muted` | `#F2EDE4` | Inputs inactivos, chips neutros, fondos de lista | — |
| `border` | `#E5DED3` | Bordes finos de `1px` y divisores | — |
| `text` | `#1F2421` | Texto principal (grafito cálido) | ~14.4:1 sobre `bg` |
| `text-muted` | `#5A625B` | Etiquetas secundarias, fechas, metadata | ~5.8:1 sobre `bg` |
| `primary` | `#2D6A4F` | Marca, CTA principal, estado en meta (verde albahaca) | ~6.4:1 con texto `#FFFFFF` |
| `primary-soft` | `#E3F0E8` | Fondo suave de chip activo / destacado | — |
| `accent` | `#C96A2B` | Terracota tostado: acciones rápidas clave / avisos de stock | ~4.6:1 con `#1F2421` (usar `#A8511A` para texto sobre claro) |
| `accent-text` | `#A8511A` | Texto/enlaces terracota sobre fondo claro | ~5.1:1 sobre `bg` |
| `accent-soft` | `#FBECE1` | Fondo de alertas de vencimiento / stock bajo | — |
| `water` | `#1D6F8A` | Hidratación (`+250 ml`, progreso de agua) | ~5.4:1 con texto `#FFFFFF` |
| `water-soft` | `#E4F1F5` | Fondo suave de botones/bloques de agua | — |
| `success` | `#2D6A4F` | Confirmaciones, recetas listas con inventario | ~6.4:1 |
| `warning` | `#B45309` | Vence pronto, faltan 1–2 ingredientes | ~4.7:1 sobre `#FFFFFF` |
| `danger` | `#B91C1C` | Error, vencido, acción destructiva | ~6.1:1 sobre `#FFFFFF` |

### Modo oscuro *(Registro rápido nocturno / móvil)*

| Token | Hex | Uso principal |
|---|---|---|
| `bg` | `#141916` | Fondo dominante (verde carbón) |
| `surface` | `#1E2621` | Tarjetas y paneles elevados |
| `surface-muted` | `#263029` | Inputs y chips neutros |
| `border` | `#2E3A33` | Bordes finos de `1px` |
| `text` | `#F3EFE8` | Texto principal |
| `text-muted` | `#A8B3AC` | Texto secundario |
| `primary` | `#52B788` | Marca y CTA (texto oscuro `#0F1A14` encima) |
| `primary-soft` | `#1F352A` | Chip activo / destacado |
| `accent` | `#E08E55` | Terracota suave (texto oscuro `#1A120C` encima) |
| `accent-soft` | `#3A271B` | Alerta de stock / vencimiento |
| `water` | `#4DA6C2` | Hidratación (texto oscuro `#0B1A1F` encima) |
| `water-soft` | `#173038` | Bloque suave de agua |
| `success` | `#52B788` | Estado positivo |
| `warning` | `#EAB308` | Advertencia |
| `danger` | `#F87171` | Error / vencido |

## 3. Tipografía

| Rol | Familia | Uso |
|---|---|---|
| **Display / Títulos** | `Fraunces` | Títulos de pantalla, nombres de receta y encabezado «Hoy» |
| **Cuerpo / UI** | `Plus Jakarta Sans` | Navegación, formularios, pasos de cocina, botones y descripciones |
| **Datos numéricos** | `JetBrains Mono` *(con `tabular-nums`)* | `kcal`, `g`, `ml`, `kg`, `min`, cantidades de inventario y chips numéricos |

### Escala de tamaños

- `display`: `28px` / line-height `34px` (Fraunces SemiBold)
- `title`: `22px` / line-height `28px` (Fraunces Medium)
- `section`: `17px` / line-height `24px` (Plus Jakarta Sans SemiBold)
- `body`: `15px` / line-height `22px` (Plus Jakarta Sans Regular)
- `label`: `13px` / line-height `18px` (Plus Jakarta Sans Medium)
- `caption`: `12px` / line-height `16px` (Plus Jakarta Sans / JetBrains Mono)
- `metric`: `20px–26px` (JetBrains Mono Medium, `tabular-nums`)

## 4. Geometría, densidad y elevación

- **Espaciado base:** múltiplos de `4px` / `8px` (`4, 8, 12, 16, 20, 24, 32`).
- **Radio de bordes:**
  - Tarjetas y paneles: `12px`
  - Inputs y botones rectangulares: `8px`
  - Chips de filtro, etiquetas y botones rápidos (`+250 ml`): `999px`
- **Bordes vs. sombras:** priorizar **bordes finos de `1px`** (`border`). Sin sombras pesadas ni efectos de cristal.
- **Áreas táctiles:** mínimo `44px × 44px` en todo botón o acción rápida móvil.
- **Densidad:**
  - **Móvil:** compacta-táctil para registro en 1–2 toques sin scroll innecesario.
  - **Web:** aireada en dos columnas para leer recetas, gestionar despensa y planificar compras con comodidad.

## 5. Layout y navegación

### Navegación principal (4 secciones + ajustes)

1. **Hoy** — resumen de meta del día (`kcal`, proteína, agua), acciones rápidas (`+250 ml`, repetir comida frecuente, deposición visual, peso) y acceso directo a *«¿Qué puedo cocinar hoy?»*.
2. **Recetas** — recetario personal con filtros por `tiempo disponible`, `dificultad`, `meal prep` y compatibilidad con tu inventario actual, más sugerencia rotativa para evitar repetir comidas.
3. **Despensa** — inventario con cantidades, unidades, stock bajo y vencimientos próximos priorizados arriba.
4. **Compras** — lista generada a partir del plan de comidas menos tu inventario, marcable en modo supermercado (offline-first).
5. **Progreso / Metas** *(accesible desde Hoy o menú)* — tendencia de peso, historial diario y configuración de meta (subir / mantener / bajar; preset inicial: subir de peso y masa muscular).

### Jerarquía visual en «Hoy» (evitar 4 KPIs idénticos)

- **Bloque protagonista:** progreso de calorías (`kcal`) y proteína del día con una barra clara y lectura directa de cuánto falta.
- **Fila de acciones rápidas (1–2 toques):** `+250 ml` agua (y `+500 ml`), repetir última comida / frecuente, registrar deposición (escala visual 1–7 simple), registrar peso.
- **Tarjeta destacada terracota suave:** *«¿Qué puedo cocinar hoy?»* con sugerencia según tiempo disponible + inventario.
- **Lista compacta:** comidas registradas hoy + alertas suaves de despensa (si hay stock bajo o vencimiento cercano).

## 6. Logo e ícono oficial

- **Concepto:** hoja de albahaca minimalista estilizada dentro de un cuenco simple, en trazo limpio geométrico sobre fondo verde albahaca `#2D6A4F`.
- **Assets oficiales (`assets/`):** `icon.png` (`1024×1024`), `adaptive-icon.png` (`1024×1024`, fondo `#2D6A4F`) y `favicon.png` (`64×64`).

## 7. Antipatrones prohibidos

- Gradientes morados, azules o neón; *glassmorphism*.
- Hero centrado genérico de marketing.
- Filas repetitivas de 4 tarjetas KPI idénticas sin jerarquía.
- Fuentes genéricas (`Inter`, Arial, Roboto) sin justificación.
- Animaciones decorativas o librerías de movimiento no solicitadas.
- Botones o inputs sin `accessibilityLabel` / `<label>` o sin foco visible en Web (`:focus-visible`).
