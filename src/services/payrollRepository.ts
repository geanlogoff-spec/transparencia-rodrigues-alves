import {
  FolhaType,
  PayrollDataset,
  PayrollDatasetSummary,
  RubricaItem,
  ServidorConsolidado,
} from '../types/payroll';
import { buildStandardCompetenciaMeta, CompetenciaInput } from '../utils/competencia';
import {
  createEphemeralAuthClient,
  isSupabaseConfigured,
  requireSupabase,
  setAuthPersistence,
} from './supabaseClient';

interface CompetenciaRow {
  id: string;
  competencia_key: string;
  label: string;
  file_name: string;
  original_file_name?: string | null;
  competencia_month: number;
  competencia_year: number;
  folha_type: FolhaType;
  encoding: string;
  total_raw_rows: number;
  total_servidores: number;
  total_orgaos: number;
  total_bruto: number | string;
  total_liquido: number | string;
  total_encargos_patronais: number | string;
  warnings?: unknown;
  published_in_public: boolean;
  is_default_public: boolean;
  imported_at: string;
}

const COMPETENCIA_PUBLIC_COLUMNS = [
  'id',
  'competencia_key',
  'label',
  'file_name',
  'competencia_month',
  'competencia_year',
  'folha_type',
  'encoding',
  'total_raw_rows',
  'total_servidores',
  'total_orgaos',
  'total_bruto',
  'total_liquido',
  'total_encargos_patronais',
  'published_in_public',
  'is_default_public',
  'imported_at',
].join(',');

const COMPETENCIA_ADMIN_COLUMNS = `${COMPETENCIA_PUBLIC_COLUMNS},original_file_name,warnings`;

interface ServidorRow {
  competencia_id: string;
  unique_key: string;
  entidade: string;
  nome: string;
  cargo: string;
  matricula: string;
  tipo_matricula: string;
  vinculo: string;
  orgao: string;
  lotacao: string;
  nivel_salarial: string;
  organograma: string;
  contrib_empregado_rgps: number | string;
  contrib_empregado_rat_fat: number | string;
  contrib_patronal_rgps: number | string;
  situacao: string;
  remuneracao_contratual: number | string;
  remuneracao_bruta: number | string;
  remuneracao_liquida: number | string;
  efetivo_comissionado: boolean;
  efetivo_comissionado_raw: string;
  rubricas: unknown;
  total_rubricas_valor: number | string;
  quantidade_linhas_csv: number;
}

const servidoresCache = new Map<string, ServidorConsolidado[]>();
const inFlightServidores = new Map<string, Promise<ServidorConsolidado[]>>();

const REQUEST_PAGE_SIZE = 5000;
const MAX_CONCURRENT_PAGES = 4;
const INSERT_BATCH_SIZE = 300;

interface PaginatedPageResult<T> {
  rows: T[];
  totalCount: number | null;
}

interface FetchAllPaginatedOptions<T> {
  fetchPage: (
    from: number,
    to: number,
    includeCount: boolean
  ) => Promise<PaginatedPageResult<T>>;
  getRowKey: (row: T) => string;
  requestedPageSize?: number;
  maxRetries?: number;
}

