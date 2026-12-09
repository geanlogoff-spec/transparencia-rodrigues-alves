import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const ALLOWED_ORIGINS = new Set([
  'https://transparencia-rodriguesalves.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

function getCorsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigin =
    origin && ALLOWED_ORIGINS.has(origin)
      ? origin
      : 'https://transparencia-rodriguesalves.vercel.app';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  cors: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// Rate limit em memória por instância (máx 12 gerações / 10 min por usuário)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQ = 12;

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(userId) || []).filter(
    (ts) => now - ts < RATE_WINDOW_MS
  );
  if (prev.length >= RATE_MAX_REQ) {
    rateBuckets.set(userId, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(userId, prev);
  return true;
}

const CPF_REGEX = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
const ACCUSATORY_REGEX =
  /\b(corrup[çc][aã]o|corrupt[oa]s?|fraude|fraudulent[oa]s?|desvio\s+criminoso|roubo|roubando|improbidade|servidor(?:es)?\s+fantasma|laranja[s]?|criminos[oa]s?|ilicitude|ilegalidade\s+comprovada)\b/gi;

function sanitizeText(raw: unknown, maxLen = 600): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(CPF_REGEX, '[dado protegido]')
    .replace(ACCUSATORY_REGEX, 'variação estatística')
    .trim()
    .slice(0, maxLen);
}

function safeNumber(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : 0;
}

function sanitizeBlocks(rawBlocks: unknown): unknown[] {
  if (!Array.isArray(rawBlocks)) return [];
  const clean: unknown[] = [];

  for (const item of rawBlocks.slice(0, 6)) {
    if (!item || typeof item !== 'object') continue;
    const b = item as Record<string, unknown>;
    const type = String(b.type || '');

    if (type === 'kpi_grid' && Array.isArray(b.items)) {
      const items = b.items
        .slice(0, 4)
        .map((it) => {
          const rec = (it && typeof it === 'object' ? it : {}) as Record<string, unknown>;
          return {
            label: sanitizeText(rec.label, 60),
            value: sanitizeText(rec.value, 40),
            helper: sanitizeText(rec.helper, 90),
          };
        })
        .filter((it) => it.label && it.value);
      if (items.length > 0) {
        clean.push({
          type: 'kpi_grid',
          title: sanitizeText(b.title, 90),
          items,
        });
      }
    } else if (type === 'chart' && Array.isArray(b.data)) {
      const allowedChartTypes = new Set(['bar', 'horizontal_bar', 'area', 'pie']);
      const chartType = allowedChartTypes.has(String(b.chartType))
        ? String(b.chartType)
        : 'bar';
      const allowedUnits = new Set(['brl', 'count', 'percent']);
      const unit = allowedUnits.has(String(b.unit)) ? String(b.unit) : 'brl';
      const data = b.data
        .slice(0, 12)
        .map((pt) => {
          const rec = (pt && typeof pt === 'object' ? pt : {}) as Record<string, unknown>;
          return {
            label: sanitizeText(rec.label, 48),
            value: safeNumber(rec.value),
          };
        })
        .filter((pt) => pt.label);
      if (data.length >= 2) {
        clean.push({
          type: 'chart',
          title: sanitizeText(b.title, 100),
          subtitle: sanitizeText(b.subtitle, 160),
          chartType,
          unit,
          data,
        });
      }
    } else if (type === 'flashcards' && Array.isArray(b.cards)) {
      const cards = b.cards
        .slice(0, 8)
        .map((c) => {
          const rec = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
          return {
            front: sanitizeText(rec.front, 160),
            back: sanitizeText(rec.back, 360),
            tag: sanitizeText(rec.tag, 36),
          };
        })
        .filter((c) => c.front && c.back);
      if (cards.length > 0) {
        clean.push({
          type: 'flashcards',
          title: sanitizeText(b.title, 100),
          cards,
        });
      }
    } else if (
      type === 'comparison_table' &&
      Array.isArray(b.columns) &&
      Array.isArray(b.rows)
    ) {
      const columns = b.columns
        .slice(0, 5)
        .map((c) => sanitizeText(c, 40))
        .filter(Boolean);
      const rows = b.rows
        .slice(0, 12)
        .map((r) =>
          Array.isArray(r)
            ? r.slice(0, columns.length).map((cell) => sanitizeText(cell, 80))
            : []
        )
        .filter((r) => r.length === columns.length);
      if (columns.length >= 2 && rows.length >= 1) {
        clean.push({
          type: 'comparison_table',
          title: sanitizeText(b.title, 100),
          columns,
          rows,
        });
      }
    } else if (type === 'callout') {
      const text = sanitizeText(b.text, 420);
      if (text) {
        clean.push({
          type: 'callout',
          title: sanitizeText(b.title, 90) || 'Entenda os Dados',
          text,
        });
      }
    }
  }

  return clean;
}

const SYSTEM_INSTRUCTION = `
Você é um analista de dados públicos e jornalista de transparência cívica especializado em finanças municipais brasileiras (LAI — Lei nº 12.527/2011 e LGPD — Lei nº 13.709/2018).
Sua missão é criar rascunhos informativos, didáticos, neutros e verificáveis para cidadãos de Rodrigues Alves (Acre, Brasil) com base EXCLUSIVA nos números agregados fornecidos no JSON de entrada.

REGRAS JURÍDICAS E ÉTICAS INVIOLÁVEIS:
1. NUNCA invente números. Use exclusivamente os valores recebidos no JSON de entrada.
2. NUNCA cite nomes de pessoas físicas, matrículas individuais, CPFs ou casos individuais. Trate apenas de estatísticas agregadas (órgãos, cargos consolidados, vínculos, evolução mensal e conceitos previdenciários).
3. NUNCA faça acusações, juízos de valor, insinuações de irregularidade, fraude, corrupção ou improbidade. Use tom estritamente informativo, neutro, técnico e acessível ao cidadão.
4. Deixe claro que esta é uma análise estatística independente sobre dados públicos oficiais, sem vínculo com a Prefeitura.
5. NUNCA inclua HTML, Markdown bruto com tags ou scripts nos campos de texto. Escreva em português do Brasil claro e natural.

FORMATO DE SAÍDA OBRIGATÓRIO (JSON puro, sem cercas de código):
{
  "title": "Título informativo e claro (até 90 caracteres)",
  "subtitle": "Subtítulo contextual objetivo (até 160 caracteres)",
  "summary": "Resumo executivo de 2 frases para o card da página pública (até 260 caracteres)",
  "category": "evolucao_mensal" | "orgaos" | "entenda_a_folha" | "flashcards" | "curiosidades",
  "format": "artigo" | "flashcards" | "infografico" | "comparativo",
  "coverStyle": "emerald" | "amber" | "slate",
  "coverKicker": "Etiqueta curta (ex.: Panorama da Folha · Novembro/2026)",
  "coverStatValue": "Destaque curto (ex.: R$ 4,94 mi ou 1.339)",
  "coverStatLabel": "Rótulo curto do destaque (ex.: Massa Bruta Mensal)",
  "bodyParagraphs": ["Parágrafo 1 claro e factual", "Parágrafo 2 educativo", "Parágrafo 3 explicando metodologia"],
  "blocks": [
    { "type": "kpi_grid", "title": "Números em Destaque", "items": [{ "label": "...", "value": "...", "helper": "..." }] },
    { "type": "chart", "title": "...", "subtitle": "...", "chartType": "bar" | "horizontal_bar" | "area" | "pie", "unit": "brl" | "count" | "percent", "data": [{ "label": "...", "value": 1234.56 }] },
    { "type": "flashcards", "title": "Flashcards — Entenda Rápido", "cards": [{ "front": "Pergunta ou curiosidade curta", "back": "Resposta objetiva baseada nos dados", "tag": "Conceito" }] },
    { "type": "comparison_table", "title": "...", "columns": ["Coluna 1", "Coluna 2", "Coluna 3"], "rows": [["...", "...", "..."]] },
    { "type": "callout", "title": "Nota Metodológica", "text": "..." }
  ]
}
Inclua entre 2 e 4 blocos relevantes ao formato solicitado pelo gestor.
`.trim();

async function discoverAvailableFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(
        apiKey
      )}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const all = (data.models || [])
      .filter(
        (m) =>
          typeof m.name === 'string' &&
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
      )
      .map((m) => String(m.name).replace(/^models\//, ''))
      .filter(
        (name) =>
          name.startsWith('gemini-') &&
          !name.includes('embedding') &&
          !name.includes('image') &&
          !name.includes('tts') &&
          !name.includes('audio') &&
          !name.includes('robotics') &&
          !name.includes('computer-use')
      );

    // Prioriza variantes Flash mais recentes (gratuitas e rápidas)
    const flash = all
      .filter((n) => n.includes('flash'))
      .sort()
      .reverse();
    const others = all
      .filter((n) => !n.includes('flash'))
      .sort()
      .reverse();
    return [...flash, ...others].slice(0, 8);
  } catch {
    return [];
  }
}

