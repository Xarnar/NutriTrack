import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import { z } from "zod";
import {
  flushOutbox,
  outboxQueueSchema,
  type OutboxOperation,
} from "@/data/outbox";
import { getJson, setJson } from "@/data/storage";
import {
  getSupabaseClient,
  type NutriTrackSupabaseClient,
} from "@/data/supabaseClient";
import {
  authCredentialsSchema,
  createSupabaseOutboxSender,
  mergeRemoteSnapshotWithLocal,
  pullUserSnapshot,
  reconcileOutboxAfterFlush,
  sanitizeSupabaseError,
  type SupabaseSyncClient,
} from "@/data/sync";
import {
  bowelLogSchema,
  goalConfigSchema,
  isoDateTimeSchema,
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

const LAST_SYNCED_AT_STORAGE_KEY = "nutritrack:v1:last_synced_at";
const AUTO_SYNC_DEBOUNCE_MS = 1500;
const RESUME_SYNC_COOLDOWN_MS = 5000;

export type AuthStatus = "unconfigured" | "signed_out" | "signed_in";
export type SyncStatus = "local" | "syncing" | "synced" | "error";

export interface SignUpResultData {
  requiresEmailConfirmation: boolean;
}

export interface SyncNowResultData {
  syncedCount: number;
  pendingCount: number;
}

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

const ALL_SYNCABLE_KEYS: readonly PersistableKey[] = [
  "goalConfig",
  "mealLogs",
  "waterLogs",
  "bowelLogs",
  "weightLogs",
  "pantryItems",
  "recipes",
  "mealPlanEntries",
  "outboxQueue",
];

async function readLocalStateFromStorage(): Promise<{
  hydratedState: NutriTrackDataState;
  lastSyncedAt: string | null;
  storageError: string | null;
  shouldPersistInitialGoal: boolean;
}> {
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
    lastSyncedRes,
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
    getJson(LAST_SYNCED_AT_STORAGE_KEY, { schema: isoDateTimeSchema }),
  ]);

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

  return {
    hydratedState,
    lastSyncedAt: lastSyncedRes.ok && lastSyncedRes.data ? lastSyncedRes.data : null,
    storageError: firstError && !firstError.ok ? firstError.error : null,
    shouldPersistInitialGoal: goalRes.ok && goalRes.data === null,
  };
}

function asSyncClient(client: NutriTrackSupabaseClient): SupabaseSyncClient {
  return client as unknown as SupabaseSyncClient;
}

export interface NutriTrackContextValue {
  isHydrated: boolean;
  storageError: string | null;
  authStatus: AuthStatus;
  userEmail: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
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
  signIn: (email: string, password: string) => Promise<ActionResult<void>>;
  signUp: (
    email: string,
    password: string
  ) => Promise<ActionResult<SignUpResultData>>;
  signOut: () => Promise<ActionResult<void>>;
  syncNow: () => Promise<ActionResult<SyncNowResultData>>;
  refreshData: () => Promise<void>;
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
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [state, setState] = useState<NutriTrackDataState>(() => createEmptyState());
  const stateRef = useRef<NutriTrackDataState>(state);
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [authStatus, setAuthStatus] = useState<AuthStatus>(() =>
    supabase ? "signed_out" : "unconfigured"
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [mutationVersion, setMutationVersion] = useState(0);

  const isSyncingRef = useRef(false);
  const lastResumeSyncAttemptRef = useRef(0);
  const pulledForUserRef = useRef<string | null>(null);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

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

  // Hidratación inicial desde almacenamiento local
  useEffect(() => {
    let active = true;

    async function hydrate() {
      const loaded = await readLocalStateFromStorage();
      if (!active) {
        return;
      }

      stateRef.current = loaded.hydratedState;
      setState(loaded.hydratedState);
      if (loaded.lastSyncedAt) {
        setLastSyncedAt(loaded.lastSyncedAt);
      }
      setStorageError(loaded.storageError);
      setIsHydrated(true);

      // Si no existía una meta guardada previamente, persistir el preset inicial localmente.
      if (loaded.shouldPersistInitialGoal) {
        void setJson(STORAGE_KEYS.goalConfig, loaded.hydratedState.goalConfig, {
          schema: goalConfigSchema,
        });
      }
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, []);

  // Escucha de sesión Supabase (solo si las variables públicas están configuradas)
  useEffect(() => {
    if (!supabase) {
      return;
    }

    let active = true;

    const applySession = (
      sessionUser: { id: string; email?: string | null } | null
    ) => {
      if (!active) {
        return;
      }
      if (sessionUser) {
        setAuthStatus("signed_in");
        setUserId(sessionUser.id);
        setUserEmail(sessionUser.email ?? null);
      } else {
        pulledForUserRef.current = null;
        setAuthStatus("signed_out");
        setUserId(null);
        setUserEmail(null);
        setSyncStatus("local");
        setSyncError(null);
      }
    };

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        applySession(data.session?.user ?? null);
      })
      .catch(() => {
        if (active) {
          setAuthStatus("signed_out");
        }
      });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        applySession(session?.user ?? null);
      }
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase]);