async function fetchAllPaginatedRows<T>(
  options: FetchAllPaginatedOptions<T>,
  attempt = 0
): Promise<T[]> {
  const requestedPageSize = options.requestedPageSize ?? REQUEST_PAGE_SIZE;
  const maxRetries = options.maxRetries ?? 1;

  const first = await options.fetchPage(0, requestedPageSize - 1, true);
  if (first.rows.length === 0) {
    return [];
  }

  const collected: T[] = [...first.rows];
  const effectivePageSize = first.rows.length;
  const expectedCount = first.totalCount;

  if (expectedCount !== null && expectedCount > collected.length) {
    const ranges: Array<{ from: number; to: number }> = [];
    for (let from = effectivePageSize; from < expectedCount; from += effectivePageSize) {
      const to = Math.min(from + effectivePageSize - 1, expectedCount - 1);
      ranges.push({ from, to });
    }

    for (let i = 0; i < ranges.length; i += MAX_CONCURRENT_PAGES) {
      const batch = ranges.slice(i, i + MAX_CONCURRENT_PAGES);
      const pages = await Promise.all(
        batch.map(({ from, to }) => options.fetchPage(from, to, false))
      );
      for (const page of pages) {
        collected.push(...page.rows);
      }
    }
  } else if (expectedCount === null && first.rows.length >= requestedPageSize) {
    // Fallback seguro caso o servidor/proxy não retorne contagem exata no header
    let offset = effectivePageSize;
    while (true) {
      const page = await options.fetchPage(
        offset,
        offset + effectivePageSize - 1,
        false
      );
      if (page.rows.length === 0) break;
      collected.push(...page.rows);
      if (page.rows.length < effectivePageSize) break;
      offset += page.rows.length;
    }
  }

  // Deduplicação defensiva preservando a ordem determinística
  const seen = new Set<string>();
  const deduped: T[] = [];
  for (const row of collected) {
    const key = options.getRowKey(row);
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(row);
    }
  }

  // Verificação de integridade contra totalCount (retenta uma vez em caso de escrita concorrente)
  if (expectedCount !== null && deduped.length < expectedCount && attempt < maxRetries) {
    return fetchAllPaginatedRows(options, attempt + 1);
  }

  return deduped;
}

function toNum(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function parseWarnings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item));
}

function parseRubricas(raw: unknown): RubricaItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      descricao: String(rec.descricao ?? 'Sem detalhamento de rubrica (consolidado)'),
      valor: toNum(rec.valor as number | string),
      linhaOriginal: Math.round(toNum(rec.linhaOriginal as number | string)) || 1,
    };
  });
}

function mapCompetenciaRowToDataset(row: CompetenciaRow): PayrollDataset {
  const cached = servidoresCache.get(row.id);
  const summary: PayrollDatasetSummary = {
    totalServidores: Number(row.total_servidores) || 0,
    totalOrgaos: Number(row.total_orgaos) || 0,
    totalBruto: toNum(row.total_bruto),
    totalLiquido: toNum(row.total_liquido),
    totalEncargosPatronais: toNum(row.total_encargos_patronais),
  };

  return {
    id: row.id,
    fileName: row.file_name,
    originalFileName: row.original_file_name || row.file_name,
    label: row.label,
    competenciaMonth: row.competencia_month,
    competenciaYear: row.competencia_year,
    folhaType: row.folha_type,
    competenciaKey: row.competencia_key,
    publishedInPublic: row.published_in_public,
    isDefaultPublic: row.is_default_public,
    importedAt: row.imported_at,
    encoding: row.encoding || 'UTF-8',
    totalRawRows: Number(row.total_raw_rows) || summary.totalServidores,
    servidores: cached ?? [],
    servidoresLoaded: Boolean(cached),
    summary,
    warnings: parseWarnings(row.warnings),
    isSample: false,
    source: 'supabase',
  };
}

function mapServidorRowToModel(row: ServidorRow): ServidorConsolidado {
  return {
    id: row.unique_key,
    entidade: row.entidade || '',
    nome: row.nome || '',
    cargo: row.cargo || '',
    matricula: row.matricula || '',
    tipoMatricula: row.tipo_matricula || '',
    vinculo: row.vinculo || '',
    orgao: row.orgao || '',
    lotacao: row.lotacao || '',
    nivelSalarial: row.nivel_salarial || '',
    organograma: row.organograma || '',
    contribEmpregadoRGPS: toNum(row.contrib_empregado_rgps),
    contribEmpregadoRatFat: toNum(row.contrib_empregado_rat_fat),
    contribPatronalRGPS: toNum(row.contrib_patronal_rgps),
    situacao: row.situacao || '',
    remuneracaoContratual: toNum(row.remuneracao_contratual),
    remuneracaoBruta: toNum(row.remuneracao_bruta),
    remuneracaoLiquida: toNum(row.remuneracao_liquida),
    efetivoComissionado: Boolean(row.efetivo_comissionado),
    efetivoComissionadoRaw:
      row.efetivo_comissionado_raw || (row.efetivo_comissionado ? 'Sim' : 'Não'),
    rubricas: parseRubricas(row.rubricas),
    totalRubricasValor: toNum(row.total_rubricas_valor),
    quantidadeLinhasCSV: Number(row.quantidade_linhas_csv) || 1,
  };
}

