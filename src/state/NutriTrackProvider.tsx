import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import {
  outboxQueueSchema,
  type OutboxOperation,
} from "@/data/outbox";
import { getJson, setJson } from "@/data/storage";
import {
  bowelLogSchema,
  goalConfigSchema,
  mealLogSchema,
  mealPlanEntrySchema,
  pantryItemSchema,
  recipeSchema,
  waterLogSchema,
  weightLogSchema,
  type PatchGoalConfigInput,
  type PatchMealPlanEntryInput,
  type PatchPantryItemInput,
  type PatchRecipeInput,
} from "@/domain/schemas";
import type { ShoppingListItem } from "@/domain/shopping";
import type {
  BowelLog,
  GoalConfig,
  MealLog,
  MealPlanEntry,
  PantryItem,
  Recipe,
  WaterLog,
  WeightLog,
} from "@/domain/types";
import {
  applyAddBowelLog,
  applyAddMealLog,
  applyAddMealPlanEntry,
  applyAddPantryItem,
  applyAddRecipe,
  applyAddWaterLog,
  applyAddWeightLog,
  applyClearCheckedShoppingKeys,
  applyDeleteBowelLog,
  applyDeleteMealLog,
  applyDeleteMealPlanEntry,
  applyDeletePantryItem,
  applyDeleteRecipe,
  applyDeleteWaterLog,
  applyDeleteWeightLog,
  applyDuplicateMealLog,
  applyMarkRecipeCooked,
  applyMoveCheckedShoppingToPantry,
  applyToggleShoppingKey,
  applyUpdateGoalConfig,
  applyUpdateMealPlanEntry,
  applyUpdatePantryItem,
  applyUpdateRecipe,
  createEmptyState,
  createInitialGoalConfig,
  getLocalDateIso,
  STORAGE_KEYS,
  type ActionResult,
  type AddMealLogInput,
  type AddMealPlanEntryInput,
  type AddPantryItemInput,
  type AddRecipeInput,
  type NutriTrackDataState,
  type StateTransition,
} from "./storeCore";

const mealLogsSchema = z.array(mealLogSchema);
const waterLogsSchema = z.array(waterLogSchema);
const bowelLogsSchema = z.array(bowelLogSchema);
const weightLogsSchema = z.array(weightLogSchema);
const pantryItemsSchema = z.array(pantryItemSchema);
const recipesSchema = z.array(recipeSchema);
const mealPlanEntriesSchema = z.array(mealPlanEntrySchema);
const checkedShoppingKeysSchema = z.array(z.string().min(1));

type PersistableKey =
  | "goalConfig"
  | "mealLogs"
  | "waterLogs"
  | "bowelLogs"
  | "weightLogs"
  | "pantryItems"
  | "recipes"
  | "mealPlanEntries"
  | "checkedShoppingKeys"
  | "outboxQueue";

export interface NutriTrackContextValue {
  isHydrated: boolean;
  storageError: string | null;
  goalConfig: GoalConfig;
  mealLogs: MealLog[];
  waterLogs: WaterLog[];
  bowelLogs: BowelLog[];
  weightLogs: WeightLog[];
  pantryItems: PantryItem[];
  recipes: Recipe[];
  mealPlanEntries: MealPlanEntry[];
  checkedShoppingKeys: string[];
  outboxQueue: OutboxOperation[];
  pendingOutboxCount: number;
  todayDateISO: string;
  addWaterLog: (amountMl: number) => ActionResult<WaterLog>;
  addMealLog: (input: AddMealLogInput) => ActionResult<MealLog>;
  duplicateMealLog: (mealId: string) => ActionResult<MealLog>;
  addBowelLog: (scale: number, note?: string) => ActionResult<BowelLog>;
  addWeightLog: (weightKg: number, note?: string) => ActionResult<WeightLog>;
  updateGoalConfig: (patch: PatchGoalConfigInput) => ActionResult<GoalConfig>;
  deleteMealLog: (id: string) => ActionResult<void>;
  deleteWaterLog: (id: string) => ActionResult<void>;
  deleteBowelLog: (id: string) => ActionResult<void>;
  deleteWeightLog: (id: string) => ActionResult<void>;
  addPantryItem: (input: AddPantryItemInput) => ActionResult<PantryItem>;
  updatePantryItem: (
    id: string,
    patch: PatchPantryItemInput
  ) => ActionResult<PantryItem>;
  deletePantryItem: (id: string) => ActionResult<void>;
  addRecipe: (input: AddRecipeInput) => ActionResult<Recipe>;
  updateRecipe: (id: string, patch: PatchRecipeInput) => ActionResult<Recipe>;
  deleteRecipe: (id: string) => ActionResult<void>;
  markRecipeCooked: (id: string) => ActionResult<Recipe>;
  addMealPlanEntry: (input: AddMealPlanEntryInput) => ActionResult<MealPlanEntry>;
  updateMealPlanEntry: (
    id: string,
    patch: PatchMealPlanEntryInput
  ) => ActionResult<MealPlanEntry>;
  deleteMealPlanEntry: (id: string) => ActionResult<void>;
  toggleShoppingKey: (shoppingKey: string) => ActionResult<string[]>;
  clearCheckedShoppingKeys: () => ActionResult<string[]>;
  moveCheckedShoppingToPantry: (
    checkedItems: readonly ShoppingListItem[]
  ) => ActionResult<number>;
}

