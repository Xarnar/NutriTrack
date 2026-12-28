/**
 * Tipos puros del dominio de NutriTrack.
 * Sin dependencias de React Native, Expo ni red.
 */

export const GOAL_MODES = ["gain", "maintain", "lose"] as const;
export type GoalMode = (typeof GOAL_MODES)[number];

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const PANTRY_ITEM_STATUSES = ["available", "low", "out", "archived"] as const;
export type PantryItemStatus = (typeof PANTRY_ITEM_STATUSES)[number];

export const RECIPE_DIFFICULTIES = ["quick", "medium", "elaborate"] as const;
export type RecipeDifficulty = (typeof RECIPE_DIFFICULTIES)[number];

export const RECIPE_STATUSES = ["active", "draft", "archived"] as const;
export type RecipeStatus = (typeof RECIPE_STATUSES)[number];

export const MEAL_PLAN_STATUSES = ["planned", "cooked", "skipped"] as const;
export type MealPlanStatus = (typeof MEAL_PLAN_STATUSES)[number];

export interface GoalConfig {
  id: string;
  mode: GoalMode;
  daily_kcal_target: number;
  daily_protein_g_target: number;
  daily_water_ml_target: number;
  target_weight_kg?: number;
}

export interface MealLog {
  id: string;
  name: string;
  meal_type: MealType;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  recipe_id?: string;
  logged_at: string;
  is_frequent: boolean;
}

export interface WaterLog {
  id: string;
  amount_ml: number;
  logged_at: string;
}

export interface BowelLog {
  id: string;
  scale: number;
  note?: string;
  logged_at: string;
}

export interface WeightLog {
  id: string;
  weight_kg: number;
  note?: string;
  logged_at: string;
}

export interface PantryItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  low_stock_threshold: number;
  expires_at?: string;
  status: PantryItemStatus;
}

export interface RecipeIngredient {
  name: string;
  quantity: number;
  unit: string;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  servings: number;
  prep_minutes: number;
  difficulty: RecipeDifficulty;
  meal_prep_friendly: boolean;
  status: RecipeStatus;
  ingredients: RecipeIngredient[];
  steps: string[];
  estimated_kcal: number;
  estimated_protein_g: number;
  last_cooked_at?: string;
}

export interface MealPlanEntry {
  id: string;
  planned_date: string;
  meal_slot: MealType;
  recipe_id: string;
  servings: number;
  status: MealPlanStatus;
}
