import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSupabaseConfigured, parsePublicEnv } from "./env.ts";

describe("parsePublicEnv", () => {
  it("permite variables vacías para modo local en Sprint 1", () => {
    const env = parsePublicEnv({});
    assert.equal(env.EXPO_PUBLIC_SUPABASE_URL, undefined);
    assert.equal(env.EXPO_PUBLIC_SUPABASE_ANON_KEY, undefined);
    assert.equal(isSupabaseConfigured(env), false);
  });

  it("acepta par URL + anon key válido", () => {
    const env = parsePublicEnv({
      EXPO_PUBLIC_SUPABASE_URL: "https://ejemplo.supabase.co",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "anon-public-key-demo",
    });
    assert.equal(env.EXPO_PUBLIC_SUPABASE_URL, "https://ejemplo.supabase.co");
    assert.equal(env.EXPO_PUBLIC_SUPABASE_ANON_KEY, "anon-public-key-demo");
    assert.equal(isSupabaseConfigured(env), true);
  });

  it("rechaza una sola variable configurada", () => {
    assert.throws(
      () =>
        parsePublicEnv({
          EXPO_PUBLIC_SUPABASE_URL: "https://ejemplo.supabase.co",
        }),
      /Configuración de entorno inválida/
    );
  });

  it("rechaza una URL mal formada", () => {
    assert.throws(
      () =>
        parsePublicEnv({
          EXPO_PUBLIC_SUPABASE_URL: "no-es-una-url",
          EXPO_PUBLIC_SUPABASE_ANON_KEY: "anon-public-key-demo",
        }),
      /Configuración de entorno inválida/
    );
  });
});
