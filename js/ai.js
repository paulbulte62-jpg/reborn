// Analyse d'une photo de repas avec Claude (API Anthropic).
// La clé API de l'utilisateur reste sur l'appareil (localStorage) : elle n'est
// jamais enregistrée dans les données ni dans les sauvegardes.
// Le SDK officiel est chargé à la demande (connexion internet requise).

const SDK_URL = 'https://esm.sh/@anthropic-ai/sdk@1.8.0';
const MODEL = 'claude-opus-5-5';
const KEY_STORAGE = 'reborn_anthropic_api_key';

export function getApiKey() {
  try { return localStorage.getItem(KEY_STORAGE) || ''; } catch { return ''; }
}
export function setApiKey(key) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch { /* stockage indisponible */ }
}

let sdkPromise = null;
async function client(apiKey) {
  if (!sdkPromise) sdkPromise = import(/* @vite-ignore */ SDK_URL).catch((e) => { sdkPromise = null; throw e; });
  const mod = await sdkPromise;
  const Anthropic = mod.default || mod.Anthropic;
  return { anthropic: new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 }), mod };
}

const SCHEMA = {
  type: 'object',
  properties: {
    meal_description: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          kcal: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
          fat: { type: 'number' },
          fiber: { type: 'number' },
          confidence: { type: 'string', enum: ['haute', 'moyenne', 'basse'] },
        },
        required: ['name', 'grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'confidence'],
        additionalProperties: false,
      },
    },
    notes: { type: 'string' },
  },
  required: ['meal_description', 'items', 'notes'],
  additionalProperties: false,
};

const SYSTEM = `Tu es un diététicien expérimenté. On te montre la photo d'un repas ou d'un aliment.
Identifie chaque aliment visible, séparément (ex. riz, poulet, sauce, huile de cuisson probable, boisson).
Pour chacun, estime la quantité réellement servie en grammes (aliment tel que mangé : cuit pour les féculents et viandes cuites) à partir des repères visuels (taille de l'assiette, des couverts, de la main), puis calcule les calories, protéines, glucides (hors fibres), lipides et fibres pour cette quantité, en t'appuyant sur des valeurs de référence de type table Ciqual.
Tiens compte des matières grasses peu visibles (huile, beurre, sauce, fromage râpé) qui sont la principale source d'erreur.
Si un emballage ou une étiquette nutritionnelle est lisible, utilise ses valeurs.
N'invente pas d'aliment invisible ; si un élément est incertain, garde-le mais mets la confiance à « basse ».
Écris les noms d'aliments et les notes en français, de façon concise. Dans notes, signale en une ou deux phrases ce qui est le plus incertain.`;

function friendlyError(e, mod) {
  const A = mod?.default || {};
  const is = (name) => { const C = mod?.[name] || A[name]; return !!C && e instanceof C; };
  const status = e?.status;
  if (/credit balance|billing/i.test(e?.message || '')) return 'Crédit insuffisant sur ton compte Anthropic (console.anthropic.com → Billing).';
  if (is('AuthenticationError') || status === 401) return 'Clé API refusée : vérifie-la dans Paramètres.';
  if (is('PermissionDeniedError') || status === 403) return 'Cette clé API n’a pas accès au modèle demandé.';
  if (is('RateLimitError') || status === 429) return 'Trop de demandes en peu de temps : réessaie dans une minute.';
  if (is('APIConnectionError')) return 'Pas de connexion internet : l’analyse photo a besoin du réseau.';
  if (status >= 500) return 'Service d’analyse momentanément indisponible : réessaie plus tard.';
  return e?.message || 'Analyse impossible';
}

// dataUrl : image JPEG redimensionnée. note : précisions facultatives de l'utilisateur.
export async function analyzeMealPhoto({ dataUrl, note }) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('Ajoute ta clé API Anthropic dans Paramètres pour utiliser l’analyse photo.');
  let mod;
  let anthropic;
  try {
    ({ anthropic, mod } = await client(apiKey));
  } catch {
    throw new Error('Impossible de charger le module d’analyse : vérifie ta connexion internet.');
  }
  const m = String(dataUrl).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) throw new Error('Photo invalide');
  const content = [
    { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } },
    { type: 'text', text: note ? `Précisions de ma part : ${note}` : 'Analyse ce repas.' },
  ];
  const params = {
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content }],
  };
  let response;
  try {
    // Repli automatique côté serveur si le modèle décline la demande (filtres de sécurité).
    response = await anthropic.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  } catch (e) {
    if (e?.status === 400 && /fallback|beta/i.test(e.message || '')) {
      try { response = await anthropic.messages.create(params); } catch (e2) { throw new Error(friendlyError(e2, mod)); }
    } else {
      throw new Error(friendlyError(e, mod));
    }
  }
  if (response.stop_reason === 'refusal') throw new Error('L’analyse a été refusée pour cette image. Utilise la recherche ou la saisie libre.');
  if (response.stop_reason === 'max_tokens') throw new Error('Réponse incomplète : réessaie avec une photo plus simple.');
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Réponse illisible : réessaie.'); }
  const items = (data.items || []).filter((it) => it && it.name && it.grams > 0).map((it) => ({
    name: String(it.name).slice(0, 80),
    grams: Math.round(it.grams),
    kcal: Math.max(0, Math.round(it.kcal)),
    protein: Math.max(0, Math.round(it.protein * 10) / 10),
    carbs: Math.max(0, Math.round(it.carbs * 10) / 10),
    fat: Math.max(0, Math.round(it.fat * 10) / 10),
    fiber: Math.max(0, Math.round(it.fiber * 10) / 10),
    confidence: it.confidence,
  }));
  return { description: data.meal_description || '', notes: data.notes || '', items, model: response.model };
}

// Vérifie la clé sans consommer de crédit (liste des modèles).
export async function checkApiKey(key) {
  let mod;
  try {
    const c = await client(key);
    mod = c.mod;
    await c.anthropic.models.retrieve(MODEL);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: mod ? friendlyError(e, mod) : 'Impossible de joindre Anthropic : vérifie ta connexion.' };
  }
}