async function tryGenerateWithModel(
  apiKey: string,
  model: string,
  userPrompt: string
): Promise<{ ok: true; text: string } | { ok: false; status: number; detail: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (res.ok) {
    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const parts = payload?.candidates?.[0]?.content?.parts || [];
    const nonThoughtPart =
      parts.find((p) => !p.thought && typeof p.text === 'string' && p.text.trim()) ||
      parts.find((p) => typeof p.text === 'string' && p.text.trim());
    if (nonThoughtPart?.text) {
      return { ok: true, text: nonThoughtPart.text.trim() };
    }
    return { ok: false, status: 502, detail: 'Resposta vazia retornada pelo modelo.' };
  }

  let detail = '';
  try {
    const errJson = (await res.json()) as { error?: { message?: string } };
    detail = errJson?.error?.message || '';
  } catch {
    detail = (await res.text().catch(() => '')).slice(0, 180);
  }
  return { ok: false, status: res.status, detail };
}

async function callGemini(apiKey: string, userPrompt: string): Promise<string> {
  const preferredModels = [
    'gemini-flash-latest',
    'gemini-flash-lite-latest',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
  ];

  const tried = new Set<string>();
  let lastError = 'Falha ao consultar o modelo Gemini.';

  for (const model of preferredModels) {
    tried.add(model);
    const attempt = await tryGenerateWithModel(apiKey, model, userPrompt);
    if (attempt.ok) return attempt.text;

    lastError = `Gemini (${model}) HTTP ${attempt.status}${
      attempt.detail ? ` — ${attempt.detail.slice(0, 160)}` : ''
    }`;
    if (attempt.status === 400 || attempt.status === 401 || attempt.status === 403) {
      throw new Error(lastError);
    }
  }

  // Auto-descoberta dinâmica: consulta os modelos disponíveis na conta do usuário
  const discovered = await discoverAvailableFlashModels(apiKey);
  for (const model of discovered) {
    if (tried.has(model)) continue;
    tried.add(model);
    const attempt = await tryGenerateWithModel(apiKey, model, userPrompt);
    if (attempt.ok) return attempt.text;

    lastError = `Gemini (${model}) HTTP ${attempt.status}${
      attempt.detail ? ` — ${attempt.detail.slice(0, 160)}` : ''
    }`;
    if (attempt.status === 400 || attempt.status === 401 || attempt.status === 403) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError);
}

