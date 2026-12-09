import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_INSIGHT_SOURCE_NOTE,
  EditorialInsight,
  EditorialInsightDraftInput,
  INSIGHT_CATEGORY_META,
  INSIGHT_FORMAT_LABELS,
  InsightBlock,
  InsightCategory,
  InsightCoverStyle,
  InsightFormat,
  InsightPreset,
} from '../../types/insights';
import { PayrollDataset } from '../../types/payroll';
import {
  deleteEditorialInsight,
  fetchAdminInsights,
  generateInsightDraftWithAI,
  saveEditorialInsight,
  toggleInsightPublishedStatus,
  uploadInsightCoverImage,
} from '../../services/insightsRepository';
import {
  buildAggregatedPayrollBrief,
  buildInsightSlug,
  buildInstantLocalDraft,
} from '../../utils/insightAggregator';
import { AppIcon } from '../AppIcon';
import { EditorialCoverCard, InsightBlocksRenderer } from './InsightBlocksRenderer';

interface AdminInsightsStudioViewProps {
  activeDataset: PayrollDataset | null;
  datasets: PayrollDataset[];
  onNotify: (message: string) => void;
  onOpenPublicInsights: (slug?: string) => void;
}

type StudioSubTab = 'editor' | 'library' | 'preview';
type LibraryFilter = 'all' | 'published' | 'draft';

const PRESET_OPTIONS: Array<{
  id: InsightPreset;
  label: string;
  description: string;
}> = [
  {
    id: 'resumo_competencia',
    label: 'Resumo da Competência',
    description: 'Panorama completo com KPIs, gráfico por órgão e explicação didática.',
  },
  {
    id: 'flashcards_educativos',
    label: 'Flashcards Educativos',
    description: '5 cartões interativos de pergunta e resposta sobre a folha pública.',
  },
  {
    id: 'evolucao_mensal',
    label: 'Evolução Mensal',
    description: 'Série histórica comparando os meses já carregados na plataforma.',
  },
  {
    id: 'secretarias_vinculos',
    label: 'Secretarias & Vínculos',
    description: 'Onde estão concentrados os servidores e o perfil de vínculos.',
  },
  {
    id: 'tema_livre',
    label: 'Tema Livre',
    description: 'Informe abaixo exatamente o tema, ângulo ou curiosidade desejada.',
  },
];

function createEmptyDraft(competenciaLabel: string): EditorialInsightDraftInput {
  return {
    slug: '',
    title: '',
    subtitle: '',
    summary: '',
    category: 'curiosidades',
    format: 'artigo',
    competenciaLabel,
    coverStyle: 'emerald',
    coverKicker: competenciaLabel
      ? `Boletim Estatístico · ${competenciaLabel}`
      : 'Boletim Estatístico · Rodrigues Alves (AC)',
    coverStatValue: '',
    coverStatLabel: '',
    coverImageUrl: null,
    bodyParagraphs: [''],
    blocks: [],
    sourceNote: DEFAULT_INSIGHT_SOURCE_NOTE,
    status: 'draft',
    featured: false,
  };
}

function insightToDraftInput(item: EditorialInsight): EditorialInsightDraftInput {
  return {
    id: item.id,
    slug: item.slug,
    title: item.title,
    subtitle: item.subtitle,
    summary: item.summary,
    category: item.category,
    format: item.format,
    competenciaLabel: item.competenciaLabel,
    coverStyle: item.coverStyle,
    coverKicker: item.coverKicker,
    coverStatValue: item.coverStatValue,
    coverStatLabel: item.coverStatLabel,
    coverImageUrl: item.coverImageUrl,
    bodyParagraphs:
      item.bodyParagraphs.length > 0 ? [...item.bodyParagraphs] : [''],
    blocks: JSON.parse(JSON.stringify(item.blocks)) as InsightBlock[],
    sourceNote: item.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE,
    status: item.status,
    featured: item.featured,
    publishedAt: item.publishedAt,
  };
}

