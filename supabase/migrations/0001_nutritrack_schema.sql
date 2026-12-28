-- =============================================================================
-- NutriTrack — Migración 0001: Esquema aislado `nutritrack` con RLS estricta
-- Proyecto Supabase compartido: S.A.R.A (pkxqfdkrenveiykskzyi)
-- REGLA CRÍTICA: Esta migración NO crea, altera ni borra nada en `public`.
-- =============================================================================

BEGIN;

-- 1. Esquema exclusivo y permisos mínimos (sin acceso a `PUBLIC` ni `anon`)
CREATE SCHEMA IF NOT EXISTS nutritrack;

REVOKE ALL ON SCHEMA nutritrack FROM PUBLIC;
REVOKE ALL ON SCHEMA nutritrack FROM anon;

GRANT USAGE ON SCHEMA nutritrack TO authenticated;
GRANT USAGE ON SCHEMA nutritrack TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA nutritrack
  REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA nutritrack
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA nutritrack
  REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA nutritrack
  REVOKE ALL ON FUNCTIONS FROM anon;

-- 2. Función trigger para mantener `updated_at` automáticamente
CREATE OR REPLACE FUNCTION nutritrack.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION nutritrack.set_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION nutritrack.set_updated_at() FROM anon;
GRANT EXECUTE ON FUNCTION nutritrack.set_updated_at() TO authenticated;
GRANT EXECUTE ON FUNCTION nutritrack.set_updated_at() TO service_role;

-- =============================================================================
-- 3. Tablas del dominio NutriTrack
-- =============================================================================

-- 3.1 Configuración de metas
CREATE TABLE IF NOT EXISTS nutritrack.goal_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'gain'
    CHECK (mode IN ('gain', 'maintain', 'lose')),
  daily_kcal_target numeric(7, 2) NOT NULL
    CHECK (daily_kcal_target >= 800 AND daily_kcal_target <= 10000),
  daily_protein_g_target numeric(6, 2) NOT NULL
    CHECK (daily_protein_g_target >= 20 AND daily_protein_g_target <= 500),
  daily_water_ml_target integer NOT NULL
    CHECK (daily_water_ml_target >= 500 AND daily_water_ml_target <= 10000),
  target_weight_kg numeric(5, 2)
    CHECK (target_weight_kg IS NULL OR (target_weight_kg >= 25 AND target_weight_kg <= 300)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.2 Recetas (campos limpios para futura integración con S.A.R.A)
CREATE TABLE IF NOT EXISTS nutritrack.recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL
    CHECK (char_length(btrim(name)) >= 1 AND char_length(btrim(name)) <= 120),
  description text NOT NULL DEFAULT ''
    CHECK (char_length(description) <= 500),
  servings numeric(5, 2) NOT NULL DEFAULT 1
    CHECK (servings > 0 AND servings <= 50),
  prep_minutes integer NOT NULL
    CHECK (prep_minutes >= 1 AND prep_minutes <= 720),
  difficulty text NOT NULL DEFAULT 'quick'
    CHECK (difficulty IN ('quick', 'medium', 'elaborate')),
  meal_prep_friendly boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'draft', 'archived')),
  ingredients jsonb NOT NULL
    CHECK (jsonb_typeof(ingredients) = 'array' AND jsonb_array_length(ingredients) >= 1),
  steps jsonb NOT NULL
    CHECK (jsonb_typeof(steps) = 'array' AND jsonb_array_length(steps) >= 1),
  estimated_kcal numeric(7, 2) NOT NULL
    CHECK (estimated_kcal >= 0 AND estimated_kcal <= 10000),
  estimated_protein_g numeric(6, 2) NOT NULL
    CHECK (estimated_protein_g >= 0 AND estimated_protein_g <= 500),
  last_cooked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recipes_id_user_id_unique UNIQUE (id, user_id)
);