export function buildDatasetSummary(servidores: ServidorConsolidado[]): PayrollDatasetSummary {
  const orgaos = new Set<string>();
  let totalBruto = 0;
  let totalLiquido = 0;
  let totalEncargosPatronais = 0;

  for (const srv of servidores) {
    if (srv.orgao) orgaos.add(srv.orgao);
    totalBruto += srv.remuneracaoBruta;
    totalLiquido += srv.remuneracaoLiquida;
    totalEncargosPatronais += srv.contribPatronalRGPS + srv.contribEmpregadoRatFat;
  }

  return {
    totalServidores: servidores.length,
    totalOrgaos: orgaos.size,
    totalBruto: Number(totalBruto.toFixed(2)),
    totalLiquido: Number(totalLiquido.toFixed(2)),
    totalEncargosPatronais: Number(totalEncargosPatronais.toFixed(2)),
  };
}

export function invalidateCompetenciaCache(competenciaId?: string): void {
  if (competenciaId) {
    servidoresCache.delete(competenciaId);
    inFlightServidores.delete(competenciaId);
  } else {
    servidoresCache.clear();
    inFlightServidores.clear();
  }
}

export async function checkUserIsPlatformAdmin(
  userId: string
): Promise<{ isAdmin: boolean; email: string | null }> {
  if (!isSupabaseConfigured) {
    return { isAdmin: false, email: null };
  }
  const client = requireSupabase();
  const { data, error } = await client
    .from('admin_profiles')
    .select('email, role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data) {
    return { isAdmin: false, email: null };
  }
  return { isAdmin: data.role === 'admin', email: data.email };
}

type AuditAction =
  | 'competencia_import'
  | 'competencia_update'
  | 'competencia_toggle_public'
  | 'competencia_set_default'
  | 'competencia_delete'
  | 'password_update'
  | 'mfa_enrolled'
  | 'mfa_unenrolled'
  | 'sessions_revoked';

export interface AdminSignInResult {
  email: string;
  requiresMfa: boolean;
  factorId: string | null;
}

export interface AdminMfaStatus {
  enabled: boolean;
  factorId: string | null;
  friendlyName: string | null;
}

export interface AdminMfaEnrollData {
  factorId: string;
  qrCode: string;
  secret: string;
}

async function recordAuditLog(
  action: AuditAction,
  targetId: string | null,
  competenciaKey: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    const client = requireSupabase();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) return;
    await client.from('audit_logs').insert({
      actor_id: user.id,
      actor_email: user.email || '',
      action,
      target_id: targetId,
      competencia_key: competenciaKey,
      details,
    });
  } catch {
    // Log de auditoria nunca deve derrubar a ação principal em caso de oscilação de rede
  }
}

async function verifyCurrentPasswordStateless(
  email: string,
  currentPassword: string
): Promise<void> {
  const ephemeral = createEphemeralAuthClient();
  const { error } = await ephemeral.auth.signInWithPassword({
    email: email.trim(),
    password: currentPassword,
  });
  if (error) {
    throw new Error('A senha atual informada está incorreta.');
  }
}