const NutriTrackContext = createContext<NutriTrackContextValue | null>(null);

export function NutriTrackProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<NutriTrackDataState>(() => createEmptyState());
  const stateRef = useRef<NutriTrackDataState>(state);
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const persistSlice = useCallback(
    async (nextState: NutriTrackDataState, keys: readonly PersistableKey[]) => {
      const writes = keys.map((key) => {
        switch (key) {
          case "goalConfig":
            return setJson(STORAGE_KEYS.goalConfig, nextState.goalConfig, {
              schema: goalConfigSchema,
            });
          case "mealLogs":
            return setJson(STORAGE_KEYS.mealLogs, nextState.mealLogs, {
              schema: mealLogsSchema,
            });
          case "waterLogs":
            return setJson(STORAGE_KEYS.waterLogs, nextState.waterLogs, {
              schema: waterLogsSchema,
            });
          case "bowelLogs":
            return setJson(STORAGE_KEYS.bowelLogs, nextState.bowelLogs, {
              schema: bowelLogsSchema,
            });
          case "weightLogs":
            return setJson(STORAGE_KEYS.weightLogs, nextState.weightLogs, {
              schema: weightLogsSchema,
            });
          case "pantryItems":
            return setJson(STORAGE_KEYS.pantryItems, nextState.pantryItems, {
              schema: pantryItemsSchema,
            });
          case "recipes":
            return setJson(STORAGE_KEYS.recipes, nextState.recipes, {
              schema: recipesSchema,
            });
          case "mealPlanEntries":
            return setJson(
              STORAGE_KEYS.mealPlanEntries,
              nextState.mealPlanEntries,
              {
                schema: mealPlanEntriesSchema,
              }
            );
          case "checkedShoppingKeys":
            return setJson(
              STORAGE_KEYS.checkedShoppingKeys,
              nextState.checkedShoppingKeys,
              {
                schema: checkedShoppingKeysSchema,
              }
            );
          case "outboxQueue":
            return setJson(STORAGE_KEYS.outboxQueue, nextState.outboxQueue, {
              schema: outboxQueueSchema,
            });
        }
      });

      const results = await Promise.all(writes);
      const firstError = results.find((res) => !res.ok);
      if (firstError && !firstError.ok) {
        setStorageError(firstError.error);
      } else {
        setStorageError(null);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function hydrate() {
      const [
        goalRes,
        mealsRes,
        waterRes,
        bowelRes,
        weightRes,
        pantryRes,
        recipesRes,
        mealPlanRes,
        checkedShoppingRes,
        outboxRes,
      ] = await Promise.all([
        getJson(STORAGE_KEYS.goalConfig, { schema: goalConfigSchema }),
        getJson(STORAGE_KEYS.mealLogs, { schema: mealLogsSchema }),
        getJson(STORAGE_KEYS.waterLogs, { schema: waterLogsSchema }),
        getJson(STORAGE_KEYS.bowelLogs, { schema: bowelLogsSchema }),
        getJson(STORAGE_KEYS.weightLogs, { schema: weightLogsSchema }),
        getJson(STORAGE_KEYS.pantryItems, { schema: pantryItemsSchema }),
        getJson(STORAGE_KEYS.recipes, { schema: recipesSchema }),
        getJson(STORAGE_KEYS.mealPlanEntries, { schema: mealPlanEntriesSchema }),
        getJson(STORAGE_KEYS.checkedShoppingKeys, {
          schema: checkedShoppingKeysSchema,
        }),
        getJson(STORAGE_KEYS.outboxQueue, { schema: outboxQueueSchema }),
      ]);

      if (!active) {
        return;
      }

      const firstError = [
        goalRes,
        mealsRes,
        waterRes,
        bowelRes,
        weightRes,
        pantryRes,
        recipesRes,
        mealPlanRes,
        checkedShoppingRes,
        outboxRes,
      ].find((res) => !res.ok);

      const loadedGoal =
        goalRes.ok && goalRes.data ? goalRes.data : createInitialGoalConfig();

      const hydratedState: NutriTrackDataState = {
        goalConfig: loadedGoal,
        mealLogs: mealsRes.ok && mealsRes.data ? mealsRes.data : [],
        waterLogs: waterRes.ok && waterRes.data ? waterRes.data : [],
        bowelLogs: bowelRes.ok && bowelRes.data ? bowelRes.data : [],
        weightLogs: weightRes.ok && weightRes.data ? weightRes.data : [],
        pantryItems: pantryRes.ok && pantryRes.data ? pantryRes.data : [],
        recipes: recipesRes.ok && recipesRes.data ? recipesRes.data : [],
        mealPlanEntries:
          mealPlanRes.ok && mealPlanRes.data ? mealPlanRes.data : [],
        checkedShoppingKeys:
          checkedShoppingRes.ok && checkedShoppingRes.data
            ? checkedShoppingRes.data
            : [],
        outboxQueue: outboxRes.ok && outboxRes.data ? outboxRes.data : [],
      };

      stateRef.current = hydratedState;
      setState(hydratedState);
      setStorageError(firstError && !firstError.ok ? firstError.error : null);
      setIsHydrated(true);

      // Si no existía una meta guardada previamente, persistir el preset inicial localmente.
      if (goalRes.ok && goalRes.data === null) {
        void setJson(STORAGE_KEYS.goalConfig, loadedGoal, {
          schema: goalConfigSchema,
        });
      }
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, []);

  const commitTransition = useCallback(
    <T,>(
      transition: StateTransition<T>,
      keysToPersist: readonly PersistableKey[]
    ): ActionResult<T> => {
      if (!transition.result.ok) {
        return transition.result;
      }

      stateRef.current = transition.nextState;
      setState(transition.nextState);
      void persistSlice(transition.nextState, keysToPersist);
      return transition.result;
    },
    [persistSlice]
  );

  const addWaterLog = useCallback(
    (amountMl: number): ActionResult<WaterLog> => {
      const transition = applyAddWaterLog(stateRef.current, amountMl);
      return commitTransition(transition, ["waterLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const addMealLog = useCallback(
    (input: AddMealLogInput): ActionResult<MealLog> => {
      const transition = applyAddMealLog(stateRef.current, input);
      return commitTransition(transition, ["mealLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const duplicateMealLog = useCallback(
    (mealId: string): ActionResult<MealLog> => {
      const transition = applyDuplicateMealLog(stateRef.current, mealId);
      return commitTransition(transition, ["mealLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const addBowelLog = useCallback(
    (scale: number, note?: string): ActionResult<BowelLog> => {
      const transition = applyAddBowelLog(stateRef.current, scale, note);
      return commitTransition(transition, ["bowelLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const addWeightLog = useCallback(
    (weightKg: number, note?: string): ActionResult<WeightLog> => {
      const transition = applyAddWeightLog(stateRef.current, weightKg, note);
      return commitTransition(transition, ["weightLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const updateGoalConfig = useCallback(
    (patch: PatchGoalConfigInput): ActionResult<GoalConfig> => {
      const transition = applyUpdateGoalConfig(stateRef.current, patch);
      return commitTransition(transition, ["goalConfig", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deleteMealLog = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeleteMealLog(stateRef.current, id);
      return commitTransition(transition, ["mealLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deleteWaterLog = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeleteWaterLog(stateRef.current, id);
      return commitTransition(transition, ["waterLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deleteBowelLog = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeleteBowelLog(stateRef.current, id);
      return commitTransition(transition, ["bowelLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deleteWeightLog = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeleteWeightLog(stateRef.current, id);
      return commitTransition(transition, ["weightLogs", "outboxQueue"]);
    },
    [commitTransition]
  );

  const addPantryItem = useCallback(
    (input: AddPantryItemInput): ActionResult<PantryItem> => {
      const transition = applyAddPantryItem(stateRef.current, input);
      return commitTransition(transition, ["pantryItems", "outboxQueue"]);
    },
    [commitTransition]
  );

  const updatePantryItem = useCallback(
    (id: string, patch: PatchPantryItemInput): ActionResult<PantryItem> => {
      const transition = applyUpdatePantryItem(stateRef.current, id, patch);
      return commitTransition(transition, ["pantryItems", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deletePantryItem = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeletePantryItem(stateRef.current, id);
      return commitTransition(transition, ["pantryItems", "outboxQueue"]);
    },
    [commitTransition]
  );

  const addRecipe = useCallback(
    (input: AddRecipeInput): ActionResult<Recipe> => {
      const transition = applyAddRecipe(stateRef.current, input);
      return commitTransition(transition, ["recipes", "outboxQueue"]);
    },
    [commitTransition]
  );

  const updateRecipe = useCallback(
    (id: string, patch: PatchRecipeInput): ActionResult<Recipe> => {
      const transition = applyUpdateRecipe(stateRef.current, id, patch);
      return commitTransition(transition, ["recipes", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deleteRecipe = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeleteRecipe(stateRef.current, id);
      return commitTransition(transition, ["recipes", "outboxQueue"]);
    },
    [commitTransition]
  );

  const markRecipeCooked = useCallback(
    (id: string): ActionResult<Recipe> => {
      const transition = applyMarkRecipeCooked(stateRef.current, id);
      return commitTransition(transition, ["recipes", "outboxQueue"]);
    },
    [commitTransition]
  );

  const addMealPlanEntry = useCallback(
    (input: AddMealPlanEntryInput): ActionResult<MealPlanEntry> => {
      const transition = applyAddMealPlanEntry(stateRef.current, input);
      return commitTransition(transition, ["mealPlanEntries", "outboxQueue"]);
    },
    [commitTransition]
  );

  const updateMealPlanEntry = useCallback(
    (
      id: string,
      patch: PatchMealPlanEntryInput
    ): ActionResult<MealPlanEntry> => {
      const transition = applyUpdateMealPlanEntry(stateRef.current, id, patch);
      return commitTransition(transition, ["mealPlanEntries", "outboxQueue"]);
    },
    [commitTransition]
  );

  const deleteMealPlanEntry = useCallback(
    (id: string): ActionResult<void> => {
      const transition = applyDeleteMealPlanEntry(stateRef.current, id);
      return commitTransition(transition, ["mealPlanEntries", "outboxQueue"]);
    },
    [commitTransition]
  );

  const toggleShoppingKey = useCallback(
    (shoppingKey: string): ActionResult<string[]> => {
      const transition = applyToggleShoppingKey(stateRef.current, shoppingKey);
      return commitTransition(transition, ["checkedShoppingKeys"]);
    },
    [commitTransition]
  );

  const clearCheckedShoppingKeys = useCallback((): ActionResult<string[]> => {
    const transition = applyClearCheckedShoppingKeys(stateRef.current);
    return commitTransition(transition, ["checkedShoppingKeys"]);
  }, [commitTransition]);

  const moveCheckedShoppingToPantry = useCallback(
    (checkedItems: readonly ShoppingListItem[]): ActionResult<number> => {
      const transition = applyMoveCheckedShoppingToPantry(
        stateRef.current,
        checkedItems
      );
      return commitTransition(transition, [
        "pantryItems",
        "checkedShoppingKeys",
        "outboxQueue",
      ]);
    },
    [commitTransition]
  );

  const todayDateISO = getLocalDateIso();

  const value = useMemo<NutriTrackContextValue>(
    () => ({
      isHydrated,
      storageError,
      goalConfig: state.goalConfig,
      mealLogs: state.mealLogs,
      waterLogs: state.waterLogs,
      bowelLogs: state.bowelLogs,
      weightLogs: state.weightLogs,
      pantryItems: state.pantryItems,
      recipes: state.recipes,
      mealPlanEntries: state.mealPlanEntries,
      checkedShoppingKeys: state.checkedShoppingKeys,
      outboxQueue: state.outboxQueue,
      pendingOutboxCount: state.outboxQueue.length,
      todayDateISO,
      addWaterLog,
      addMealLog,
      duplicateMealLog,
      addBowelLog,
      addWeightLog,
      updateGoalConfig,
      deleteMealLog,
      deleteWaterLog,
      deleteBowelLog,
      deleteWeightLog,
      addPantryItem,
      updatePantryItem,
      deletePantryItem,
      addRecipe,
      updateRecipe,
      deleteRecipe,
      markRecipeCooked,
      addMealPlanEntry,
      updateMealPlanEntry,
      deleteMealPlanEntry,
      toggleShoppingKey,
      clearCheckedShoppingKeys,
      moveCheckedShoppingToPantry,
    }),
    [
      isHydrated,
      storageError,
      state,
      todayDateISO,
      addWaterLog,
      addMealLog,
      duplicateMealLog,
      addBowelLog,
      addWeightLog,
      updateGoalConfig,
      deleteMealLog,
      deleteWaterLog,
      deleteBowelLog,
      deleteWeightLog,
      addPantryItem,
      updatePantryItem,
      deletePantryItem,
      addRecipe,
      updateRecipe,
      deleteRecipe,
      markRecipeCooked,
      addMealPlanEntry,
      updateMealPlanEntry,
      deleteMealPlanEntry,
      toggleShoppingKey,
      clearCheckedShoppingKeys,
      moveCheckedShoppingToPantry,
    ]
  );

  return (
    <NutriTrackContext.Provider value={value}>
      {children}
    </NutriTrackContext.Provider>
  );
}

export function useNutriTrack(): NutriTrackContextValue {
  const ctx = useContext(NutriTrackContext);
  if (!ctx) {
    throw new Error("useNutriTrack debe usarse dentro de NutriTrackProvider");
  }
  return ctx;
}
