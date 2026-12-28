import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, publicEnv, type PublicEnv } from "../config/env.ts";
import type {
  GoalMode,
  MealPlanStatus,
  MealType,
  PantryItemStatus,
  RecipeDifficulty,
  RecipeIngredient,
  RecipeStatus,
} from "../domain/types.ts";

/**
 * Definición tipada del esquema aislado `nutritrack` en Supabase.
 * Nunca incluir `service_role` ni secretos de servidor en el cliente.
 */
export interface Database {
  nutritrack: {
    Tables: {
      goal_configs: {
        Row: {
          id: string;
          user_id: string;
          mode: GoalMode;
          daily_kcal_target: number;
          daily_protein_g_target: number;
          daily_water_ml_target: number;
          target_weight_kg: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mode?: GoalMode;
          daily_kcal_target: number;
          daily_protein_g_target: number;
          daily_water_ml_target: number;
          target_weight_kg?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          mode?: GoalMode;
          daily_kcal_target?: number;
          daily_protein_g_target?: number;
          daily_water_ml_target?: number;
          target_weight_kg?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recipes: {
        Row: {
          id: string;
          user_id: string;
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
          last_cooked_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string;
          servings?: number;
          prep_minutes: number;
          difficulty?: RecipeDifficulty;
          meal_prep_friendly?: boolean;
          status?: RecipeStatus;
          ingredients: RecipeIngredient[];
          steps: string[];
          estimated_kcal: number;
          estimated_protein_g: number;
          last_cooked_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string;
          servings?: number;
          prep_minutes?: number;
          difficulty?: RecipeDifficulty;
          meal_prep_friendly?: boolean;
          status?: RecipeStatus;
          ingredients?: RecipeIngredient[];
          steps?: string[];
          estimated_kcal?: number;
          estimated_protein_g?: number;
          last_cooked_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      pantry_items: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          quantity: number;
          unit: string;
          low_stock_threshold: number;
          expires_at: string | null;
          status: PantryItemStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          quantity: number;
          unit: string;
          low_stock_threshold?: number;
          expires_at?: string | null;
          status?: PantryItemStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          quantity?: number;
          unit?: string;
          low_stock_threshold?: number;
          expires_at?: string | null;
          status?: PantryItemStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_logs: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          meal_type: MealType;
          kcal: number;
          protein_g: number;
          carbs_g: number;
          fat_g: number;
          recipe_id: string | null;
          logged_at: string;
          is_frequent: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          meal_type: MealType;
          kcal: number;
          protein_g: number;
          carbs_g?: number;
          fat_g?: number;
          recipe_id?: string | null;
          logged_at: string;
          is_frequent?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          meal_type?: MealType;
          kcal?: number;
          protein_g?: number;
          carbs_g?: number;
          fat_g?: number;
          recipe_id?: string | null;
          logged_at?: string;
          is_frequent?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_logs_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      water_logs: {
        Row: {
          id: string;
          user_id: string;
          amount_ml: number;
          logged_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          amount_ml: number;
          logged_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          amount_ml?: number;
          logged_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      bowel_logs: {
        Row: {
          id: string;
          user_id: string;
          scale: number;
          note: string | null;
          logged_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          scale: number;
          note?: string | null;
          logged_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          scale?: number;
          note?: string | null;
          logged_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      weight_logs: {
        Row: {
          id: string;
          user_id: string;
          weight_kg: number;
          note: string | null;
          logged_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          weight_kg: number;
          note?: string | null;
          logged_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          weight_kg?: number;
          note?: string | null;
          logged_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      meal_plan_entries: {
        Row: {
          id: string;
          user_id: string;
          planned_date: string;
          meal_slot: MealType;
          recipe_id: string;
          servings: number;
          status: MealPlanStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          planned_date: string;
          meal_slot: MealType;
          recipe_id: string;
          servings?: number;
          status?: MealPlanStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          planned_date?: string;
          meal_slot?: MealType;
          recipe_id?: string;
          servings?: number;
          status?: MealPlanStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_plan_entries_recipe_owner_fkey";
            columns: ["recipe_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type NutriTrackSupabaseClient = SupabaseClient<Database, "nutritrack">;

export const NUTRITRACK_SCHEMA = "nutritrack" as const;

function hasClientRuntime(): boolean {
  if (typeof window !== "undefined") {
    return true;
  }
  // En Node.js 21+ `navigator` existe globalmente sin `window`;
  // solo en React Native nativo `navigator.product === "ReactNative"`.
  return typeof navigator !== "undefined" && navigator.product === "ReactNative";
}

/**
 * Crea un cliente Supabase tipado apuntando exclusivamente al esquema `nutritrack`.
 * Devuelve `null` si las variables públicas no están configuradas (modo local sin crashear).
 */
export function createNutriTrackSupabaseClient(
  env: PublicEnv = publicEnv
): NutriTrackSupabaseClient | null {
  if (!isSupabaseConfigured(env)) {
    return null;
  }

  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return null;
  }

  const isClient = hasClientRuntime();

  return createClient<Database, "nutritrack">(url, anonKey, {
    db: {
      schema: NUTRITRACK_SCHEMA,
    },
    auth: {
      storage: isClient ? AsyncStorage : undefined,
      autoRefreshToken: isClient,
      persistSession: isClient,
      detectSessionInUrl: false,
    },
  });
}

let cachedClient: NutriTrackSupabaseClient | null | undefined;

/**
 * Devuelve una instancia singleton del cliente Supabase (o `null` en modo local).
 */
export function getSupabaseClient(): NutriTrackSupabaseClient | null {
  if (cachedClient === undefined) {
    cachedClient = createNutriTrackSupabaseClient(publicEnv);
  }
  return cachedClient;
}