export async function checkCurrentSessionMfaRequirement(): Promise<{
  requiresMfa: boolean;
  factorId: string | null;
}> {
  if (!isSupabaseConfigured) return { requiresMfa: false, factorId: null };
  const client = requireSupabase();
  const { data: aalData, error: aalError } =
    await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalError || !aalData) {
    return { requiresMfa: false, factorId: null };
  }
  if (aalData.nextLevel === 'aal2' && aalData.currentLevel !== 'aal2') {
    const { data: factors } = await client.auth.mfa.listFactors();
    const verifiedTotp = factors?.totp?.find((f) => f.status === 'verified');
    if (verifiedTotp) {
      return { requiresMfa: true, factorId: verifiedTotp.id };
    }
  }
  return { requiresMfa: false, factorId: null };
}

export async function signInAdminWithEmail(
  email: string,
  password: string,
  rememberSession = true
): Promise<AdminSignInResult> {
  const client = requireSupabase();
  setAuthPersistence(rememberSession);

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    throw new Error('E-mail ou senha inválidos.');
  }

  const adminCheck = await checkUserIsPlatformAdmin(data.user.id);
  if (!adminCheck.isAdmin) {
    await client.auth.signOut();
    throw new Error('Acesso não autorizado. Verifique suas credenciais.');
  }

  const mfaCheck = await checkCurrentSessionMfaRequirement();
  return {
    email: adminCheck.email || data.user.email || email.trim(),
    requiresMfa: mfaCheck.requiresMfa,
    factorId: mfaCheck.factorId,
  };
}

export async function verifyAdminMfaCode(
  factorId: string,
  code: string
): Promise<void> {
  const client = requireSupabase();
  const cleanCode = code.replace(/\D/g, '');
  if (cleanCode.length !== 6) {
    throw new Error('Informe o código de 6 dígitos do aplicativo autenticador.');
  }

  const { data: challenge, error: chErr } = await client.auth.mfa.challenge({
    factorId,
  });
  if (chErr || !challenge) {
    throw new Error('Não foi possível iniciar a validação em 2 etapas.');
  }

  const { error: verErr } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: cleanCode,
  });
  if (verErr) {
    throw new Error('Código 2FA inválido ou expirado. Tente novamente.');
  }
}

export async function getAdminMfaStatus(): Promise<AdminMfaStatus> {
  const client = requireSupabase();
  const { data, error } = await client.auth.mfa.listFactors();
  if (error || !data) {
    return { enabled: false, factorId: null, friendlyName: null };
  }
  const verified = data.totp.find((f) => f.status === 'verified');
  if (!verified) {
    return { enabled: false, factorId: null, friendlyName: null };
  }
  return {
    enabled: true,
    factorId: verified.id,
    friendlyName: verified.friendly_name || 'Autenticador (TOTP)',
  };
}

export async function enrollAdminMfaTotp(): Promise<AdminMfaEnrollData> {
  const client = requireSupabase();
  // Remove eventuais fatores pendentes não verificados para evitar conflito
  const existing = await client.auth.mfa.listFactors();
  if (existing.data?.all) {
    for (const f of existing.data.all) {
      if (f.status !== 'verified') {
        await client.auth.mfa.unenroll({ factorId: f.id });
      }
    }
  }

  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Transparencia Rodrigues Alves',
    friendlyName: 'Autenticador Gestor',
  });
  if (error || !data?.totp) {
    throw new Error('Não foi possível gerar o QR Code de 2FA.');
  }
  return {
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
  };
}

export async function confirmAdminMfaEnroll(
  factorId: string,
  code: string
): Promise<void> {
  await verifyAdminMfaCode(factorId, code);
  await recordAuditLog('mfa_enrolled', null, null, { factor_type: 'totp' });
}

