import { z } from "zod";

/**
 * Esquema de variables de entorno públicas del cliente.
 * Nunca incluir service_role ni secretos de servidor en este archivo.
 * En Sprint 1-2 la app funciona 100% local si aún no se configuran credenciales.
 */
const optionalUrlSchema = z
  .union([z.literal(""), z.string().url()])
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const optionalKeySchema = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  });

export const envSchema = z
  .object({
    EXPO_PUBLIC_SUPABASE_URL: optionalUrlSchema,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: optionalKeySchema,
  })
  .superRefine((data, ctx) => {
    const hasUrl = Boolean(data.EXPO_PUBLIC_SUPABASE_URL);
    const hasKey = Boolean(data.EXPO_PUBLIC_SUPABASE_ANON_KEY);

    if (hasUrl !== hasKey) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Configura tanto EXPO_PUBLIC_SUPABASE_URL como EXPO_PUBLIC_SUPABASE_ANON_KEY, o deja ambas vacías en modo local.",
        path: [hasUrl ? "EXPO_PUBLIC_SUPABASE_ANON_KEY" : "EXPO_PUBLIC_SUPABASE_URL"],
      });
    }
  });

export type PublicEnv = z.infer<typeof envSchema>;

export function parsePublicEnv(input: Record<string, string | undefined>): PublicEnv {
  const result = envSchema.safeParse({
    EXPO_PUBLIC_SUPABASE_URL: input.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: input.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message).join(" ");
    throw new Error(`Configuración de entorno inválida: ${messages}`);
  }

  return result.data;
}

export const publicEnv: PublicEnv = parsePublicEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

export function isSupabaseConfigured(env: PublicEnv = publicEnv): boolean {
  return Boolean(env.EXPO_PUBLIC_SUPABASE_URL && env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
}