export const AdminInsightsStudioView: React.FC<AdminInsightsStudioViewProps> = ({
  activeDataset,
  datasets,
  onNotify,
  onOpenPublicInsights,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('editor');
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');
  const [insights, setInsights] = useState<EditorialInsight[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [preset, setPreset] = useState<InsightPreset>('resumo_competencia');
  const [customInstruction, setCustomInstruction] = useState('');
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [draft, setDraft] = useState<EditorialInsightDraftInput>(() =>
    createEmptyDraft(activeDataset?.label || '')
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const coverFileRef = useRef<HTMLInputElement>(null);

  const aggregatedBrief = useMemo(() => {
    if (!activeDataset) return null;
    return buildAggregatedPayrollBrief(activeDataset, datasets);
  }, [activeDataset, datasets]);

  const loadInsights = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const items = await fetchAdminInsights();
      setInsights(items);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar as publicações.'
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  const publishedCount = useMemo(
    () => insights.filter((i) => i.status === 'published').length,
    [insights]
  );

  const filteredInsights = useMemo(() => {
    if (libraryFilter === 'published') {
      return insights.filter((i) => i.status === 'published');
    }
    if (libraryFilter === 'draft') {
      return insights.filter((i) => i.status === 'draft');
    }
    return insights;
  }, [insights, libraryFilter]);

  const handleGenerateWithAI = async () => {
    if (!aggregatedBrief) {
      onNotify('Carregue uma competência primeiro para gerar análises.');
      return;
    }
    setIsGeneratingAI(true);
    setAiError(null);
    try {
      const generated = await generateInsightDraftWithAI({
        preset,
        customInstruction,
        aggregatedBrief,
      });
      setDraft(generated);
      onNotify('Rascunho gerado pela IA com dados agregados! Revise antes de publicar.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erro ao gerar insight com IA.';
      setAiError(msg);
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleGenerateInstantLocal = () => {
    if (!aggregatedBrief) {
      onNotify('Carregue uma competência primeiro.');
      return;
    }
    setAiError(null);
    const localDraft = buildInstantLocalDraft(preset, aggregatedBrief);
    setDraft(localDraft);
    onNotify('Modelo instantâneo montado com dados reais agregados!');
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (!draft.title.trim()) {
      onNotify('Informe um título antes de salvar.');
      return;
    }
    setIsSaving(true);
    try {
      const saved = await saveEditorialInsight({
        ...draft,
        slug: draft.slug.trim() || buildInsightSlug(draft.title),
        status: targetStatus,
      });
      setDraft(insightToDraftInput(saved));
      await loadInsights();
      onNotify(
        targetStatus === 'published'
          ? 'Boletim publicado em /insights com sucesso!'
          : 'Rascunho salvo no painel administrativo.'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao salvar publicação.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingCover(true);
    try {
      const publicUrl = await uploadInsightCoverImage(file);
      setDraft((prev) => ({
        ...prev,
        coverImageUrl: publicUrl,
        coverStyle: 'custom',
      }));
      onNotify('Imagem de capa enviada com sucesso!');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao enviar imagem de capa.'
      );
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleTogglePublishItem = async (item: EditorialInsight) => {
    setBusyItemId(item.id);
    try {
      const nextPublish = item.status !== 'published';
      const updated = await toggleInsightPublishedStatus(item.id, nextPublish);
      setInsights((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (draft.id === updated.id) {
        setDraft(insightToDraftInput(updated));
      }
      onNotify(
        nextPublish
          ? `"${updated.title}" agora está visível em /insights.`
          : `"${updated.title}" voltou para rascunho privado.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar status.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setBusyItemId(id);
    try {
      await deleteEditorialInsight(id);
      setInsights((prev) => prev.filter((p) => p.id !== id));
      if (draft.id === id) {
        setDraft(createEmptyDraft(activeDataset?.label || ''));
      }
      setConfirmDeleteId(null);
      onNotify('Publicação excluída permanentemente.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao excluir publicação.');
    } finally {
      setBusyItemId(null);
    }
  };

  const addBlock = (type: InsightBlock['type']) => {
    setDraft((prev) => {
      let nextBlock: InsightBlock;
      if (type === 'flashcards') {
        nextBlock = {
          type: 'flashcards',
          title: 'Perguntas Rápidas sobre a Folha',
          cards: [
            {
              tag: 'Conceito',
              front: 'Qual a diferença entre Folha Bruta e Líquida?',
              back: 'A Folha Bruta soma todas as verbas antes dos descontos legais (INSS, IRRF); a Líquida é o valor efetivamente pago ao servidor.',
            },
          ],
        };
      } else if (type === 'chart') {
        nextBlock = {
          type: 'chart',
          title: 'Distribuição por Secretaria',
          subtitle: 'Valores agregados em R$',
          chartType: 'horizontal_bar',
          unit: 'brl',
          data:
            aggregatedBrief?.principaisOrgaos.slice(0, 5).map((o) => ({
              label: o.orgao.slice(0, 24),
              value: o.bruto,
            })) || [
              { label: 'Categoria A', value: 100000 },
              { label: 'Categoria B', value: 75000 },
            ],
        };
      } else if (type === 'kpi_grid') {
        nextBlock = {
          type: 'kpi_grid',
          title: 'Indicadores em Destaque',
          items: [
            { label: 'Indicador 1', value: '0', helper: 'Descrição breve' },
            { label: 'Indicador 2', value: '0', helper: 'Descrição breve' },
          ],
        };
      } else {
        nextBlock = {
          type: 'callout',
          title: 'Nota Metodológica',
          text: 'Valores calculados sobre dados públicos agregados, respeitando a LAI nº 12.527/2011 e a LGPD.',
        };
      }
      return { ...prev, blocks: [...prev.blocks, nextBlock] };
    });
  };

  const updateBlock = (index: number, nextBlock: InsightBlock) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b, i) => (i === index ? nextBlock : b)),
    }));
  };

  const removeBlock = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Estúdio + Sub-abas Mobile-Friendly */}
      <div className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
              <AppIcon name="sparkles-sample" size={14} primaryColor="#7ec195" />
              <span>Estúdio Editorial com IA · Curadoria Humana</span>
            </div>
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#F3F7F5] mt-1">
              Insights IA & Publicações
            </h2>
            <p className="text-xs sm:text-sm text-[#94A8A0] mt-1">
              Gere boletins, flashcards interativos e gráficos com dados 100% agregados, edite livremente e escolha o que publicar em{' '}
              <span className="font-mono-num text-[#7ec195] font-semibold">/insights</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenPublicInsights()}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-[#F3F7F5] transition-all shrink-0"
          >
            <AppIcon name="globe" size={15} primaryColor="#7ec195" />
            <span>Abrir /insights ({publishedCount})</span>
          </button>
        </div>

        {/* Sub-navegação responsiva */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSubTab('editor')}
            className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all ${
              subTab === 'editor'
                ? 'bg-[#7ec195] text-[#06110D]'
                : 'text-[#94A8A0] hover:text-[#F3F7F5]'
            }`}
          >
            Gerar & Editar
          </button>
          <button
            type="button"
            onClick={() => setSubTab('library')}
            className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all ${
              subTab === 'library'
                ? 'bg-[#7ec195] text-[#06110D]'
                : 'text-[#94A8A0] hover:text-[#F3F7F5]'
            }`}
          >
            Publicações ({insights.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('preview')}
            className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all ${
              subTab === 'preview'
                ? 'bg-[#7ec195] text-[#06110D]'
                : 'text-[#94A8A0] hover:text-[#F3F7F5]'
            }`}
          >
            Pré-visualizar
          </button>
        </div>
      </div>

      {/* ABA 1: GERADOR + EDITOR COMPLETO */}
      {subTab === 'editor' && (
        <div className="space-y-5">
          {/* Painel Gerador */}
          <section className="glass-card rounded-2xl p-4 sm:p-6 border border-[#7ec195]/25 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
                  1. Gerar Rascunho com Dados Reais ({activeDataset?.label || 'Sem mês'})
                </h3>
                <p className="text-xs text-[#94A8A0] mt-0.5">
                  Proteção LGPD ativa: nenhum nome, matrícula ou CPF é enviado à API — apenas somas, médias e rankings por secretaria.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#7ec195]/15 text-[#7ec195] self-start sm:self-center shrink-0">
                <AppIcon name="lock" size={12} primaryColor="#7ec195" />
                <span>Chave protegida no servidor</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {PRESET_OPTIONS.map((opt) => {
                const active = preset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPreset(opt.id)}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-[#7ec195]/15 border-[#7ec195] text-[#F3F7F5]'
                        : 'bg-white/[0.02] border-white/[0.08] hover:border-white/20 text-[#94A8A0]'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#F3F7F5]">{opt.label}</p>
                    <p className="text-[11px] mt-1 leading-snug">{opt.description}</p>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#94A8A0] mb-1.5">
                Foco editorial ou pergunta específica (opcional)
              </label>
              <input
                type="text"
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                maxLength={280}
                placeholder="Ex.: Crie flashcards explicando RGPS Patronal, RAT×FAT e por que Educação tem mais servidores"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5] placeholder:text-[#94A8A0]/60"
              />
            </div>

            {aiError && (
              <div className="rounded-xl p-3.5 bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 space-y-2">
                <p className="font-semibold text-[#F3F7F5]">{aiError}</p>
                <p className="text-[#94A8A0]">
                  Dica: você pode usar o botão <strong>Gerar Modelo Instantâneo</strong> abaixo agora mesmo enquanto configura a chave gratuita do Gemini nos Secrets do Supabase.
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                disabled={isGeneratingAI || !aggregatedBrief}
                onClick={() => void handleGenerateWithAI()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-50 text-[#06110D] text-xs sm:text-sm font-bold transition-all active:scale-[0.98]"
              >
                <AppIcon name="sparkles-sample" size={16} primaryColor="#06110D" accentColor="#122620" />
                <span>
                  {isGeneratingAI
                    ? 'Gerando rascunho com Gemini...'
                    : 'Gerar com Gemini IA (Gratuito)'}
                </span>
              </button>

              <button
                type="button"
                disabled={!aggregatedBrief}
                onClick={handleGenerateInstantLocal}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-50 border border-white/[0.1] text-[#F3F7F5] text-xs sm:text-sm font-semibold transition-all"
              >
                <AppIcon name="charts" size={15} primaryColor="#7ec195" />
                <span>Gerar Modelo Instantâneo (Local)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDraft(createEmptyDraft(activeDataset?.label || ''));
                  setAiError(null);
                  onNotify('Editor limpo para um novo rascunho.');
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-transparent hover:bg-white/[0.05] border border-white/[0.08] text-[#94A8A0] hover:text-[#F3F7F5] text-xs font-semibold transition-all sm:ml-auto"
              >
                <span>Novo em Branco</span>
              </button>
            </div>
          </section>

          {/* Painel Editor Editorial */}
          <section className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.08] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div>
                <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
                  2. Revisão & Edição Editorial
                </h3>
                <p className="text-xs text-[#94A8A0]">
                  {draft.id
                    ? `Editando publicação (${draft.status === 'published' ? 'Publicada' : 'Rascunho'})`
                    : 'Novo rascunho ainda não salvo'}
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F3F7F5] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.featured}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, featured: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#7ec195] rounded"
                />
                <span>Destacar no topo de /insights</span>
              </label>
            </div>

            {/* Campos principais */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Título *
                </label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="Ex.: Panorama da Folha Pública — Novembro / 2026"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm font-semibold text-[#F3F7F5]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Subtítulo
                </label>
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, subtitle: e.target.value }))
                  }
                  placeholder="Linha de apoio exibida logo abaixo do título"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Resumo para o Card (página /insights)
                </label>
                <textarea
                  rows={2}
                  value={draft.summary}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, summary: e.target.value }))
                  }
                  placeholder="Resumo objetivo exibido na grade pública de boletins"
                  className="w-full px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Categoria
                </label>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      category: e.target.value as InsightCategory,
                    }))
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0A0D0C] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
                >
                  {(Object.keys(INSIGHT_CATEGORY_META) as InsightCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {INSIGHT_CATEGORY_META[cat].label}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Formato Editorial
                </label>
                <select
                  value={draft.format}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      format: e.target.value as InsightFormat,
                    }))
                  }
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#0A0D0C] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
                >
                  {(Object.keys(INSIGHT_FORMAT_LABELS) as InsightFormat[]).map(
                    (fmt) => (
                      <option key={fmt} value={fmt}>
                        {INSIGHT_FORMAT_LABELS[fmt]}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Competência de Referência
                </label>
                <input
                  type="text"
                  value={draft.competenciaLabel}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, competenciaLabel: e.target.value }))
                  }
                  placeholder="Ex.: Novembro / 2026"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94A8A0] mb-1">
                  Slug da URL (/insights/...)
                </label>
                <input
                  type="text"
                  value={draft.slug}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, slug: e.target.value }))
                  }
                  placeholder="gerado-automaticamente-ao-salvar"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none font-mono-num text-xs text-[#F3F7F5]"
                />
              </div>
            </div>

            {/* Personalização da Capa Visual */}
            <div className="rounded-xl p-4 bg-white/[0.02] border border-white/[0.08] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7ec195]">
                  Capa Visual & Destaque Numérico
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {(['emerald', 'amber', 'slate'] as InsightCoverStyle[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            coverStyle: st,
                            coverImageUrl: null,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                          draft.coverStyle === st && !draft.coverImageUrl
                            ? 'bg-[#7ec195]/20 border-[#7ec195] text-[#F3F7F5]'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#94A8A0]'
                        }`}
                      >
                        {st === 'emerald'
                          ? 'Esmeralda'
                          : st === 'amber'
                            ? 'Âmbar'
                            : 'Ardósia'}
                      </button>
                    )
                  )}

                  <input
                    ref={coverFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleUploadCover(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingCover}
                    onClick={() => coverFileRef.current?.click()}
                    className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[#F3F7F5]"
                  >
                    {isUploadingCover ? 'Enviando...' : 'Upload Capa (PNG/JPG)'}
                  </button>
                  {draft.coverImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          coverImageUrl: null,
                          coverStyle: 'emerald',
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30"
                    >
                      Remover Imagem
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={draft.coverKicker}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, coverKicker: e.target.value }))
                  }
                  placeholder="Etiqueta da capa (ex.: Boletim Mensal)"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.09] text-xs text-[#F3F7F5]"
                />
                <input
                  type="text"
                  value={draft.coverStatValue}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, coverStatValue: e.target.value }))
                  }
                  placeholder="Número destaque (ex.: R$ 5,1 mi)"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.09] font-mono-num text-xs text-[#F3F7F5]"
                />
                <input
                  type="text"
                  value={draft.coverStatLabel}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, coverStatLabel: e.target.value }))
                  }
                  placeholder="Legenda do número (ex.: Custo Total)"
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.09] text-xs text-[#F3F7F5]"
                />
              </div>
            </div>

            {/* Parágrafos do Texto */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#94A8A0]">
                  Texto Editorial ({draft.bodyParagraphs.length} parágrafo(s))
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      bodyParagraphs: [...p.bodyParagraphs, ''],
                    }))
                  }
                  className="px-3 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-semibold text-[#7ec195]"
                >
                  + Parágrafo
                </button>
              </div>
              {draft.bodyParagraphs.map((para, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <textarea
                    rows={3}
                    value={para}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        bodyParagraphs: p.bodyParagraphs.map((v, i) =>
                          i === idx ? e.target.value : v
                        ),
                      }))
                    }
                    placeholder={`Parágrafo ${idx + 1}...`}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.1] focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5] resize-y"
                  />
                  {draft.bodyParagraphs.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          bodyParagraphs: p.bodyParagraphs.filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                      aria-label="Remover parágrafo"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-white/[0.04] hover:bg-red-500/20 text-[#94A8A0] hover:text-red-300"
                    >
                      <AppIcon name="trash" size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Blocos Interativos (Flashcards, Gráficos, KPIs, Notas) */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#94A8A0]">
                  Blocos Interativos ({draft.blocks.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => addBlock('flashcards')}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                  >
                    + Flashcards
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('chart')}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                  >
                    + Gráfico
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('kpi_grid')}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                  >
                    + KPIs
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('callout')}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                  >
                    + Nota Legal
                  </button>
                </div>
              </div>

              {draft.blocks.map((block, bIdx) => (
                <div
                  key={bIdx}
                  className="rounded-xl p-4 bg-white/[0.02] border border-white/[0.08] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
                      Bloco #{bIdx + 1} · {block.type.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBlock(bIdx)}
                      className="px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 text-[11px] font-semibold"
                    >
                      Remover Bloco
                    </button>
                  </div>

                  {block.type === 'flashcards' && (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, title: e.target.value })
                        }
                        placeholder="Título do conjunto de flashcards"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                      />
                      {block.cards.map((card, cIdx) => (
                        <div
                          key={cIdx}
                          className="p-3 rounded-lg bg-black/20 border border-white/[0.07] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={card.tag || ''}
                              onChange={(e) =>
                                updateBlock(bIdx, {
                                  ...block,
                                  cards: block.cards.map((c, i) =>
                                    i === cIdx ? { ...c, tag: e.target.value } : c
                                  ),
                                })
                              }
                              placeholder="Tag (ex.: Custo Total)"
                              className="w-40 px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.08] text-[11px] text-[#7ec195]"
                            />
                            {block.cards.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlock(bIdx, {
                                    ...block,
                                    cards: block.cards.filter((_, i) => i !== cIdx),
                                  })
                                }
                                className="text-[11px] text-red-300 hover:underline"
                              >
                                Excluir cartão
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={card.front}
                            onChange={(e) =>
                              updateBlock(bIdx, {
                                ...block,
                                cards: block.cards.map((c, i) =>
                                  i === cIdx ? { ...c, front: e.target.value } : c
                                ),
                              })
                            }
                            placeholder="Frente (Pergunta ou Conceito)"
                            className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.08] text-xs font-semibold text-[#F3F7F5]"
                          />
                          <textarea
                            rows={2}
                            value={card.back}
                            onChange={(e) =>
                              updateBlock(bIdx, {
                                ...block,
                                cards: block.cards.map((c, i) =>
                                  i === cIdx ? { ...c, back: e.target.value } : c
                                ),
                              })
                            }
                            placeholder="Verso (Resposta objetiva)"
                            className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.08] text-xs text-[#F3F7F5]"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          updateBlock(bIdx, {
                            ...block,
                            cards: [
                              ...block.cards,
                              { tag: 'Novo', front: '', back: '' },
                            ],
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#7ec195]/15 text-[#7ec195] text-xs font-semibold"
                      >
                        + Adicionar Cartão
                      </button>
                    </div>
                  )}

                  {block.type === 'chart' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={block.title}
                          onChange={(e) =>
                            updateBlock(bIdx, { ...block, title: e.target.value })
                          }
                          placeholder="Título do gráfico"
                          className="sm:col-span-1 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                        />
                        <select
                          value={block.chartType}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              chartType: e.target.value as typeof block.chartType,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#0A0D0C] border border-white/[0.09] text-xs text-[#F3F7F5]"
                        >
                          <option value="horizontal_bar">Barras Horizontais</option>
                          <option value="bar">Barras Verticais</option>
                          <option value="area">Linha / Área</option>
                          <option value="pie">Pizza / Rosca</option>
                        </select>
                        <select
                          value={block.unit}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              unit: e.target.value as typeof block.unit,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#0A0D0C] border border-white/[0.09] text-xs text-[#F3F7F5]"
                        >
                          <option value="brl">Moeda (R$)</option>
                          <option value="count">Quantidade</option>
                          <option value="percent">Percentual (%)</option>
                        </select>
                      </div>
                      <p className="text-[11px] text-[#94A8A0]">
                        {block.data.length} pontos de dados configurados (visualize na aba Pré-visualizar).
                      </p>
                    </div>
                  )}

                  {block.type === 'kpi_grid' && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={block.title || ''}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, title: e.target.value })
                        }
                        placeholder="Título da grade de indicadores"
                        className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {block.items.map((kpi, kIdx) => (
                          <div
                            key={kIdx}
                            className="p-2.5 rounded-lg bg-black/20 border border-white/[0.07] grid grid-cols-2 gap-2"
                          >
                            <input
                              type="text"
                              value={kpi.label}
                              onChange={(e) =>
                                updateBlock(bIdx, {
                                  ...block,
                                  items: block.items.map((it, i) =>
                                    i === kIdx
                                      ? { ...it, label: e.target.value }
                                      : it
                                  ),
                                })
                              }
                              placeholder="Rótulo"
                              className="px-2 py-1 rounded bg-white/[0.03] border border-white/[0.08] text-xs text-[#F3F7F5]"
                            />
                            <input
                              type="text"
                              value={kpi.value}
                              onChange={(e) =>
                                updateBlock(bIdx, {
                                  ...block,
                                  items: block.items.map((it, i) =>
                                    i === kIdx
                                      ? { ...it, value: e.target.value }
                                      : it
                                  ),
                                })
                              }
                              placeholder="Valor"
                              className="px-2 py-1 rounded bg-white/[0.03] border border-white/[0.08] font-mono-num text-xs text-[#7ec195]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {block.type === 'callout' && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, title: e.target.value })
                        }
                        placeholder="Título da nota"
                        className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.09] text-xs font-semibold text-[#F3F7F5]"
                      />
                      <textarea
                        rows={2}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, text: e.target.value })
                        }
                        placeholder="Texto da nota"
                        className="w-full px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.09] text-xs text-[#F3F7F5]"
                      />
                    </div>
                  )}

                  {block.type === 'comparison_table' && (
                    <p className="text-xs text-[#94A8A0]">
                      Tabela comparativa “{block.title}” ({block.rows.length} linhas ×{' '}
                      {block.columns.length} colunas). Confira a formatação em Pré-visualizar.
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Barra de Ações Finais */}
            <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setSubTab('preview')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-semibold text-[#F3F7F5]"
              >
                Pré-visualizar Antes de Publicar
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSave('draft')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-bold text-[#F3F7F5] disabled:opacity-50"
                >
                  {isSaving ? 'Salvando...' : 'Salvar Rascunho'}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSave('published')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-extrabold disabled:opacity-50"
                >
                  {isSaving
                    ? 'Publicando...'
                    : draft.status === 'published'
                      ? 'Atualizar Publicação'
                      : 'Publicar em /insights'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ABA 2: GERENCIADOR DE PUBLICAÇÕES */}
      {subTab === 'library' && (
        <section className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {(
                [
                  { id: 'all', label: `Todos (${insights.length})` },
                  { id: 'published', label: `Publicados (${publishedCount})` },
                  {
                    id: 'draft',
                    label: `Rascunhos (${insights.length - publishedCount})`,
                  },
                ] as Array<{ id: LibraryFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLibraryFilter(f.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    libraryFilter === f.id
                      ? 'bg-[#7ec195]/20 border-[#7ec195] text-[#F3F7F5]'
                      : 'bg-white/[0.03] border-white/[0.08] text-[#94A8A0]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadInsights()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-semibold text-[#94A8A0] self-start sm:self-center"
            >
              Atualizar Lista
            </button>
          </div>

          {listError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {listError}
            </div>
          )}

          {isLoadingList ? (
            <div className="py-10 text-center text-sm text-[#94A8A0]">
              Carregando publicações...
            </div>
          ) : filteredInsights.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#94A8A0]">
                Nenhuma publicação encontrada neste filtro.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('editor')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#7ec195] text-[#06110D] text-xs font-bold"
              >
                Criar Primeira Publicação
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInsights.map((item) => {
                const isBusy = busyItemId === item.id;
                const isConfirming = confirmDeleteId === item.id;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl p-4 bg-white/[0.02] border border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            item.status === 'published'
                              ? 'bg-[#7ec195]/20 text-[#7ec195]'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {item.status === 'published' ? 'Publicado' : 'Rascunho'}
                        </span>
                        {item.featured && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-[#F3F7F5]">
                            Destaque
                          </span>
                        )}
                        <span className="text-[11px] text-[#94A8A0]">
                          {INSIGHT_CATEGORY_META[item.category]?.label} ·{' '}
                          {INSIGHT_FORMAT_LABELS[item.format]}
                        </span>
                        {item.competenciaLabel && (
                          <span className="font-mono-num text-[11px] text-[#94A8A0]">
                            · {item.competenciaLabel}
                          </span>
                        )}
                      </div>
                      <h4 className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5] break-words">
                        {item.title}
                      </h4>
                      {item.summary && (
                        <p className="text-xs text-[#94A8A0] line-clamp-2">
                          {item.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDraft(insightToDraftInput(item));
                          setSubTab('editor');
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-semibold text-[#F3F7F5]"
                      >
                        Editar
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleTogglePublishItem(item)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold ${
                          item.status === 'published'
                            ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30'
                            : 'bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D]'
                        }`}
                      >
                        {item.status === 'published' ? 'Ocultar' : 'Publicar'}
                      </button>

                      {item.status === 'published' && (
                        <button
                          type="button"
                          onClick={() => onOpenPublicInsights(item.slug)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-semibold text-[#7ec195]"
                        >
                          Ver Público
                        </button>
                      )}

                      {!isConfirming ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-semibold text-red-300"
                        >
                          Excluir
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteItem(item.id)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white/[0.06] text-xs text-[#94A8A0]"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ABA 3: PRÉ-VISUALIZAÇÃO EXATA DO PÚBLICO */}
      {subTab === 'preview' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3.5 rounded-2xl bg-[#7ec195]/10 border border-[#7ec195]/30">
            <span className="text-xs font-semibold text-[#F3F7F5]">
              Pré-visualização exata de como este boletim aparecerá em /insights (Desktop e Mobile)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('editor')}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/[0.08] text-xs font-semibold text-[#F3F7F5]"
              >
                Voltar ao Editor
              </button>
              <button
                type="button"
                disabled={isSaving || !draft.title.trim()}
                onClick={() => void handleSave('published')}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#7ec195] text-[#06110D] text-xs font-bold disabled:opacity-50"
              >
                Publicar Agora
              </button>
            </div>
          </div>

          {!draft.title.trim() ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#94A8A0]">
              Gere ou escreva um rascunho na aba <strong>Gerar & Editar</strong> para pré-visualizar aqui.
            </div>
          ) : (
            <article className="space-y-6">
              <EditorialCoverCard
                insight={{
                  title: draft.title,
                  subtitle: draft.subtitle,
                  coverStyle: draft.coverStyle,
                  coverKicker: draft.coverKicker,
                  coverStatValue: draft.coverStatValue,
                  coverStatLabel: draft.coverStatLabel,
                  coverImageUrl: draft.coverImageUrl,
                  competenciaLabel: draft.competenciaLabel,
                  slug: draft.slug || buildInsightSlug(draft.title),
                }}
                allowDownload
              />

              {draft.bodyParagraphs.some((p) => p.trim()) && (
                <div className="glass-card rounded-2xl p-5 sm:p-7 border border-white/[0.08] space-y-4">
                  {draft.bodyParagraphs
                    .filter((p) => p.trim())
                    .map((p, idx) => (
                      <p
                        key={idx}
                        className="text-sm sm:text-base text-[#F3F7F5]/90 leading-relaxed"
                      >
                        {p}
                      </p>
                    ))}
                </div>
              )}

              <InsightBlocksRenderer blocks={draft.blocks} />

              <footer className="rounded-xl p-4 bg-white/[0.02] border border-white/[0.07] text-xs text-[#94A8A0]">
                {draft.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE}
              </footer>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