export async function unenrollAdminMfaFactor(
  factorId: string,
  currentPassword: string
): Promise<void> {
  const client = requireSupabase();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.email) {
    throw new Error('Sessão inválida. Faça login novamente.');
  }
  await verifyCurrentPasswordStateless(user.email, currentPassword);

  const { error } = await client.auth.mfa.unenroll({ factorId });
  if (error) {
    throw new Error('Não foi possível desativar a verificação em 2 etapas.');
  }
  await recordAuditLog('mfa_unenrolled', null, null, { factor_type: 'totp' });
}

export async function updateAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const client = requireSupabase();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user?.email) {
    throw new Error('Sessão inválida. Faça login novamente.');
  }

  // Exige reautenticação da senha atual antes de permitir a troca
  await verifyCurrentPasswordStateless(user.email, currentPassword);

  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message || 'Não foi possível atualizar a senha.');
  }

  // Revoga sessões abertas em outros dispositivos após troca de senha
  try {
    await client.auth.signOut({ scope: 'others' });
  } catch {
    // mantém a troca de senha concluída
  }
  await recordAuditLog('password_update', null, null, { revoked_other_sessions: true });
}

export async function signOutOtherSessions(): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.auth.signOut({ scope: 'others' });
  if (error) {
    throw new Error('Não foi possível encerrar as outras sessões.');
  }
  await recordAuditLog('sessions_revoked', null, null, { scope: 'others' });
}

export async function signOutAdmin(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const client = requireSupabase();
  await client.auth.signOut();
}

export async function fetchCompetenciasList(
  includeAdminFields = false
): Promise<PayrollDataset[]> {
  const client = requireSupabase();
  const selectCols = includeAdminFields
    ? COMPETENCIA_ADMIN_COLUMNS
    : COMPETENCIA_PUBLIC_COLUMNS;

  const rows = await fetchAllPaginatedRows<CompetenciaRow>({
    fetchPage: async (from, to, includeCount) => {
      const res = await client
        .from('competencias')
        .select(selectCols, includeCount ? { count: 'exact' } : undefined)
        .order('competencia_year', { ascending: false })
        .order('competencia_month', { ascending: false })
        .order('folha_type', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to);

      if (res.error) {
        throw new Error(`Falha ao carregar competências: ${res.error.message}`);
      }

      return {
        rows: (res.data || []) as unknown as CompetenciaRow[],
        totalCount: includeCount ? (res.count ?? null) : null,
      };
    },
    getRowKey: (row) => row.id,
  });

  return rows.map(mapCompetenciaRowToDataset);
}

const SERVIDOR_COLUMNS = [
  'competencia_id',
  'unique_key',
  'entidade',
  'nome',
  'cargo',
  'matricula',
  'tipo_matricula',
  'vinculo',
  'orgao',
  'lotacao',
  'nivel_salarial',
  'organograma',
  'contrib_empregado_rgps',
  'contrib_empregado_rat_fat',
  'contrib_patronal_rgps',
  'situacao',
  'remuneracao_contratual',
  'remuneracao_bruta',
  'remuneracao_liquida',
  'efetivo_comissionado',
  'efetivo_comissionado_raw',
  'rubricas',
  'total_rubricas_valor',
  'quantidade_linhas_csv',
].join(',');

export async function fetchServidoresByCompetencia(
  competenciaId: string,
  forceRefresh = false
): Promise<ServidorConsolidado[]> {
  if (!forceRefresh) {
    const cached = servidoresCache.get(competenciaId);
    if (cached) return cached;

    const pending = inFlightServidores.get(competenciaId);
    if (pending) return pending;
  }

  const loader = (async () => {
    const client = requireSupabase();
    const allRows = await fetchAllPaginatedRows<ServidorRow>({
      fetchPage: async (from, to, includeCount) => {
        const res = await client
          .from('servidores_folha')
          .select(SERVIDOR_COLUMNS, includeCount ? { count: 'exact' } : undefined)
          .eq('competencia_id', competenciaId)
          .order('remuneracao_bruta', { ascending: false })
          .order('id', { ascending: true })
          .range(from, to);

        if (res.error) {
          throw new Error(`Falha ao carregar servidores da folha: ${res.error.message}`);
        }

        return {
          rows: (res.data || []) as unknown as ServidorRow[],
          totalCount: includeCount ? (res.count ?? null) : null,
        };
      },
      getRowKey: (row) => row.unique_key,
    });

    const mapped = allRows.map(mapServidorRowToModel);
    servidoresCache.set(competenciaId, mapped);
    return mapped;
  })();

  inFlightServidores.set(competenciaId, loader);
  try {
    return await loader;
  } finally {
    inFlightServidores.delete(competenciaId);
  }
}