  const syncNow = useCallback(async (): Promise<
    ActionResult<SyncNowResultData>
  > => {
    const activeUserId = userIdRef.current;
    if (!supabase) {
      return {
        ok: false,
        error: "La sincronización en la nube no está configurada en este entorno.",
      };
    }
    if (!activeUserId) {
      return {
        ok: false,
        error: "Inicia sesión para sincronizar con la nube.",
      };
    }
    if (isSyncingRef.current) {
      return {
        ok: false,
        error: "Ya hay una sincronización en curso.",
      };
    }

    isSyncingRef.current = true;
    lastResumeSyncAttemptRef.current = Date.now();
    setSyncStatus("syncing");
    setSyncError(null);

    try {
      const syncClient = asSyncClient(supabase);
      const sender = createSupabaseOutboxSender(syncClient, activeUserId);
      const snapshotQueue = stateRef.current.outboxQueue;

      const flushResult = await flushOutbox(snapshotQueue, sender, {
        stopOnError: true,
      });

      const reconciledQueue = reconcileOutboxAfterFlush(
        stateRef.current.outboxQueue,
        snapshotQueue,
        flushResult
      );

      if (reconciledQueue !== stateRef.current.outboxQueue) {
        const afterFlushState: NutriTrackDataState = {
          ...stateRef.current,
          outboxQueue: reconciledQueue,
        };
        stateRef.current = afterFlushState;
        setState(afterFlushState);
        void persistSlice(afterFlushState, ["outboxQueue"]);
      }

      if (flushResult.failed.length > 0) {
        const firstFailure =
          flushResult.failed[0]?.error ??
          "No se pudo sincronizar con la nube. Tus datos locales siguen seguros.";
        setSyncStatus("error");
        setSyncError(firstFailure);
        return { ok: false, error: firstFailure };
      }

      const remoteSnapshot = await pullUserSnapshot(syncClient, activeUserId);
      const mergedState = mergeRemoteSnapshotWithLocal(
        stateRef.current,
        remoteSnapshot
      );

      stateRef.current = mergedState;
      setState(mergedState);
      await persistSlice(mergedState, ALL_SYNCABLE_KEYS);

      const syncedIso = new Date().toISOString();
      setLastSyncedAt(syncedIso);
      void setJson(LAST_SYNCED_AT_STORAGE_KEY, syncedIso, {
        schema: isoDateTimeSchema,
      });

      setSyncStatus("synced");
      setSyncError(null);

      return {
        ok: true,
        data: {
          syncedCount: flushResult.syncedIds.length,
          pendingCount: stateRef.current.outboxQueue.length,
        },
      };
    } catch (error: unknown) {
      const safeMessage = sanitizeSupabaseError(error, "sync");
      setSyncStatus("error");
      setSyncError(safeMessage);
      return { ok: false, error: safeMessage };
    } finally {
      isSyncingRef.current = false;
    }
  }, [supabase, persistSlice]);

  // Pull + flush inicial al autenticarse en un dispositivo una vez hidratado el estado local
  useEffect(() => {
    if (!isHydrated || !supabase || authStatus !== "signed_in" || !userId) {
      return;
    }
    if (pulledForUserRef.current === userId) {
      return;
    }

    pulledForUserRef.current = userId;
    void syncNow();
  }, [isHydrated, supabase, authStatus, userId, syncNow]);