-- 3.3 Inventario / despensa
CREATE TABLE IF NOT EXISTS nutritrack.pantry_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL
    CHECK (char_length(btrim(name)) >= 1 AND char_length(btrim(name)) <= 120),
  quantity numeric(10, 3) NOT NULL
    CHECK (quantity >= 0),
  unit text NOT NULL
    CHECK (char_length(btrim(unit)) >= 1 AND char_length(btrim(unit)) <= 32),
  low_stock_threshold numeric(10, 3) NOT NULL DEFAULT 0
    CHECK (low_stock_threshold >= 0),
  expires_at date,
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'low', 'out', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.4 Registro de comidas (FK opcional a recipes + validación anti-IDOR en RLS)
CREATE TABLE IF NOT EXISTS nutritrack.meal_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL
    CHECK (char_length(btrim(name)) >= 1 AND char_length(btrim(name)) <= 120),
  meal_type text NOT NULL
    CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  kcal numeric(7, 2) NOT NULL
    CHECK (kcal >= 0 AND kcal <= 10000),
  protein_g numeric(6, 2) NOT NULL
    CHECK (protein_g >= 0 AND protein_g <= 500),
  carbs_g numeric(6, 2) NOT NULL DEFAULT 0
    CHECK (carbs_g >= 0 AND carbs_g <= 1000),
  fat_g numeric(6, 2) NOT NULL DEFAULT 0
    CHECK (fat_g >= 0 AND fat_g <= 500),
  recipe_id uuid REFERENCES nutritrack.recipes(id) ON DELETE SET NULL,
  logged_at timestamptz NOT NULL,
  is_frequent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.5 Registro de agua
CREATE TABLE IF NOT EXISTS nutritrack.water_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_ml integer NOT NULL
    CHECK (amount_ml >= 1 AND amount_ml <= 5000),
  logged_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.6 Registro de deposiciones (escala 1–7)
CREATE TABLE IF NOT EXISTS nutritrack.bowel_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scale smallint NOT NULL
    CHECK (scale BETWEEN 1 AND 7),
  note text
    CHECK (note IS NULL OR char_length(note) <= 400),
  logged_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.7 Registro de peso
CREATE TABLE IF NOT EXISTS nutritrack.weight_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  weight_kg numeric(5, 2) NOT NULL
    CHECK (weight_kg >= 25 AND weight_kg <= 300),
  note text
    CHECK (note IS NULL OR char_length(note) <= 400),
  logged_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3.8 Plan de comidas (FK compuesta anti-IDOR a recipes + validación RLS)
CREATE TABLE IF NOT EXISTS nutritrack.meal_plan_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  planned_date date NOT NULL,
  meal_slot text NOT NULL
    CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  recipe_id uuid NOT NULL,
  servings numeric(5, 2) NOT NULL DEFAULT 1
    CHECK (servings > 0 AND servings <= 50),
  status text NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'cooked', 'skipped')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT meal_plan_entries_recipe_owner_fkey
    FOREIGN KEY (recipe_id, user_id)
    REFERENCES nutritrack.recipes(id, user_id)
    ON DELETE CASCADE
);

-- =============================================================================
-- 4. Triggers de `updated_at`
-- =============================================================================

CREATE TRIGGER trg_goal_configs_updated_at
  BEFORE UPDATE ON nutritrack.goal_configs
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_recipes_updated_at
  BEFORE UPDATE ON nutritrack.recipes
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_pantry_items_updated_at
  BEFORE UPDATE ON nutritrack.pantry_items
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_meal_logs_updated_at
  BEFORE UPDATE ON nutritrack.meal_logs
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_water_logs_updated_at
  BEFORE UPDATE ON nutritrack.water_logs
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_bowel_logs_updated_at
  BEFORE UPDATE ON nutritrack.bowel_logs
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_weight_logs_updated_at
  BEFORE UPDATE ON nutritrack.weight_logs
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

CREATE TRIGGER trg_meal_plan_entries_updated_at
  BEFORE UPDATE ON nutritrack.meal_plan_entries
  FOR EACH ROW EXECUTE FUNCTION nutritrack.set_updated_at();

-- =============================================================================
-- 5. Índices (cubriendo todas las FKs, RLS por user_id y consultas frecuentes)
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_goal_configs_user_id
  ON nutritrack.goal_configs (user_id);

CREATE INDEX IF NOT EXISTS idx_recipes_user_id_status
  ON nutritrack.recipes (user_id, status);

CREATE INDEX IF NOT EXISTS idx_recipes_user_id_last_cooked_at
  ON nutritrack.recipes (user_id, last_cooked_at);

CREATE INDEX IF NOT EXISTS idx_pantry_items_user_id_status
  ON nutritrack.pantry_items (user_id, status);