export async function saveCompetenciaWithServidores(
  dataset: PayrollDataset,
  replaceExistingId?: string
): Promise<PayrollDataset> {
  const client = requireSupabase();

  const stdMeta = buildStandardCompetenciaMeta({
    month: dataset.competenciaMonth ?? 11,
    year: dataset.competenciaYear ?? new Date().getFullYear(),
    folhaType: dataset.folhaType ?? 'mensal',
  });

  const {
    data: { user },
  } = await client.auth.getUser();

  if (replaceExistingId) {
    const { error: delErr } = await client
      .from('competencias')
      .delete()
      .eq('id', replaceExistingId);
    if (delErr) {
      throw new Error(`Não foi possível substituir a folha anterior: ${delErr.message}`);
    }
    invalidateCompetenciaCache(replaceExistingId);
  }

  const summary = buildDatasetSummary(dataset.servidores);

  const { data: insertedComp, error: compError } = await client
    .from('competencias')
    .insert({
      competencia_key: stdMeta.competenciaKey,
      label: dataset.label || stdMeta.label,
      file_name: dataset.fileName || stdMeta.standardFileName,
      original_file_name: dataset.originalFileName || dataset.fileName,
      competencia_month: stdMeta.competenciaMonth,
      competencia_year: stdMeta.competenciaYear,
      folha_type: stdMeta.folhaType,
      encoding: dataset.encoding || 'UTF-8',
      total_raw_rows: dataset.totalRawRows,
      total_servidores: summary.totalServidores,
      total_orgaos: summary.totalOrgaos,
      total_bruto: summary.totalBruto,
      total_liquido: summary.totalLiquido,
      total_encargos_patronais: summary.totalEncargosPatronais,
      warnings: dataset.warnings || [],
      published_in_public: dataset.publishedInPublic !== false,
      is_default_public: false,
      imported_at: dataset.importedAt || new Date().toISOString(),
      created_by: user?.id ?? null,
    })
    .select('*')
    .single();

  if (compError || !insertedComp) {
    if (compError?.code === '23505') {
      throw new Error(
        `Já existe uma folha cadastrada para ${stdMeta.label}. Marque a opção "Substituir existente" na fila de importação.`
      );
    }
    throw new Error(`Falha ao salvar competência no Supabase: ${compError?.message}`);
  }

  const compRow = insertedComp as CompetenciaRow;

  try {
    for (let i = 0; i < dataset.servidores.length; i += INSERT_BATCH_SIZE) {
      const chunk = dataset.servidores.slice(i, i + INSERT_BATCH_SIZE);
      const rowsToInsert = chunk.map((srv) => ({
        competencia_id: compRow.id,
        unique_key: srv.id,
        entidade: srv.entidade,
        nome: srv.nome,
        cargo: srv.cargo,
        matricula: srv.matricula,
        tipo_matricula: srv.tipoMatricula,
        vinculo: srv.vinculo,
        orgao: srv.orgao,
        lotacao: srv.lotacao,
        nivel_salarial: srv.nivelSalarial,
        organograma: srv.organograma,
        contrib_empregado_rgps: Number(srv.contribEmpregadoRGPS.toFixed(2)),
        contrib_empregado_rat_fat: Number(srv.contribEmpregadoRatFat.toFixed(2)),
        contrib_patronal_rgps: Number(srv.contribPatronalRGPS.toFixed(2)),
        situacao: srv.situacao,
        remuneracao_contratual: Number(srv.remuneracaoContratual.toFixed(2)),
        remuneracao_bruta: Number(srv.remuneracaoBruta.toFixed(2)),
        remuneracao_liquida: Number(srv.remuneracaoLiquida.toFixed(2)),
        efetivo_comissionado: srv.efetivoComissionado,
        efetivo_comissionado_raw: srv.efetivoComissionadoRaw,
        rubricas: srv.rubricas,
        total_rubricas_valor: Number(srv.totalRubricasValor.toFixed(2)),
        quantidade_linhas_csv: srv.quantidadeLinhasCSV,
      }));

      const { error: batchError } = await client
        .from('servidores_folha')
        .insert(rowsToInsert);

      if (batchError) {
        throw new Error(
          `Erro ao gravar lote ${i + 1}-${i + chunk.length}: ${batchError.message}`
        );
      }
    }
  } catch (err) {
    // Rollback limpo para evitar competência vazia ou parcial
    await client.from('competencias').delete().eq('id', compRow.id);
    throw err;
  }

  servidoresCache.set(compRow.id, dataset.servidores);

  await recordAuditLog('competencia_import', compRow.id, stdMeta.competenciaKey, {
    label: compRow.label,
    total_servidores: summary.totalServidores,
    replaced_previous: Boolean(replaceExistingId),
  });

  return {
    ...mapCompetenciaRowToDataset(compRow),
    servidores: dataset.servidores,
    servidoresLoaded: true,
    summary,
  };
}

