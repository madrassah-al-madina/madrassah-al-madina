import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://madrassah-al-madina.github.io",
  "https://adil357.github.io",
]);
const APP_REDIRECT = "https://madrassah-al-madina.github.io/madrassah-al-madina/";

function corsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
  if (origin && allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers });
}
function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "ton adresse e-mail";
  return (local.length > 1 ? local[0] + "***" : "*") + "@" + domain;
}

// Si la géolocalisation échoue, on exige une validation e-mail plutôt que de
// laisser passer silencieusement une connexion dont le pays est inconnu.
async function getCountryCode(req: Request): Promise<string | null> {
  const ip = req.headers.get("cf-connecting-ip")
    || req.headers.get("x-real-ip")
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "";
  if (!ip || ip.length > 80 || /[^0-9a-fA-F:.]/.test(ip)) return null;
  try {
    const response = await fetch("https://ipwho.is/" + encodeURIComponent(ip), {
      signal: AbortSignal.timeout(4000),
      headers: { "Accept": "application/json" },
    });
    if (!response.ok) return null;
    const geo = await response.json();
    if (geo?.success !== true || typeof geo?.country_code !== "string") return null;
    return geo.country_code.toUpperCase();
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405, headers);

  let stage = "request";
  try {
    const body = await req.json();
    const identifier = body?.identifier;
    const password = body?.password;
    if (typeof identifier !== "string" || typeof password !== "string" ||
        identifier.trim().length < 2 || password.length < 1 ||
        identifier.length > 100 || password.length > 200) {
      return json({ error: "Identifiant ou mot de passe incorrect." }, 400, headers);
    }

    stage = "keys";
    const url = Deno.env.get("SUPABASE_URL");
    const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    if (!url || !publishableKeys.default || !secretKeys.default) {
      console.error("login diagnostic", { stage, result: "missing_server_configuration" });
      return json({ error: "Connexion momentanément indisponible. Réessaie." }, 500, headers);
    }
    const anon = createClient(url, publishableKeys.default, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const admin = createClient(url, secretKeys.default, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    stage = "profile_lookup";
    const cleanIdentifier = identifier.trim().toLowerCase();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id")
      .ilike("username", cleanIdentifier)
      .maybeSingle();
    if (profileError) {
      console.error("login diagnostic", { stage, code: profileError.code ?? null });
      return json({ error: "Connexion momentanément indisponible. Réessaie." }, 500, headers);
    }
    if (!profile) return json({ error: "Identifiant ou mot de passe incorrect." }, 401, headers);

    stage = "auth_user_lookup";
    const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.id);
    const email = userData?.user?.email?.trim().toLowerCase();
    if (userError || !email) {
      console.error("login diagnostic", { stage, code: userError?.code ?? null });
      return json({ error: "Connexion momentanément indisponible. Réessaie." }, 500, headers);
    }

    stage = "password_signin";
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      console.warn("login diagnostic", { stage, code: error?.code ?? null, status: error?.status ?? null });
      return json({ error: "Identifiant ou mot de passe incorrect." }, 401, headers);
    }

    stage = "location_check";
    const countryCode = await getCountryCode(req);
    // France (FR), y compris La Réunion, est le pays de confiance.
    if (countryCode !== "FR") {
      // Les comptes élèves/parents sans e-mail personnel ne doivent jamais
      // envoyer un lien à leur alias technique en .invalid.
      if (email.endsWith(".invalid") || !email.includes("@")) {
        return json({
          error: "Connexion bloquée : une connexion depuis l'étranger (ou une localisation impossible à vérifier) nécessite une adresse e-mail personnelle. Contacte l'administration de la madrassah pour faire vérifier ton déplacement.",
        }, 200, headers);
      }

      stage = "email_approval";
      const { error: otpError } = await anon.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: APP_REDIRECT,
        },
      });
      if (otpError) {
        console.error("login diagnostic", { stage, code: otpError.code ?? null, status: otpError.status ?? null });
        return json({
          error: "Connexion bloquée par sécurité, mais l'e-mail de validation n'a pas pu être envoyé. Réessaie dans une minute ou contacte l'administration.",
        }, 200, headers);
      }
      return json({
        email_approval_required: true,
        email_hint: maskEmail(email),
      }, 200, headers);
    }

    return json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      token_type: data.session.token_type,
      expires_in: data.session.expires_in,
      user: { id: data.user.id },
    }, 200, headers);
  } catch (error) {
    console.error("login diagnostic", {
      stage,
      error_type: error instanceof Error ? error.name : "unknown",
    });
    return json({ error: "Connexion momentanément indisponible. Réessaie." }, 500, headers);
  }
});