  // Sincronización automática con debounce ligero tras cambios locales cuando hay sesión activa
  useEffect(() => {
    if (
      mutationVersion === 0 ||
      !isHydrated ||
      !supabase ||
      authStatus !== "signed_in" ||
      !userId
    ) {
      return;
    }
    if (stateRef.current.outboxQueue.length === 0) {
      return;
    }

    const timer = setTimeout(() => {
      if (!isSyncingRef.current && stateRef.current.outboxQueue.length > 0) {
        void syncNow();
      }
    }, AUTO_SYNC_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [mutationVersion, isHydrated, supabase, authStatus, userId, syncNow]);

  // Auto-sync seguro al volver a primer plano (AppState en móvil, visibilitychange/focus en Web)
  useEffect(() => {
    if (!isHydrated || !supabase || authStatus !== "signed_in" || !userId) {
      return;
    }

    const triggerResumeSync = () => {
      if (isSyncingRef.current || !userIdRef.current) {
        return;
      }
      const now = Date.now();
      if (now - lastResumeSyncAttemptRef.current < RESUME_SYNC_COOLDOWN_MS) {
        return;
      }
      lastResumeSyncAttemptRef.current = now;
      void syncNow();
    };

    if (Platform.OS === "web") {
      const handleVisibilityChange = () => {
        if (typeof document !== "undefined" && document.visibilityState === "visible") {
          triggerResumeSync();
        }
      };
      const handleFocus = () => {
        triggerResumeSync();
      };

      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.addEventListener("focus", handleFocus);
      }

      return () => {
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", handleVisibilityChange);
        }
        if (typeof window !== "undefined") {
          window.removeEventListener("focus", handleFocus);
        }
      };
    }

    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        triggerResumeSync();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isHydrated, supabase, authStatus, userId, syncNow]);

  const refreshData = useCallback(async (): Promise<void> => {
    if (authStatus === "signed_in" && supabase && userIdRef.current) {
      await syncNow();
      return;
    }
    const loaded = await readLocalStateFromStorage();
    stateRef.current = loaded.hydratedState;
    setState(loaded.hydratedState);
    if (loaded.lastSyncedAt) {
      setLastSyncedAt(loaded.lastSyncedAt);
    }
    setStorageError(loaded.storageError);
    setIsHydrated(true);
  }, [authStatus, supabase, syncNow]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<ActionResult<void>> => {
      if (!supabase) {
        return {
          ok: false,
          error: "La sincronización en la nube no está configurada en este entorno.",
        };
      }

      const parsed = authCredentialsSchema.safeParse({ email, password });
      if (!parsed.success) {
        return {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            "Revisa tu correo electrónico y contraseña.",
        };
      }

      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) {
          return { ok: false, error: sanitizeSupabaseError(error, "auth") };
        }
        return { ok: true, data: undefined };
      } catch (error: unknown) {
        return { ok: false, error: sanitizeSupabaseError(error, "auth") };
      }
    },
    [supabase]
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string
    ): Promise<ActionResult<SignUpResultData>> => {
      if (!supabase) {
        return {
          ok: false,
          error: "La sincronización en la nube no está configurada en este entorno.",
        };
      }

      const parsed = authCredentialsSchema.safeParse({ email, password });
      if (!parsed.success) {
        return {
          ok: false,
          error:
            parsed.error.issues[0]?.message ??
            "Revisa tu correo electrónico y contraseña.",
        };
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) {
          return { ok: false, error: sanitizeSupabaseError(error, "auth") };
        }
        return {
          ok: true,
          data: { requiresEmailConfirmation: !data.session },
        };
      } catch (error: unknown) {
        return { ok: false, error: sanitizeSupabaseError(error, "auth") };
      }
    },
    [supabase]
  );

  const signOut = useCallback(async (): Promise<ActionResult<void>> => {
    if (!supabase) {
      return { ok: true, data: undefined };
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { ok: false, error: sanitizeSupabaseError(error, "auth") };
      }
      pulledForUserRef.current = null;
      setSyncStatus("local");
      setSyncError(null);
      return { ok: true, data: undefined };
    } catch (error: unknown) {
      return { ok: false, error: sanitizeSupabaseError(error, "auth") };
    }
  }, [supabase]);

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

      if (keysToPersist.includes("outboxQueue")) {
        setMutationVersion((prev) => prev + 1);
      }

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
      authStatus,
      userEmail,
      syncStatus,
      syncError,
      lastSyncedAt,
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
      signIn,
      signUp,
      signOut,
      syncNow,
      refreshData,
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
      authStatus,
      userEmail,
      syncStatus,
      syncError,
      lastSyncedAt,
      state,
      todayDateISO,
      signIn,
      signUp,
      signOut,
      syncNow,
      refreshData,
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