export async function updateCompetenciaMetadata(
  id: string,
  competencia: CompetenciaInput
): Promise<void> {
  const client = requireSupabase();
  const stdMeta = buildStandardCompetenciaMeta(competencia);

  const { error } = await client
    .from('competencias')
    .update({
      label: stdMeta.label,
      file_name: stdMeta.standardFileName,
      competencia_month: stdMeta.competenciaMonth,
      competencia_year: stdMeta.competenciaYear,
      folha_type: stdMeta.folhaType,
      competencia_key: stdMeta.competenciaKey,
    })
    .eq('id', id);

  if (error) {
    if (error.code === '23505') {
      throw new Error(
        `Já existe outra folha com a competência ${stdMeta.label}. Escolha outro mês/tipo.`
      );
    }
    throw new Error(`Falha ao padronizar competência no banco: ${error.message}`);
  }

  await recordAuditLog('competencia_update', id, stdMeta.competenciaKey, {
    label: stdMeta.label,
    file_name: stdMeta.standardFileName,
  });
}

export async function toggleCompetenciaPublished(
  id: string,
  published: boolean
): Promise<void> {
  const client = requireSupabase();
  const payload: Record<string, unknown> = {
    published_in_public: published,
  };
  if (!published) {
    payload.is_default_public = false;
  }

  const { error } = await client.from('competencias').update(payload).eq('id', id);
  if (error) {
    throw new Error(`Falha ao alterar visibilidade da folha: ${error.message}`);
  }

  await recordAuditLog('competencia_toggle_public', id, null, {
    published_in_public: published,
  });
}

export async function setDefaultPublicCompetencia(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.rpc('set_default_public_competencia', {
    target_id: id,
  });
  if (error) {
    throw new Error(`Falha ao definir competência padrão pública: ${error.message}`);
  }

  await recordAuditLog('competencia_set_default', id, null, {});
}

export async function deleteCompetencia(id: string): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('competencias').delete().eq('id', id);
  if (error) {
    throw new Error(`Falha ao remover competência do banco: ${error.message}`);
  }
  invalidateCompetenciaCache(id);
  await recordAuditLog('competencia_delete', id, null, {});
}