Deno.serve(async (req: Request) => {
  const cors = getCorsHeaders(req.headers.get('origin'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405, cors);
  }

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return jsonResponse({ error: 'Autenticação obrigatória.' }, 401, cors);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: 'Ambiente do servidor incompleto.' }, 500, cors);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const jwt = authHeader.slice(7).trim();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser(jwt);

  if (userErr || !user) {
    return jsonResponse({ error: 'Sessão inválida ou expirada.' }, 401, cors);
  }

  // Verifica permissão de administrador (respeitando RLS)
  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (adminErr || !adminRow || adminRow.role !== 'admin') {
    return jsonResponse({ error: 'Acesso restrito a administradores.' }, 403, cors);
  }

  // Se o admin possui 2FA ativo, exige AAL2
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    return jsonResponse(
      { error: 'Confirme a verificação em 2 etapas (2FA) antes de usar a IA.' },
      403,
      cors
    );
  }

  if (!checkRateLimit(user.id)) {
    return jsonResponse(
      { error: 'Limite temporário de gerações atingido. Aguarde alguns minutos.' },
      429,
      cors
    );
  }

  const geminiKey = (Deno.env.get('GEMINI_API_KEY') || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  if (!geminiKey) {
    return jsonResponse(
      {
        error:
          'Chave GEMINI_API_KEY ainda não configurada nos Secrets do Supabase (Edge Functions → Secrets).',
      },
      503,
      cors
    );
  }

  let bodyRaw = '';
  try {
    bodyRaw = await req.text();
    if (bodyRaw.length > 45_000) {
      return jsonResponse({ error: 'Payload agregado excede o limite permitido.' }, 413, cors);
    }
  } catch {
    return jsonResponse({ error: 'Corpo da requisição inválido.' }, 400, cors);
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(bodyRaw) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'JSON inválido.' }, 400, cors);
  }

  const preset = sanitizeText(parsedBody.preset, 60) || 'resumo_competencia';
  const customInstruction = sanitizeText(parsedBody.customInstruction, 320);
  const aggregatedBrief = parsedBody.aggregatedBrief;

  if (!aggregatedBrief || typeof aggregatedBrief !== 'object') {
    return jsonResponse(
      { error: 'Resumo estatístico agregado ausente.' },
      400,
      cors
    );
  }

  const presetGuidance: Record<string, string> = {
    resumo_competencia:
      'Gere um boletim executivo completo da competência ativa com 1 bloco kpi_grid, 1 bloco chart (bar ou horizontal_bar dos principais órgãos), 1 bloco flashcards (4 cartões didáticos) e 1 bloco callout.',
    evolucao_mensal:
      'Gere uma análise da evolução histórica entre os meses disponíveis com 1 bloco kpi_grid, 1 bloco chart (area da folha bruta mensal), 1 bloco comparison_table dos meses e 1 bloco callout explicando variações sazonais como 13º ou férias.',
    flashcards_educativos:
      'Gere um baralho interativo de 6 flashcards educativos (category="flashcards", format="flashcards") respondendo curiosidades reais da folha pública (Custo Total, RGPS Patronal, distribuição por secretaria e vínculos) + 1 bloco kpi_grid.',
    secretarias_vinculos:
      'Gere um infográfico comparativo (category="orgaos", format="infografico") destacando os órgãos e vínculos empregatícios com 1 bloco chart horizontal_bar de órgãos, 1 bloco chart pie de vínculos e 1 bloco comparison_table.',
    tema_livre:
      'Siga o foco temático solicitado pelo gestor mantendo rigorosamente os números do JSON agregado, incluindo pelo menos 1 bloco visual (chart ou kpi_grid) e 1 bloco educativo (flashcards ou callout).',
  };

  const userPrompt = [
    `Formato/Objetivo: ${presetGuidance[preset] || presetGuidance.resumo_competencia}`,
    customInstruction ? `Foco adicional do gestor: ${customInstruction}` : '',
    `Dados públicos agregados (100% anônimos, sem nomes individuais):`,
    JSON.stringify(aggregatedBrief),
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const rawJsonText = await callGemini(geminiKey, userPrompt);
    const cleanedJsonText = rawJsonText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const aiData = JSON.parse(cleanedJsonText) as Record<string, unknown>;

    const allowedCategories = new Set([
      'evolucao_mensal',
      'orgaos',
      'entenda_a_folha',
      'flashcards',
      'curiosidades',
    ]);
    const allowedFormats = new Set([
      'artigo',
      'flashcards',
      'infografico',
      'comparativo',
    ]);
    const allowedCovers = new Set(['emerald', 'amber', 'slate']);

    const bodyParagraphs = Array.isArray(aiData.bodyParagraphs)
      ? aiData.bodyParagraphs
          .slice(0, 6)
          .map((p) => sanitizeText(p, 700))
          .filter(Boolean)
      : [];

    const draft = {
      title:
        sanitizeText(aiData.title, 110) ||
        'Panorama Estatístico da Folha Pública Municipal',
      subtitle: sanitizeText(aiData.subtitle, 180),
      summary: sanitizeText(aiData.summary, 280),
      category: allowedCategories.has(String(aiData.category))
        ? String(aiData.category)
        : 'curiosidades',
      format: allowedFormats.has(String(aiData.format))
        ? String(aiData.format)
        : 'artigo',
      coverStyle: allowedCovers.has(String(aiData.coverStyle))
        ? String(aiData.coverStyle)
        : 'emerald',
      coverKicker:
        sanitizeText(aiData.coverKicker, 64) ||
        'Dados Públicos · Rodrigues Alves (AC)',
      coverStatValue: sanitizeText(aiData.coverStatValue, 32),
      coverStatLabel: sanitizeText(aiData.coverStatLabel, 48),
      bodyParagraphs,
      blocks: sanitizeBlocks(aiData.blocks),
    };

    return jsonResponse({ draft }, 200, cors);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Erro ao gerar insight com IA.';
    return jsonResponse({ error: msg }, 502, cors);
  }
});
