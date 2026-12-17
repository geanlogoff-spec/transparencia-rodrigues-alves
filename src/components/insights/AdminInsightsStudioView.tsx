import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlatformTheme } from '../../context/ThemeContext';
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
import { exportInsightToPdf } from '../../utils/insightPdfExporter';
import { AppIcon } from '../AppIcon';
import { ConfirmActionRequest } from '../ConfirmActionModal';
import { ToastVariant } from '../ToastNotificationStack';
import {
  EditorialCoverCard,
  InsightBlocksRenderer,
} from './InsightBlocksRenderer';

interface AdminInsightsStudioViewProps {
  activeDataset: PayrollDataset | null;
  datasets: PayrollDataset[];
  onNotify: (message: string, variant?: ToastVariant, title?: string) => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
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
    description:
      'Panorama completo com KPIs, gráfico por órgão e explicação didática.',
  },
  {
    id: 'flashcards_educativos',
    label: 'Flashcards Educativos',
    description:
      '5 cartões interativos de pergunta e resposta sobre a folha pública.',
  },
  {
    id: 'evolucao_mensal',
    label: 'Evolução Mensal',
    description:
      'Série histórica comparando os meses já carregados na plataforma.',
  },
  {
    id: 'secretarias_vinculos',
    label: 'Secretarias & Vínculos',
    description:
      'Onde estão concentrados os servidores e o perfil de vínculos.',
  },
  {
    id: 'tema_livre',
    label: 'Tema Livre',
    description:
      'Informe abaixo exatamente o tema, ângulo ou curiosidade desejada.',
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

export const AdminInsightsStudioView: React.FC<
  AdminInsightsStudioViewProps
> = ({
  activeDataset,
  datasets,
  onNotify,
  onRequestConfirm,
  onOpenPublicInsights,
}) => {
  const { theme } = usePlatformTheme();
  const [subTab, setSubTab] = useState<StudioSubTab>('editor');
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');
  const [insights, setInsights] = useState<EditorialInsight[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [preset, setPreset] = useState<InsightPreset>('resumo_competencia');
  const [customInstruction, setCustomInstruction] = useState('');
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const initialEmptyDraft = useMemo(
    () => createEmptyDraft(activeDataset?.label || ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [draft, setDraft] = useState<EditorialInsightDraftInput>(initialEmptyDraft);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(initialEmptyDraft)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const coverFileRef = useRef<HTMLInputElement>(null);

  const hasUnsavedChanges = useMemo(() => {
    const currentStr = JSON.stringify(draft);
    if (currentStr === savedSnapshot) return false;
    const hasMeaningfulContent =
      draft.title.trim().length > 0 ||
      draft.subtitle.trim().length > 0 ||
      draft.summary.trim().length > 0 ||
      draft.bodyParagraphs.some((p) => p.trim().length > 0) ||
      draft.blocks.length > 0 ||
      Boolean(draft.coverImageUrl);
    return hasMeaningfulContent || Boolean(draft.id);
  }, [draft, savedSnapshot]);

  const applyDraftAsClean = useCallback((next: EditorialInsightDraftInput) => {
    setDraft(next);
    setSavedSnapshot(JSON.stringify(next));
  }, []);

  const guardUnsavedChanges = useCallback(
    (confirmLabel: string, actionDescription: string, proceed: () => void) => {
      if (!hasUnsavedChanges) {
        proceed();
        return;
      }
      onRequestConfirm({
        title: 'Descartar alterações não salvas?',
        description: actionDescription,
        tone: 'warning',
        confirmLabel,
        details: draft.title.trim()
          ? [{ label: 'Rascunho atual', value: draft.title.trim() }]
          : undefined,
        warningNote:
          'As edições feitas no editor atual ainda não foram salvas e serão substituídas.',
        onConfirm: proceed,
      });
    },
    [hasUnsavedChanges, onRequestConfirm, draft.title]
  );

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

  const executeGenerateWithAI = async () => {
    if (!aggregatedBrief) {
      onNotify(
        'Carregue uma competência primeiro para gerar análises.',
        'warning',
        'Sem competência ativa'
      );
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
      onNotify(
        'Rascunho gerado pela IA com dados agregados! Revise antes de publicar.',
        'success',
        'Rascunho gerado com IA'
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erro ao gerar insight com IA.';
      setAiError(msg);
      onNotify(msg, 'error', 'Falha na geração com IA');
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handleGenerateWithAI = () => {
    if (!aggregatedBrief) {
      onNotify(
        'Carregue uma competência primeiro para gerar análises.',
        'warning',
        'Sem competência ativa'
      );
      return;
    }
    guardUnsavedChanges(
      'Gerar Novo Rascunho',
      'Um novo rascunho será gerado pela IA e substituirá o conteúdo atualmente aberto no editor.',
      () => {
        void executeGenerateWithAI();
      }
    );
  };

  const handleGenerateInstantLocal = () => {
    if (!aggregatedBrief) {
      onNotify('Carregue uma competência primeiro.', 'warning');
      return;
    }
    guardUnsavedChanges(
      'Substituir pelo Modelo',
      'O modelo instantâneo substituirá o conteúdo atualmente aberto no editor.',
      () => {
        setAiError(null);
        const localDraft = buildInstantLocalDraft(preset, aggregatedBrief);
        setDraft(localDraft);
        onNotify(
          'Modelo instantâneo montado com dados reais agregados!',
          'success',
          'Modelo carregado'
        );
      }
    );
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (!draft.title.trim()) {
      onNotify(
        'Informe um título antes de salvar.',
        'warning',
        'Título obrigatório'
      );
      return;
    }
    const wasPublished = draft.status === 'published';
    setIsSaving(true);
    try {
      const saved = await saveEditorialInsight({
        ...draft,
        slug: draft.slug.trim() || buildInsightSlug(draft.title),
        status: targetStatus,
      });
      applyDraftAsClean(insightToDraftInput(saved));
      await loadInsights();
      if (targetStatus === 'published') {
        onNotify(
          wasPublished
            ? `"${saved.title}" foi atualizado em /insights com sucesso!`
            : `"${saved.title}" agora está publicado e visível em /insights!`,
          'success',
          wasPublished ? 'Publicação atualizada' : 'Boletim publicado'
        );
      } else {
        onNotify(
          wasPublished
            ? `"${saved.title}" foi revertido para rascunho e ocultado de /insights.`
            : `Rascunho "${saved.title}" salvo no painel administrativo.`,
          wasPublished ? 'warning' : 'success',
          wasPublished ? 'Publicação ocultada' : 'Rascunho salvo'
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao salvar publicação.',
        'error',
        'Erro ao salvar'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const requestSaveWithConfirmation = (targetStatus: 'draft' | 'published') => {
    if (!draft.title.trim()) {
      onNotify(
        'Informe um título antes de salvar.',
        'warning',
        'Título obrigatório'
      );
      return;
    }

    const finalSlug = draft.slug.trim() || buildInsightSlug(draft.title);
    const catLabel = INSIGHT_CATEGORY_META[draft.category]?.label || draft.category;

    if (targetStatus === 'published') {
      const isUpdatingLive = Boolean(draft.id && draft.status === 'published');
      onRequestConfirm({
        title: isUpdatingLive
          ? 'Atualizar publicação ao vivo?'
          : 'Publicar boletim em /insights?',
        description: isUpdatingLive
          ? 'As alterações serão gravadas imediatamente na página pública /insights e atualizadas para buscadores e IAs.'
          : 'Este boletim ficará visível ao público em /insights e será incluído automaticamente no sitemap e nas buscas de IA.',
        tone: 'primary',
        icon: 'globe',
        confirmLabel: isUpdatingLive
          ? 'Confirmar Atualização'
          : 'Confirmar Publicação',
        busyLabel: isUpdatingLive ? 'Atualizando...' : 'Publicando...',
        details: [
          { label: 'Título', value: draft.title.trim() },
          { label: 'Categoria', value: catLabel },
          { label: 'URL pública', value: `/insights/${finalSlug}` },
          {
            label: 'Destaque na capa',
            value: draft.featured ? 'Sim (Principal)' : 'Não',
          },
        ],
        onConfirm: () => handleSave('published'),
      });
      return;
    }

    if (draft.id && draft.status === 'published') {
      onRequestConfirm({
        title: 'Reverter publicação para rascunho?',
        description:
          'Este boletim está atualmente público. Ao salvar como rascunho, ele será retirado da página /insights até que você publique novamente.',
        tone: 'warning',
        confirmLabel: 'Salvar como Rascunho',
        busyLabel: 'Salvando...',
        details: [
          { label: 'Título', value: draft.title.trim() },
          { label: 'URL afetada', value: `/insights/${finalSlug}` },
        ],
        onConfirm: () => handleSave('draft'),
      });
      return;
    }

    void handleSave('draft');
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

  const handleExportPreviewPdf = async () => {
    if (!draft.title.trim() || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportInsightToPdf(
        {
          slug: draft.slug || buildInsightSlug(draft.title),
          title: draft.title,
          subtitle: draft.subtitle,
          summary: draft.summary,
          category: draft.category,
          format: draft.format,
          competenciaLabel: draft.competenciaLabel,
          coverKicker: draft.coverKicker,
          coverStatValue: draft.coverStatValue,
          coverStatLabel: draft.coverStatLabel,
          bodyParagraphs: draft.bodyParagraphs,
          blocks: draft.blocks,
          sourceNote: draft.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE,
          publishedAt: draft.publishedAt ?? null,
        },
        theme
      );
      onNotify(
        `PDF gerado no ${theme === 'light-orange' ? 'Modo Claro' : 'Modo Escuro'}!`
      );
    } catch {
      onNotify('Não foi possível gerar o PDF neste momento.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleTogglePublishItem = async (item: EditorialInsight) => {
    setBusyItemId(item.id);
    try {
      const nextPublish = item.status !== 'published';
      const updated = await toggleInsightPublishedStatus(item.id, nextPublish);
      setInsights((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      if (draft.id === updated.id) {
        applyDraftAsClean(insightToDraftInput(updated));
      }
      onNotify(
        nextPublish
          ? `"${updated.title}" agora está visível em /insights.`
          : `"${updated.title}" voltou para rascunho privado.`,
        nextPublish ? 'success' : 'warning',
        nextPublish ? 'Publicação ativada' : 'Publicação ocultada'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Erro ao atualizar status.',
        'error',
        'Erro ao atualizar status'
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const requestTogglePublishItem = (item: EditorialInsight) => {
    const isCurrentlyPublished = item.status === 'published';
    onRequestConfirm({
      title: isCurrentlyPublished
        ? 'Ocultar boletim de /insights?'
        : 'Publicar boletim em /insights?',
      description: isCurrentlyPublished
        ? 'O boletim será movido para rascunho privado e deixará de aparecer na página pública e nos buscadores.'
        : 'O boletim ficará imediatamente visível para cidadãos em /insights e disponível para indexação.',
      tone: isCurrentlyPublished ? 'warning' : 'primary',
      icon: isCurrentlyPublished ? 'alert' : 'globe',
      confirmLabel: isCurrentlyPublished
        ? 'Confirmar Ocultação'
        : 'Confirmar Publicação',
      busyLabel: isCurrentlyPublished ? 'Ocultando...' : 'Publicando...',
      details: [
        { label: 'Boletim', value: item.title },
        {
          label: 'Competência',
          value: item.competenciaLabel || 'Geral',
        },
        { label: 'URL', value: `/insights/${item.slug}` },
      ],
      onConfirm: () => handleTogglePublishItem(item),
    });
  };

  const handleDeleteItem = async (id: string, titleLabel?: string) => {
    setBusyItemId(id);
    try {
      await deleteEditorialInsight(id);
      setInsights((prev) => prev.filter((p) => p.id !== id));
      if (draft.id === id) {
        applyDraftAsClean(createEmptyDraft(activeDataset?.label || ''));
      }
      onNotify(
        titleLabel
          ? `"${titleLabel}" foi excluído permanentemente.`
          : 'Publicação excluída permanentemente.',
        'success',
        'Publicação excluída'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Erro ao excluir publicação.',
        'error',
        'Falha na exclusão'
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const requestDeleteItem = (target: {
    id: string;
    title: string;
    status: 'draft' | 'published';
    slug?: string;
  }) => {
    onRequestConfirm({
      title: 'Excluir publicação permanentemente?',
      description:
        'Esta publicação será removida do painel administrativo e, se estiver pública, deixará de existir em /insights.',
      tone: 'danger',
      icon: 'trash',
      confirmLabel: 'Excluir Permanentemente',
      busyLabel: 'Excluindo...',
      details: [
        { label: 'Título', value: target.title || 'Sem título' },
        {
          label: 'Status atual',
          value:
            target.status === 'published'
              ? 'Publicado em /insights'
              : 'Rascunho privado',
        },
        ...(target.slug
          ? [{ label: 'URL', value: `/insights/${target.slug}` }]
          : []),
      ],
      warningNote:
        'Esta ação é permanente no banco de dados e não pode ser desfeita.',
      onConfirm: () => handleDeleteItem(target.id, target.title),
    });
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
    const targetBlock = draft.blocks[index];
    const blockLabel =
      targetBlock?.type === 'flashcards'
        ? 'Flashcards Interativos'
        : targetBlock?.type === 'chart'
          ? 'Gráfico'
          : targetBlock?.type === 'kpi_grid'
            ? 'Grade de KPIs'
            : targetBlock?.type === 'comparison_table'
              ? 'Tabela Comparativa'
              : 'Nota Legal';
    onRequestConfirm({
      title: `Remover bloco "${blockLabel}"?`,
      description:
        'O bloco será removido do rascunho em edição. Você poderá salvar ou cancelar antes de publicar.',
      tone: 'danger',
      icon: 'trash',
      confirmLabel: 'Remover Bloco',
      details: [
        { label: 'Bloco', value: `#${index + 1} · ${blockLabel}` },
        ...(targetBlock && 'title' in targetBlock && targetBlock.title
          ? [{ label: 'Título', value: targetBlock.title }]
          : []),
      ],
      onConfirm: () => {
        setDraft((prev) => ({
          ...prev,
          blocks: prev.blocks.filter((_, i) => i !== index),
        }));
        onNotify(
          `Bloco "${blockLabel}" removido do rascunho.`,
          'info',
          'Bloco removido'
        );
      },
    });
  };

  return (
    <div className="space-y-5 ra-reveal">
      {/* Cabeçalho do Estúdio + Sub-abas Padronizadas */}
      <div className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
              <AppIcon
                name="sparkles-sample"
                size={14}
                primaryColor="#7ec195"
              />
              <span>Estúdio Editorial com IA · Curadoria Humana</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#F3F7F5]">
                Insights IA &amp; Publicações
              </h2>
              {hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FBBF24]/15 border border-[#FBBF24]/45 text-[#FBBF24]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
                  <span>Alterações não salvas</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#94A8A0] mt-1">
              Gere boletins, flashcards interativos e gráficos com dados 100%
              agregados, edite livremente e escolha o que publicar em{' '}
              <span className="font-mono-num text-[#7ec195] font-semibold">
                /insights
              </span>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenPublicInsights()}
            className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] shrink-0 cursor-pointer"
          >
            <AppIcon name="globe" size={15} primaryColor="#7ec195" />
            <span>Abrir /insights ({publishedCount})</span>
          </button>
        </div>

        {/* Sub-navegação responsiva com alto contraste */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-xl glass-panel border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setSubTab('editor')}
            className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              subTab === 'editor'
                ? 'bg-[#7ec195] text-[#06110D]'
                : 'text-[#94A8A0] hover:text-[#F3F7F5] hover:bg-white/[0.04]'
            }`}
          >
            <span className="sm:hidden">Editar</span>
            <span className="hidden sm:inline">Gerar &amp; Editar</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('library')}
            className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              subTab === 'library'
                ? 'bg-[#7ec195] text-[#06110D]'
                : 'text-[#94A8A0] hover:text-[#F3F7F5] hover:bg-white/[0.04]'
            }`}
          >
            Publicações ({insights.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('preview')}
            className={`min-h-[40px] px-2 sm:px-3 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              subTab === 'preview'
                ? 'bg-[#7ec195] text-[#06110D]'
                : 'text-[#94A8A0] hover:text-[#F3F7F5] hover:bg-white/[0.04]'
            }`}
          >
            <span className="sm:hidden">Preview</span>
            <span className="hidden sm:inline">Pré-visualizar</span>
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
                  1. Gerar Rascunho com Dados Reais (
                  {activeDataset?.label || 'Sem mês'})
                </h3>
                <p className="text-xs text-[#94A8A0] mt-0.5">
                  Proteção LGPD ativa: nenhum nome, matrícula ou CPF é enviado à
                  API — apenas somas, médias e rankings por secretaria.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold glass-card-accent text-[#7ec195] self-start sm:self-center shrink-0">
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
                    className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'glass-card-accent border-[#7ec195] text-[#F3F7F5]'
                        : 'glass-panel border-white/[0.08] hover:border-[#7ec195]/45 text-[#94A8A0]'
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        active ? 'text-[#7ec195]' : 'text-[#F3F7F5]'
                      }`}
                    >
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-[#94A8A0] mt-1 leading-snug">
                      {opt.description}
                    </p>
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
                className="glass-input w-full min-h-[42px] px-3.5 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
              />
            </div>

            {aiError && (
              <div className="rounded-xl p-3.5 bg-[#FBBF24]/10 border border-[#FBBF24]/35 text-xs space-y-1.5">
                <p className="font-bold text-[#FBBF24]">{aiError}</p>
                <p className="text-[#E2EFE9]">
                  Você também pode clicar em{' '}
                  <strong>Gerar Modelo Instantâneo (Local)</strong> para montar
                  um rascunho imediato com os números reais da competência.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                disabled={isGeneratingAI || !aggregatedBrief}
                onClick={handleGenerateWithAI}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-50 text-[#06110D] text-xs sm:text-sm font-bold transition-all active:scale-[0.98] cursor-pointer"
              >
                <AppIcon
                  name="sparkles-sample"
                  size={16}
                  primaryColor="#06110D"
                  accentColor="#122620"
                />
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
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl glass-card hover:border-[#7ec195]/50 disabled:opacity-50 text-[#F3F7F5] text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer"
              >
                <AppIcon name="charts" size={15} primaryColor="#7ec195" />
                <span>Gerar Modelo Instantâneo (Local)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  guardUnsavedChanges(
                    'Limpar Editor',
                    'Todo o conteúdo atualmente preenchido no editor será limpo para começar um novo boletim em branco.',
                    () => {
                      applyDraftAsClean(
                        createEmptyDraft(activeDataset?.label || '')
                      );
                      setAiError(null);
                      onNotify(
                        'Editor limpo para um novo rascunho.',
                        'info',
                        'Novo rascunho'
                      );
                    }
                  );
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl glass-card hover:border-[#7ec195]/45 text-[#94A8A0] hover:text-[#F3F7F5] text-xs font-semibold transition-all sm:ml-auto cursor-pointer"
              >
                <AppIcon name="reset" size={14} />
                <span>Novo em Branco</span>
              </button>
            </div>
          </section>

          {/* Painel Editor Editorial */}
          <section className="glass-card rounded-2xl p-4 sm:p-6 border border-white/[0.08] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div>
                <h3 className="font-heading text-base sm:text-lg font-bold text-[#F3F7F5]">
                  2. Revisão &amp; Edição Editorial
                </h3>
                <p className="text-xs text-[#94A8A0]">
                  {draft.id
                    ? `Editando publicação (${
                        draft.status === 'published' ? 'Publicada' : 'Rascunho'
                      })`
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
                  className="w-4 h-4 accent-[#7ec195] rounded cursor-pointer"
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
                  className="glass-input w-full min-h-[42px] px-3.5 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm font-semibold text-[#F3F7F5]"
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
                  className="glass-input w-full min-h-[42px] px-3.5 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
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
                  className="glass-input w-full px-3.5 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5] resize-y"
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
                  className="glass-input w-full min-h-[42px] px-3 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm font-semibold text-[#F3F7F5]"
                >
                  {(Object.keys(INSIGHT_CATEGORY_META) as InsightCategory[]).map(
                    (cat) => (
                      <option key={cat} value={cat} className="bg-[#0A0D0C]">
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
                  className="glass-input w-full min-h-[42px] px-3 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm font-semibold text-[#F3F7F5]"
                >
                  {(Object.keys(INSIGHT_FORMAT_LABELS) as InsightFormat[]).map(
                    (fmt) => (
                      <option key={fmt} value={fmt} className="bg-[#0A0D0C]">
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
                    setDraft((p) => ({
                      ...p,
                      competenciaLabel: e.target.value,
                    }))
                  }
                  placeholder="Ex.: Novembro / 2026"
                  className="glass-input w-full min-h-[42px] px-3.5 py-2 rounded-xl focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5]"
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
                  className="glass-input w-full min-h-[42px] px-3.5 py-2 rounded-xl focus:border-[#7ec195] outline-none font-mono-num text-xs text-[#F3F7F5]"
                />
              </div>
            </div>

            {/* Personalização da Capa Visual */}
            <div className="glass-panel rounded-xl p-4 border border-white/[0.08] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#7ec195]">
                  Capa Visual &amp; Destaque Numérico
                </span>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                  {(['emerald', 'amber', 'slate'] as InsightCoverStyle[]).map(
                    (st) => {
                      const active =
                        draft.coverStyle === st && !draft.coverImageUrl;
                      return (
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
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            active
                              ? 'glass-card-accent border-[#7ec195] text-[#7ec195]'
                              : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5]'
                          }`}
                        >
                          {st === 'emerald'
                            ? 'Esmeralda'
                            : st === 'amber'
                              ? 'Âmbar'
                              : 'Ardósia'}
                        </button>
                      );
                    }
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
                    className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] cursor-pointer"
                  >
                    <AppIcon name="upload" size={13} primaryColor="#7ec195" />
                    <span>
                      {isUploadingCover ? 'Enviando...' : 'Upload Capa'}
                    </span>
                  </button>
                  {draft.coverImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onRequestConfirm({
                          title: 'Remover imagem de capa?',
                          description:
                            'A imagem personalizada será desvinculada deste rascunho e a capa voltará ao estilo gradiente padrão.',
                          tone: 'warning',
                          icon: 'trash',
                          confirmLabel: 'Remover Imagem',
                          onConfirm: () => {
                            setDraft((p) => ({
                              ...p,
                              coverImageUrl: null,
                              coverStyle: 'emerald',
                            }));
                            onNotify(
                              'Imagem de capa removida do rascunho.',
                              'info',
                              'Capa removida'
                            );
                          },
                        });
                      }}
                      className="min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-[#F87171] text-xs font-semibold cursor-pointer"
                    >
                      <AppIcon name="trash" size={13} primaryColor="#F87171" />
                      <span>Remover Imagem</span>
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
                  className="glass-input min-h-[40px] px-3 py-1.5 rounded-xl text-xs text-[#F3F7F5]"
                />
                <input
                  type="text"
                  value={draft.coverStatValue}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, coverStatValue: e.target.value }))
                  }
                  placeholder="Número destaque (ex.: R$ 5,1 mi)"
                  className="glass-input min-h-[40px] px-3 py-1.5 rounded-xl font-mono-num text-xs text-[#F3F7F5]"
                />
                <input
                  type="text"
                  value={draft.coverStatLabel}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, coverStatLabel: e.target.value }))
                  }
                  placeholder="Legenda do número (ex.: Custo Total)"
                  className="glass-input min-h-[40px] px-3 py-1.5 rounded-xl text-xs text-[#F3F7F5]"
                />
              </div>
            </div>

            {/* Parágrafos do Texto */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#7ec195] cursor-pointer"
                >
                  <span>+ Adicionar Parágrafo</span>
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
                    className="glass-input flex-1 px-3.5 py-2.5 rounded-xl focus:border-[#7ec195] outline-none text-sm text-[#F3F7F5] resize-y"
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
                      title="Remover parágrafo"
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-[#F87171] transition-colors shrink-0 cursor-pointer"
                    >
                      <AppIcon name="trash" size={15} primaryColor="#F87171" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Blocos Interativos (Flashcards, Gráficos, KPIs, Notas) */}
            <div className="space-y-3 pt-2 border-t border-white/[0.08]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#94A8A0]">
                  Blocos Interativos ({draft.blocks.length})
                </span>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addBlock('flashcards')}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <AppIcon
                      name="sparkles-sample"
                      size={13}
                      primaryColor="#7ec195"
                    />
                    <span>+ Flashcards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('chart')}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <AppIcon name="charts" size={13} primaryColor="#7ec195" />
                    <span>+ Gráfico</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('kpi_grid')}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <AppIcon
                      name="dashboard"
                      size={13}
                      primaryColor="#7ec195"
                    />
                    <span>+ KPIs</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addBlock('callout')}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <AppIcon
                      name="shield-tax"
                      size={13}
                      primaryColor="#7ec195"
                    />
                    <span>+ Nota Legal</span>
                  </button>
                </div>
              </div>

              {draft.blocks.map((block, bIdx) => (
                <div
                  key={bIdx}
                  className="glass-panel rounded-xl p-4 border border-white/[0.09] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#7ec195]">
                      Bloco #{bIdx + 1} · {block.type.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBlock(bIdx)}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-[#F87171] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <AppIcon name="trash" size={13} primaryColor="#F87171" />
                      <span>Remover Bloco</span>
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
                        className="glass-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F3F7F5]"
                      />
                      {block.cards.map((card, cIdx) => (
                        <div
                          key={cIdx}
                          className="p-3.5 rounded-xl glass-card border border-white/[0.08] space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="text"
                              value={card.tag || ''}
                              onChange={(e) =>
                                updateBlock(bIdx, {
                                  ...block,
                                  cards: block.cards.map((c, i) =>
                                    i === cIdx
                                      ? { ...c, tag: e.target.value }
                                      : c
                                  ),
                                })
                              }
                              placeholder="Tag (ex.: Custo Total)"
                              className="glass-input w-full sm:w-44 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#7ec195]"
                            />
                            {block.cards.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlock(bIdx, {
                                    ...block,
                                    cards: block.cards.filter(
                                      (_, i) => i !== cIdx
                                    ),
                                  })
                                }
                                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-[#F87171] text-xs font-semibold cursor-pointer"
                              >
                                <AppIcon
                                  name="trash"
                                  size={12}
                                  primaryColor="#F87171"
                                />
                                <span>Excluir cartão</span>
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
                                  i === cIdx
                                    ? { ...c, front: e.target.value }
                                    : c
                                ),
                              })
                            }
                            placeholder="Frente (Pergunta ou Conceito)"
                            className="glass-input w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5]"
                          />
                          <textarea
                            rows={2}
                            value={card.back}
                            onChange={(e) =>
                              updateBlock(bIdx, {
                                ...block,
                                cards: block.cards.map((c, i) =>
                                  i === cIdx
                                    ? { ...c, back: e.target.value }
                                    : c
                                ),
                              })
                            }
                            placeholder="Verso (Resposta objetiva)"
                            className="glass-input w-full px-3 py-2 rounded-lg text-xs text-[#F3F7F5]"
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
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl glass-card-accent text-[#7ec195] text-xs font-bold cursor-pointer"
                      >
                        + Adicionar Cartão
                      </button>
                    </div>
                  )}

                  {block.type === 'chart' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={block.title}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              title: e.target.value,
                            })
                          }
                          placeholder="Título do gráfico"
                          className="glass-input min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F3F7F5]"
                        />
                        <select
                          value={block.chartType}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              chartType: e.target
                                .value as typeof block.chartType,
                            })
                          }
                          className="glass-input min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F3F7F5]"
                        >
                          <option value="horizontal_bar" className="bg-[#0A0D0C]">
                            Barras Horizontais
                          </option>
                          <option value="bar" className="bg-[#0A0D0C]">
                            Barras Verticais
                          </option>
                          <option value="area" className="bg-[#0A0D0C]">
                            Linha / Área
                          </option>
                          <option value="pie" className="bg-[#0A0D0C]">
                            Pizza / Rosca
                          </option>
                        </select>
                        <select
                          value={block.unit}
                          onChange={(e) =>
                            updateBlock(bIdx, {
                              ...block,
                              unit: e.target.value as typeof block.unit,
                            })
                          }
                          className="glass-input min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F3F7F5]"
                        >
                          <option value="brl" className="bg-[#0A0D0C]">
                            Moeda (R$)
                          </option>
                          <option value="count" className="bg-[#0A0D0C]">
                            Quantidade
                          </option>
                          <option value="percent" className="bg-[#0A0D0C]">
                            Percentual (%)
                          </option>
                        </select>
                      </div>
                      <p className="text-[11px] text-[#94A8A0]">
                        {block.data.length} pontos de dados configurados
                        (confira o resultado visual na aba Pré-visualizar).
                      </p>
                    </div>
                  )}

                  {block.type === 'kpi_grid' && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={block.title || ''}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, title: e.target.value })
                        }
                        placeholder="Título da grade de indicadores"
                        className="glass-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F3F7F5]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {block.items.map((kpi, kIdx) => (
                          <div
                            key={kIdx}
                            className="p-2.5 rounded-xl glass-card border border-white/[0.08] grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-2"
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
                              className="glass-input min-h-[36px] px-2.5 py-1 rounded-lg text-xs text-[#F3F7F5]"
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
                              className="glass-input min-h-[36px] px-2.5 py-1 rounded-lg font-mono-num text-xs font-semibold text-[#7ec195]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {block.type === 'callout' && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, title: e.target.value })
                        }
                        placeholder="Título da nota"
                        className="glass-input w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F3F7F5]"
                      />
                      <textarea
                        rows={2}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(bIdx, { ...block, text: e.target.value })
                        }
                        placeholder="Texto da nota"
                        className="glass-input w-full px-3 py-2 rounded-xl text-xs text-[#F3F7F5]"
                      />
                    </div>
                  )}

                  {block.type === 'comparison_table' && (
                    <p className="text-xs text-[#94A8A0]">
                      Tabela comparativa “{block.title}” ({block.rows.length}{' '}
                      linhas × {block.columns.length} colunas). Confira a
                      formatação em Pré-visualizar.
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Barra de Ações Finais */}
            <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('preview')}
                  className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] cursor-pointer"
                >
                  <AppIcon name="eye" size={15} primaryColor="#7ec195" />
                  <span>Pré-visualizar</span>
                </button>
                {draft.id && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      requestDeleteItem({
                        id: draft.id!,
                        title: draft.title || 'Boletim sem título',
                        status: draft.status,
                        slug: draft.slug,
                      })
                    }
                    className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-xs font-semibold text-[#F87171] disabled:opacity-50 cursor-pointer"
                  >
                    <AppIcon name="trash" size={14} primaryColor="#F87171" />
                    <span>Excluir Publicação</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:flex items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => requestSaveWithConfirmation('draft')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-bold text-[#F3F7F5] disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? 'Salvando...' : 'Salvar Rascunho'}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => requestSaveWithConfirmation('published')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-extrabold disabled:opacity-50 cursor-pointer"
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
              ).map((f) => {
                const active = libraryFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLibraryFilter(f.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer ${
                      active
                        ? 'bg-[#7ec195] text-[#06110D] font-bold'
                        : 'glass-card font-semibold text-[#94A8A0] hover:text-[#F3F7F5] hover:border-[#7ec195]/45'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void loadInsights()}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] self-start sm:self-center cursor-pointer"
            >
              <AppIcon name="reset" size={13} primaryColor="#7ec195" />
              <span>Atualizar Lista</span>
            </button>
          </div>

          {listError && (
            <div className="p-3.5 rounded-xl bg-[#281111]/60 border border-[#F87171]/30 text-xs font-medium text-[#F87171]">
              {listError}
            </div>
          )}

          {isLoadingList ? (
            <div className="space-y-3 py-4">
              <div className="h-24 rounded-2xl ra-skeleton" />
              <div className="h-24 rounded-2xl ra-skeleton" />
            </div>
          ) : filteredInsights.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#94A8A0]">
                Nenhuma publicação encontrada neste filtro.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('editor')}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold cursor-pointer"
              >
                Criar Primeira Publicação
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInsights.map((item) => {
                const isBusy = busyItemId === item.id;
                const isPublished = item.status === 'published';
                return (
                  <article
                    key={item.id}
                    className="glass-panel rounded-2xl p-4 sm:p-5 border border-white/[0.09] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isPublished
                              ? 'glass-card-accent text-[#7ec195]'
                              : 'bg-[#FBBF24]/10 border-[#FBBF24]/40 text-[#FBBF24]'
                          }`}
                        >
                          {isPublished ? 'Publicado ✓' : 'Rascunho'}
                        </span>
                        {item.featured && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold glass-card text-[#F3F7F5]">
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
                        <p className="text-xs text-[#94A8A0] line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      )}
                    </div>

                    {/* Ações responsivas e padronizadas (grid 2x2 no mobile, linha limpa no desktop) */}
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/[0.06]">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const openForEdit = () => {
                            applyDraftAsClean(insightToDraftInput(item));
                            setSubTab('editor');
                            onNotify(
                              `Editando "${item.title}".`,
                              'info',
                              'Boletim carregado no editor'
                            );
                          };
                          if (draft.id === item.id) {
                            setSubTab('editor');
                            return;
                          }
                          guardUnsavedChanges(
                            'Abrir para Edição',
                            `Abrir "${item.title}" substituirá as alterações não salvas do rascunho atual.`,
                            openForEdit
                          );
                        }}
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl glass-card hover:border-[#7ec195]/50 text-xs font-semibold text-[#F3F7F5] transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <AppIcon name="columns" size={13} primaryColor="#7ec195" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => requestTogglePublishItem(item)}
                        className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-[0.98] cursor-pointer ${
                          isPublished
                            ? 'glass-card border-[#FBBF24]/40 text-[#FBBF24] hover:border-[#7ec195]/50'
                            : 'bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D]'
                        }`}
                      >
                        <span>{isPublished ? 'Ocultar' : 'Publicar'}</span>
                      </button>

                      {isPublished && (
                        <button
                          type="button"
                          onClick={() => onOpenPublicInsights(item.slug)}
                          className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl glass-card-accent text-xs font-bold text-[#7ec195] transition-all active:scale-[0.98] cursor-pointer"
                        >
                          <AppIcon name="globe" size={13} primaryColor="#7ec195" />
                          <span>Ver Público</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          requestDeleteItem({
                            id: item.id,
                            title: item.title,
                            status: item.status,
                            slug: item.slug,
                          })
                        }
                        className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-xs font-semibold text-[#F87171] transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <AppIcon name="trash" size={13} primaryColor="#F87171" />
                        <span>Excluir</span>
                      </button>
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
          <div className="glass-card-accent rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#F3F7F5]">
              Pré-visualização exata de como este boletim aparecerá em /insights
              (Desktop e Mobile)
            </span>
            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSubTab('editor')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl glass-card text-xs font-semibold text-[#F3F7F5] cursor-pointer"
              >
                Voltar ao Editor
              </button>
              <button
                type="button"
                disabled={isSaving || !draft.title.trim()}
                onClick={() => requestSaveWithConfirmation('published')}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {draft.status === 'published'
                  ? 'Atualizar Publicação'
                  : 'Publicar Agora'}
              </button>
            </div>
          </div>

          {!draft.title.trim() ? (
            <div className="glass-card rounded-2xl p-10 text-center text-sm text-[#94A8A0]">
              Gere ou escreva um rascunho na aba{' '}
              <strong>Gerar &amp; Editar</strong> para pré-visualizar aqui.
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
                onExportPdf={() => void handleExportPreviewPdf()}
                isExportingPdf={isExportingPdf}
              />

              {draft.bodyParagraphs.some((p) => p.trim()) && (
                <div className="glass-card rounded-2xl p-5 sm:p-7 border border-white/[0.08] space-y-4">
                  {draft.bodyParagraphs
                    .filter((p) => p.trim())
                    .map((p, idx) => (
                      <p
                        key={idx}
                        className="text-[15px] sm:text-base text-[#E2EFE9] leading-relaxed"
                      >
                        {p}
                      </p>
                    ))}
                </div>
              )}

              <InsightBlocksRenderer blocks={draft.blocks} />

              <footer className="glass-card rounded-xl p-4 border border-white/[0.08] text-xs text-[#94A8A0]">
                {draft.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE}
              </footer>
            </article>
          )}
        </div>
      )}
    </div>
  );
};