CREATE INDEX IF NOT EXISTS idx_pantry_items_user_id_expires_at
  ON nutritrack.pantry_items (user_id, expires_at)
  WHERE expires_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_meal_logs_user_id_logged_at
  ON nutritrack.meal_logs (user_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS idx_meal_logs_recipe_id
  ON nutritrack.meal_logs (recipe_id)
  WHERE recipe_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_water_logs_user_id_logged_at
  ON nutritrack.water_logs (user_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS idx_bowel_logs_user_id_logged_at
  ON nutritrack.bowel_logs (user_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS idx_weight_logs_user_id_logged_at
  ON nutritrack.weight_logs (user_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS idx_meal_plan_entries_user_id_planned_date
  ON nutritrack.meal_plan_entries (user_id, planned_date);

CREATE INDEX IF NOT EXISTS idx_meal_plan_entries_recipe_id_user_id
  ON nutritrack.meal_plan_entries (recipe_id, user_id);

-- =============================================================================
-- 6. Grants mínimos sobre tablas (solo `authenticated` + `service_role`)
-- =============================================================================

REVOKE ALL ON ALL TABLES IN SCHEMA nutritrack FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA nutritrack FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON ALL TABLES IN SCHEMA nutritrack
  TO authenticated;

GRANT ALL
  ON ALL TABLES IN SCHEMA nutritrack
  TO service_role;

-- =============================================================================
-- 7. Row Level Security (RLS) obligatoria en TODAS las tablas
-- =============================================================================

ALTER TABLE nutritrack.goal_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.pantry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.meal_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.water_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.bowel_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutritrack.meal_plan_entries ENABLE ROW LEVEL SECURITY;

-- goal_configs
CREATE POLICY goal_configs_select_own ON nutritrack.goal_configs
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY goal_configs_insert_own ON nutritrack.goal_configs
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY goal_configs_update_own ON nutritrack.goal_configs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY goal_configs_delete_own ON nutritrack.goal_configs
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- recipes
CREATE POLICY recipes_select_own ON nutritrack.recipes
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY recipes_insert_own ON nutritrack.recipes
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY recipes_update_own ON nutritrack.recipes
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY recipes_delete_own ON nutritrack.recipes
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- pantry_items
CREATE POLICY pantry_items_select_own ON nutritrack.pantry_items
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY pantry_items_insert_own ON nutritrack.pantry_items
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY pantry_items_update_own ON nutritrack.pantry_items
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY pantry_items_delete_own ON nutritrack.pantry_items
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- meal_logs (incluye validación anti-IDOR sobre recipe_id opcional)
CREATE POLICY meal_logs_select_own ON nutritrack.meal_logs
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY meal_logs_insert_own ON nutritrack.meal_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (
      recipe_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM nutritrack.recipes r
        WHERE r.id = recipe_id
          AND r.user_id = (select auth.uid())
      )
    )
  );

CREATE POLICY meal_logs_update_own ON nutritrack.meal_logs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND (
      recipe_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM nutritrack.recipes r
        WHERE r.id = recipe_id
          AND r.user_id = (select auth.uid())
      )
    )
  );

CREATE POLICY meal_logs_delete_own ON nutritrack.meal_logs
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- water_logs
CREATE POLICY water_logs_select_own ON nutritrack.water_logs
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY water_logs_insert_own ON nutritrack.water_logs
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY water_logs_update_own ON nutritrack.water_logs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY water_logs_delete_own ON nutritrack.water_logs
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- bowel_logs
CREATE POLICY bowel_logs_select_own ON nutritrack.bowel_logs
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY bowel_logs_insert_own ON nutritrack.bowel_logs
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY bowel_logs_update_own ON nutritrack.bowel_logs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY bowel_logs_delete_own ON nutritrack.bowel_logs
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- weight_logs
CREATE POLICY weight_logs_select_own ON nutritrack.weight_logs
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY weight_logs_insert_own ON nutritrack.weight_logs
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY weight_logs_update_own ON nutritrack.weight_logs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY weight_logs_delete_own ON nutritrack.weight_logs
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- meal_plan_entries (FK compuesta + validación anti-IDOR en RLS)
CREATE POLICY meal_plan_entries_select_own ON nutritrack.meal_plan_entries
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY meal_plan_entries_insert_own ON nutritrack.meal_plan_entries
  FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM nutritrack.recipes r
      WHERE r.id = recipe_id
        AND r.user_id = (select auth.uid())
    )
  );

CREATE POLICY meal_plan_entries_update_own ON nutritrack.meal_plan_entries
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK (
    (select auth.uid()) = user_id
    AND EXISTS (
      SELECT 1
      FROM nutritrack.recipes r
      WHERE r.id = recipe_id
        AND r.user_id = (select auth.uid())
    )
  );

CREATE POLICY meal_plan_entries_delete_own ON nutritrack.meal_plan_entries
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

COMMIT;
