import React, { useMemo, useRef, useState } from 'react';
import {
  CSV_EXPECTED_COLUMNS,
  FolhaType,
  PayrollDataset,
} from '../types/payroll';
import {
  buildStandardCompetenciaMeta,
  CompetenciaInput,
  detectCompetenciaFromFileName,
  FOLHA_TYPE_OPTIONS,
  MONTH_OPTIONS,
} from '../utils/competencia';
import { formatBRL, formatInteger } from '../utils/formatters';
import { AppIcon } from './AppIcon';
import { ConfirmActionRequest } from './ConfirmActionModal';

export interface StandardizedUploadItem {
  file: File;
  competencia: CompetenciaInput;
  publishedInPublic: boolean;
  replaceExistingId?: string;
}

interface PendingUploadRow {
  tempId: string;
  file: File;
  month: number;
  year: number;
  folhaType: FolhaType;
  publishedInPublic: boolean;
  replaceExisting: boolean;
}

interface ImportViewProps {
  datasets: PayrollDataset[];
  activeDatasetId: string;
  isParsing: boolean;
  onUploadStandardizedFiles: (items: StandardizedUploadItem[]) => Promise<void> | void;
  onUpdateDatasetCompetencia: (
    id: string,
    competencia: CompetenciaInput
  ) => Promise<void> | void;
  onToggleDatasetPublic: (id: string) => Promise<void> | void;
  onLoadSampleData: () => Promise<void> | void;
  onSelectDataset: (id: string) => void;
  onRemoveDataset: (id: string) => Promise<void> | void;
  onGoToDashboard: () => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

const YEAR_OPTIONS = Array.from({ length: 10 }, (_, idx) => 2021 + idx); // 2021..2030
const MAX_CSV_FILE_BYTES = 25 * 1024 * 1024; // 25 MB por arquivo CSV

export const ImportView: React.FC<ImportViewProps> = ({
  datasets,
  activeDatasetId,
  isParsing,
  onUploadStandardizedFiles,
  onUpdateDatasetCompetencia,
  onToggleDatasetPublic,
  onLoadSampleData,
  onSelectDataset,
  onRemoveDataset,
  onGoToDashboard,
  onRequestConfirm,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredAction, setHoveredAction] = useState<string | null>(null);
  const [pendingRows, setPendingRows] = useState<PendingUploadRow[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingDatasetId, setEditingDatasetId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CompetenciaInput>({
    month: 11,
    year: 2026,
    folhaType: 'mensal',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingByKey = useMemo(() => {
    const map = new Map<string, PayrollDataset>();
    datasets.forEach((ds) => {
      if (ds.competenciaKey) {
        map.set(ds.competenciaKey, ds);
      }
    });
    return map;
  }, [datasets]);

  const queueFilesForStandardization = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    const rejectedReasons: string[] = [];
    const validFiles = incoming.filter((f) => {
      const isCsvExt = f.name.toLowerCase().endsWith('.csv');
      const isCsvMime =
        f.type === 'text/csv' ||
        f.type === 'application/vnd.ms-excel' ||
        f.type === 'text/plain';
      if (!isCsvExt && !isCsvMime) {
        rejectedReasons.push(`${f.name}: formato inválido (envie apenas arquivos .csv)`);
        return false;
      }
      if (f.size <= 0) {
        rejectedReasons.push(`${f.name}: arquivo vazio`);
        return false;
      }
      if (f.size > MAX_CSV_FILE_BYTES) {
        rejectedReasons.push(`${f.name}: excede o limite de 25 MB`);
        return false;
      }
      return true;
    });

    if (rejectedReasons.length > 0) {
      setUploadError(rejectedReasons.join(' · '));
    } else {
      setUploadError(null);
    }

    if (validFiles.length === 0) return;

    const nextRows: PendingUploadRow[] = validFiles.map((file, idx) => {
      const detected = detectCompetenciaFromFileName(file.name);
      return {
        tempId: `${Date.now()}-${idx}-${file.name}`,
        file,
        month: detected.month,
        year: detected.year,
        folhaType: detected.folhaType,
        publishedInPublic: true,
        replaceExisting: true,
      };
    });

    setPendingRows((prev) => [...prev, ...nextRows]);
  };

  const handleConfirmPendingUpload = async () => {
    if (pendingRows.length === 0 || isParsing) return;
    const payload: StandardizedUploadItem[] = pendingRows.map((row) => {
      const comp: CompetenciaInput = {
        month: row.month,
        year: row.year,
        folhaType: row.folhaType,
      };
      const meta = buildStandardCompetenciaMeta(comp);
      const duplicate = existingByKey.get(meta.competenciaKey);
      return {
        file: row.file,
        competencia: comp,
        publishedInPublic: row.publishedInPublic,
        replaceExistingId:
          duplicate && row.replaceExisting ? duplicate.id : undefined,
      };
    });

    const overwrittenLabels = payload
      .filter((item) => Boolean(item.replaceExistingId))
      .map((item) => buildStandardCompetenciaMeta(item.competencia).label);

    const runUpload = async () => {
      await onUploadStandardizedFiles(payload);
      setPendingRows([]);
    };

    if (overwrittenLabels.length > 0) {
      onRequestConfirm({
        title: 'Substituir competência(s) já existente(s)?',
        description:
          'Um ou mais arquivos selecionados correspondem a meses que já estão gravados no Supabase. Os registros anteriores desses meses serão substituídos pelos novos arquivos CSV.',
        tone: 'warning',
        icon: 'upload',
        confirmLabel: `Substituir e Importar (${payload.length})`,
        busyLabel: 'Importando CSV...',
        details: [
          {
            label: 'Meses substituídos',
            value: overwrittenLabels.join(', '),
          },
          {
            label: 'Total na fila',
            value: `${payload.length} arquivo(s)`,
          },
        ],
        warningNote:
          'Os dados anteriores das competências substituídas serão sobrescritos no banco de dados.',
        onConfirm: runUpload,
      });
      return;
    }

    await runUpload();
  };

  const requestClearPendingQueue = () => {
    if (pendingRows.length <= 1) {
      setPendingRows([]);
      return;
    }
    onRequestConfirm({
      title: 'Limpar fila de importação?',
      description: `Todos os ${pendingRows.length} arquivos aguardando padronização serão removidos da fila atual.`,
      tone: 'warning',
      confirmLabel: 'Limpar Fila',
      onConfirm: () => setPendingRows([]),
    });
  };

  const requestReloadBase = () => {
    if (pendingRows.length === 0) {
      void onLoadSampleData();
      return;
    }
    onRequestConfirm({
      title: 'Recarregar bases do servidor?',
      description:
        'A sincronização recarregará todas as competências gravadas no Supabase. Sua fila de upload pendente permanecerá intacta.',
      tone: 'primary',
      icon: 'reset',
      confirmLabel: 'Sincronizar Agora',
      busyLabel: 'Sincronizando...',
      onConfirm: () => onLoadSampleData(),
    });
  };

  const requestTogglePublic = (ds: PayrollDataset) => {
    const isCurrentlyPublic = ds.publishedInPublic !== false;
    onRequestConfirm({
      title: isCurrentlyPublic
        ? `Ocultar ${ds.label} da Consulta Pública?`
        : `Publicar ${ds.label} na Consulta Pública?`,
      description: isCurrentlyPublic
        ? 'Esta folha deixará de aparecer para cidadãos na página inicial e ficará acessível apenas no painel administrativo.'
        : 'Esta folha ficará disponível para pesquisa nominal no seletor de competências da página inicial.',
      tone: isCurrentlyPublic ? 'warning' : 'primary',
      icon: isCurrentlyPublic ? 'alert' : 'globe',
      confirmLabel: isCurrentlyPublic
        ? 'Confirmar Ocultação'
        : 'Confirmar Publicação',
      busyLabel: isCurrentlyPublic ? 'Ocultando...' : 'Publicando...',
      details: [
        { label: 'Competência', value: ds.label },
        { label: 'Arquivo', value: ds.fileName },
      ],
      onConfirm: () => onToggleDatasetPublic(ds.id),
    });
  };

  const requestDeleteDataset = (
    ds: PayrollDataset,
    totalServidores: number,
    totalBruto: number
  ) => {
    onRequestConfirm({
      title: `Excluir competência "${ds.label}"?`,
      description:
        'Todos os registros consolidados de servidores desta folha mensal serão apagados permanentemente do banco de dados.',
      tone: 'danger',
      icon: 'trash',
      confirmLabel: 'Excluir Competência',
      busyLabel: 'Excluindo...',
      details: [
        { label: 'Competência', value: ds.label },
        { label: 'Arquivo', value: ds.fileName },
        {
          label: 'Servidores',
          value: `${formatInteger(totalServidores)} registros`,
        },
        { label: 'Folha Bruta', value: formatBRL(totalBruto) },
      ],
      warningNote:
        'Esta ação é permanente no Supabase e não pode ser desfeita (será necessário reimportar o CSV caso queira restaurar).',
      onConfirm: () => onRemoveDataset(ds.id),
    });
  };

  const requestSaveStandardization = (ds: PayrollDataset) => {
    const nextMeta = buildStandardCompetenciaMeta(editForm);
    onRequestConfirm({
      title: 'Confirmar atualização da competência?',
      description:
        'O rótulo e o nome padronizado desta folha serão atualizados no banco de dados e na Consulta Pública.',
      tone: 'primary',
      icon: 'check',
      confirmLabel: 'Salvar Padronização',
      busyLabel: 'Atualizando...',
      details: [
        { label: 'Padrão atual', value: `${ds.label} (${ds.fileName})` },
        {
          label: 'Novo padrão',
          value: `${nextMeta.label} (${nextMeta.standardFileName})`,
        },
      ],
      onConfirm: async () => {
        await onUpdateDatasetCompetencia(ds.id, editForm);
        setEditingDatasetId(null);
      },
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      queueFilesForStandardization(e.dataTransfer.files);
    }
  };

  const startEditingDataset = (ds: PayrollDataset) => {
    const fallback = detectCompetenciaFromFileName(
      ds.originalFileName || ds.fileName
    );
    setEditingDatasetId(ds.id);
    setEditForm({
      month: ds.competenciaMonth ?? fallback.month,
      year: ds.competenciaYear ?? fallback.year,
      folhaType: ds.folhaType ?? fallback.folhaType,
    });
  };

  const publishedCount = datasets.filter(
    (d) => d.publishedInPublic !== false
  ).length;

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      {/* Hero & Área de Upload + Padronização */}
      <section className="glass-panel rounded-2xl p-5 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 pb-5 sm:pb-6 border-b border-white/[0.07]">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#7ec195] mb-2">
              <span>Gestão Anual de Folhas</span>
              <span aria-hidden="true">·</span>
              <span>Rodrigues Alves (AC)</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#94A8A0]">Padronização automática</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-bold text-[#F3F7F5] tracking-tight">
              Importação e Auditoria de Folha
            </h1>
            <p className="text-xs sm:text-sm text-[#94A8A0] mt-2 leading-relaxed">
              Envie os arquivos{' '}
              <code className="font-mono-num text-xs glass-input text-[#7ec195] px-1.5 py-0.5 rounded">
                .csv
              </code>{' '}
              de cada mês do ano. A plataforma detecta e padroniza o nome do arquivo
              (ex.:{' '}
              <code className="font-mono-num text-xs text-[#E2EFE9]">
                folha_rodrigues_alves_2026_11.csv
              </code>
              ) e o rótulo de exibição (
              <strong className="text-[#F3F7F5]">Novembro / 2026</strong>) para
              ficar uniforme na Consulta Pública e nos relatórios.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onMouseEnter={() => setHoveredAction('sample')}
              onMouseLeave={() => setHoveredAction(null)}
              onClick={requestReloadBase}
              className="min-h-[44px] inline-flex items-center justify-center gap-2.5 px-5 py-2.5 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <AppIcon
                name="sparkles-sample"
                size={18}
                primaryColor="#06110D"
                accentColor="#122620"
                isHovered={hoveredAction === 'sample'}
              />
              <span>Recarregar base padrão</span>
            </button>

            {datasets.length > 0 && (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#F3F7F5] glass-card-accent hover:border-[#7ec195] rounded-xl transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <span>Abrir Painel</span>
                <AppIcon
                  name="chevron-right"
                  size={15}
                  primaryColor="#7ec195"
                  accentColor="#7ec195"
                />
              </button>
            )}
          </div>
        </div>

        {/* Zona Drag and Drop de CSV */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onMouseEnter={() => setHoveredAction('dropzone')}
          onMouseLeave={() => setHoveredAction(null)}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-5 sm:mt-6 border border-dashed rounded-2xl p-6 sm:p-9 text-center cursor-pointer transition-all ${
            isDragging
              ? 'glass-card-accent border-[#7ec195]'
              : 'glass-card border-white/15 hover:border-[#7ec195]/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            multiple
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                queueFilesForStandardization(e.target.files);
                e.target.value = '';
              }
            }}
            className="hidden"
          />

          <div className="flex justify-center">
            <AppIcon
              name="upload"
              size={28}
              isHovered={hoveredAction === 'dropzone' || isDragging}
              withContainer
              containerVariant="active"
              containerSize="lg"
            />
          </div>

          <h2 className="text-sm sm:text-base font-bold text-[#F3F7F5] mt-4">
            {isParsing
              ? 'Processando registros da folha...'
              : 'Arraste 1 ou vários CSVs (ex.: meses do ano) ou clique para selecionar'}
          </h2>
          <p className="text-xs text-[#94A8A0] mt-1.5 max-w-xl mx-auto">
            Antes de importar, você poderá conferir e padronizar o{' '}
            <strong className="text-[#F3F7F5]">Mês, Ano e Tipo de Folha</strong>{' '}
            de cada arquivo. Suporta separador{' '}
            <code className="font-mono-num text-[#7ec195]">;</code>,{' '}
            <strong className="text-[#F3F7F5]">UTF-8</strong> e{' '}
            <strong className="text-[#F3F7F5]">ISO-8859-1</strong> (máx. 25 MB por CSV).
          </p>

          {uploadError && (
            <div
              role="alert"
              onClick={(e) => e.stopPropagation()}
              className="mt-4 max-w-xl mx-auto p-3 rounded-xl bg-[#281111]/80 border border-[#F87171]/40 text-xs text-[#F87171] font-medium"
            >
              {uploadError}
            </div>
          )}

          <div className="mt-5 inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs font-semibold text-[#06110D] bg-[#7ec195] hover:bg-[#97d1ae] rounded-xl transition-colors">
            <AppIcon
              name="upload"
              size={16}
              primaryColor="#06110D"
              accentColor="#122620"
            />
            <span>Selecionar arquivos CSV</span>
          </div>
        </div>

        {/* FILA DE PADRONIZAÇÃO PRÉ-IMPORTAÇÃO */}
        {pendingRows.length > 0 && (
          <div className="mt-5 sm:mt-6 p-4 sm:p-5 rounded-2xl glass-card-accent border-[#7ec195]/50 ra-reveal space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.1]">
              <div>
                <h2 className="font-heading text-sm sm:text-base font-bold text-[#F3F7F5]">
                  Padronizar Competências antes de Importar ({pendingRows.length})
                </h2>
                <p className="text-xs text-[#94A8A0] mt-0.5">
                  Confira o mês e ano detectados automaticamente. Os nomes serão
                  padronizados para a seleção na Consulta Pública e nos relatórios.
                </p>
              </div>
              <button
                type="button"
                onClick={requestClearPendingQueue}
                className="text-xs font-semibold text-[#94A8A0] hover:text-[#F87171] self-start sm:self-auto cursor-pointer"
              >
                Limpar fila
              </button>
            </div>

            <div className="space-y-3">
              {pendingRows.map((row) => {
                const previewMeta = buildStandardCompetenciaMeta({
                  month: row.month,
                  year: row.year,
                  folhaType: row.folhaType,
                });
                const duplicate = existingByKey.get(previewMeta.competenciaKey);

                return (
                  <div
                    key={row.tempId}
                    className="p-3.5 sm:p-4 rounded-xl glass-panel border border-white/[0.09] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-[#94A8A0] block">
                          Arquivo original selecionado
                        </span>
                        <code className="font-mono-num text-xs text-[#F3F7F5] break-all">
                          {row.file.name}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingRows((prev) =>
                            prev.filter((item) => item.tempId !== row.tempId)
                          )
                        }
                        aria-label={`Remover ${row.file.name} da fila`}
                        className="p-1.5 rounded-lg text-[#94A8A0] hover:text-[#F87171] hover:bg-white/[0.05] transition-colors"
                      >
                        <AppIcon name="close" size={14} />
                      </button>
                    </div>

                    {/* Seletores de Mês, Ano e Tipo */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <label className="text-xs space-y-1">
                        <span className="text-[11px] font-semibold text-[#94A8A0] block">
                          Mês de referência
                        </span>
                        <select
                          value={row.month}
                          onChange={(e) => {
                            const nextMonth = Number(e.target.value);
                            setPendingRows((prev) =>
                              prev.map((item) =>
                                item.tempId === row.tempId
                                  ? { ...item, month: nextMonth }
                                  : item
                              )
                            );
                          }}
                          className="glass-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                        >
                          {MONTH_OPTIONS.map((m) => (
                            <option
                              key={m.value}
                              value={m.value}
                              className="bg-[#0A0D0C]"
                            >
                              {m.padded} — {m.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="text-xs space-y-1">
                        <span className="text-[11px] font-semibold text-[#94A8A0] block">
                          Ano
                        </span>
                        <select
                          value={row.year}
                          onChange={(e) => {
                            const nextYear = Number(e.target.value);
                            setPendingRows((prev) =>
                              prev.map((item) =>
                                item.tempId === row.tempId
                                  ? { ...item, year: nextYear }
                                  : item
                              )
                            );
                          }}
                          className="glass-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5] font-mono-num focus:outline-none focus:border-[#7ec195]"
                        >
                          {YEAR_OPTIONS.map((yr) => (
                            <option key={yr} value={yr} className="bg-[#0A0D0C]">
                              {yr}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="text-xs space-y-1">
                        <span className="text-[11px] font-semibold text-[#94A8A0] block">
                          Tipo de folha
                        </span>
                        <select
                          value={row.folhaType}
                          onChange={(e) => {
                            const nextType = e.target.value as FolhaType;
                            setPendingRows((prev) =>
                              prev.map((item) =>
                                item.tempId === row.tempId
                                  ? { ...item, folhaType: nextType }
                                  : item
                              )
                            );
                          }}
                          className="glass-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5] focus:outline-none focus:border-[#7ec195]"
                        >
                          {FOLHA_TYPE_OPTIONS.map((t) => (
                            <option
                              key={t.value}
                              value={t.value}
                              className="bg-[#0A0D0C]"
                            >
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Prévia Padronizada + Publicação */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[11px] text-[#94A8A0]">
                          Padrão final:
                        </span>
                        <strong className="text-[#7ec195]">
                          {previewMeta.label}
                        </strong>
                        <span aria-hidden="true" className="text-[#94A8A0]">
                          ·
                        </span>
                        <code className="font-mono-num text-[11px] text-[#E2EFE9]">
                          {previewMeta.standardFileName}
                        </code>
                      </div>

                      <label className="inline-flex items-center gap-2 text-[11px] text-[#E2EFE9] cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={row.publishedInPublic}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setPendingRows((prev) =>
                              prev.map((item) =>
                                item.tempId === row.tempId
                                  ? { ...item, publishedInPublic: checked }
                                  : item
                              )
                            );
                          }}
                          className="w-3.5 h-3.5 rounded accent-[#7ec195] cursor-pointer"
                        />
                        <span>Publicar na Consulta Pública</span>
                      </label>
                    </div>

                    {duplicate && (
                      <div className="p-2.5 rounded-lg bg-[#281111]/60 border border-[#FBBF24]/35 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#FBBF24]">
                        <span>
                          Já existe uma competência carregada para{' '}
                          <strong>{previewMeta.label}</strong> (
                          {duplicate.fileName}).
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[#F3F7F5] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={row.replaceExisting}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setPendingRows((prev) =>
                                prev.map((item) =>
                                  item.tempId === row.tempId
                                    ? { ...item, replaceExisting: checked }
                                    : item
                                )
                              );
                            }}
                            className="w-3.5 h-3.5 rounded accent-[#7ec195]"
                          />
                          <span>Substituir existente</span>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={requestClearPendingQueue}
                className="min-h-[42px] px-4 py-2 rounded-xl glass-card text-xs font-semibold text-[#94A8A0] hover:text-[#F3F7F5] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isParsing}
                onClick={handleConfirmPendingUpload}
                className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#7ec195] hover:bg-[#97d1ae] disabled:opacity-60 text-[#06110D] text-xs font-bold transition-all active:scale-[0.98]"
              >
                <AppIcon
                  name="check"
                  size={15}
                  primaryColor="#06110D"
                  accentColor="#122620"
                />
                <span>
                  {isParsing
                    ? 'Importando...'
                    : `Confirmar e Importar (${pendingRows.length})`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Garantias Técnicas de Integridade */}
        <div className="mt-5 sm:mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 text-xs">
          <div className="p-4 rounded-xl glass-card">
            <div className="flex items-center gap-2.5 font-heading font-bold text-[#F3F7F5]">
              <AppIcon name="check" size={16} withContainer containerSize="sm" />
              <span>Nomenclatura Padronizada</span>
            </div>
            <p className="text-[#94A8A0] mt-2 leading-relaxed">
              Cada mês recebe rótulo único (
              <strong className="text-[#F3F7F5]">Mês / Ano</strong>) e ordenação
              cronológica automática no seletor público e comparativo.
            </p>
          </div>
          <div className="p-4 rounded-xl glass-card">
            <div className="flex items-center gap-2.5 font-heading font-bold text-[#F3F7F5]">
              <AppIcon name="xray" size={16} withContainer containerSize="sm" />
              <span>Consolidação Única</span>
            </div>
            <p className="text-[#94A8A0] mt-2 leading-relaxed">
              Agrupa por{' '}
              <code className="font-mono-num text-[#7ec195]">
                Matrícula + Entidade
              </code>{' '}
              sem duplicar bruto, líquido ou encargos.
            </p>
          </div>
          <div className="p-4 rounded-xl glass-card">
            <div className="flex items-center gap-2.5 font-heading font-bold text-[#F3F7F5]">
              <AppIcon
                name="shield-tax"
                size={16}
                withContainer
                containerSize="sm"
              />
              <span>Publicação por Mês</span>
            </div>
            <p className="text-[#94A8A0] mt-2 leading-relaxed">
              Controle individualmente quais meses aparecem na Consulta Pública e
              quais permanecem apenas em auditoria interna.
            </p>
          </div>
        </div>
      </section>

      {/* Lista de Competências Carregadas (Ordenadas Cronologicamente) */}
      {datasets.length > 0 && (
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-white/[0.07]">
            <div>
              <h2 className="text-base font-bold text-[#F3F7F5]">
                Competências Carregadas ({datasets.length})
              </h2>
              <p className="text-xs text-[#94A8A0]">
                Ordenadas automaticamente da mais recente para a mais antiga ·{' '}
                <strong className="text-[#7ec195] font-mono-num">
                  {publishedCount}
                </strong>{' '}
                {publishedCount === 1
                  ? 'visível na Consulta Pública'
                  : 'visíveis na Consulta Pública'}
                .
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {datasets.map((ds) => {
              const isSelected = ds.id === activeDatasetId;
              const isPublic = ds.publishedInPublic !== false;
              const isEditing = editingDatasetId === ds.id;
              const totalServidores =
                ds.servidoresLoaded === false && ds.summary
                  ? ds.summary.totalServidores
                  : ds.servidores.length;
              const totalBruto =
                ds.servidoresLoaded === false && ds.summary
                  ? ds.summary.totalBruto
                  : ds.servidores.reduce((acc, s) => acc + s.remuneracaoBruta, 0);

              return (
                <div
                  key={ds.id}
                  className={`p-4 rounded-xl transition-all space-y-3 ${
                    isSelected
                      ? 'glass-card-accent'
                      : 'glass-card hover:border-white/20'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading text-sm font-bold text-[#F3F7F5]">
                          {ds.label}
                        </span>
                        {ds.competenciaKey && (
                          <span className="font-mono-num text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.09] text-[#7ec195]">
                            {ds.competenciaKey}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                            isPublic
                              ? 'bg-[#153327]/80 border-[#7ec195]/40 text-[#7ec195]'
                              : 'bg-white/[0.04] border-white/[0.1] text-[#94A8A0]'
                          }`}
                        >
                          {isPublic ? 'Pública na Busca' : 'Somente Painel'}
                        </span>
                        {ds.source === 'supabase' && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white/[0.04] border border-[#7ec195]/30 text-[#7ec195]">
                            Supabase
                          </span>
                        )}
                        <span className="text-[11px] font-mono-num text-[#94A8A0]">
                          {ds.encoding}
                        </span>
                      </div>

                      <p className="text-xs text-[#94A8A0] mt-1.5 break-words">
                        <code className="font-mono-num text-[#F3F7F5]">
                          {ds.fileName}
                        </code>
                        {ds.originalFileName &&
                          ds.originalFileName !== ds.fileName && (
                            <span className="text-[11px] text-[#94A8A0]">
                              {' '}
                              (orig: {ds.originalFileName})
                            </span>
                          )}{' '}
                        ·{' '}
                        <strong className="font-mono-num text-[#7ec195]">
                          {formatInteger(totalServidores)}
                        </strong>{' '}
                        servidores · Bruta:{' '}
                        <strong className="font-mono-num text-[#7ec195]">
                          {formatBRL(totalBruto)}
                        </strong>
                      </p>

                      {ds.warnings.length > 0 && (
                        <p className="text-[11px] text-[#FBBF24] mt-1">
                          Nota: {ds.warnings.join(' ')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => requestTogglePublic(ds)}
                        title={
                          isPublic
                            ? 'Ocultar este mês da Consulta Pública'
                            : 'Publicar este mês no seletor da Consulta Pública'
                        }
                        className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all active:scale-[0.98] cursor-pointer ${
                          isPublic
                            ? 'glass-card-accent text-[#7ec195]'
                            : 'glass-card text-[#94A8A0] hover:text-[#F3F7F5]'
                        }`}
                      >
                        {isPublic ? 'Pública ✓' : 'Oculta'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isEditing
                            ? setEditingDatasetId(null)
                            : startEditingDataset(ds)
                        }
                        className="min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl glass-card text-[#F3F7F5] hover:border-[#7ec195]/45 transition-all active:scale-[0.98]"
                      >
                        {isEditing ? 'Fechar edição' : 'Padronizar'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectDataset(ds.id);
                          onGoToDashboard();
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-[#7ec195] text-[#06110D]'
                            : 'glass-card text-[#F3F7F5] hover:border-[#7ec195]/50'
                        }`}
                      >
                        {isSelected ? 'Visualizar Ativo' : 'Tornar Ativo'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          requestDeleteDataset(ds, totalServidores, totalBruto)
                        }
                        aria-label={`Remover arquivo ${ds.label}`}
                        title={`Excluir competência ${ds.label}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center p-2 bg-[#281111]/60 hover:bg-[#3B1717] border border-[#F87171]/30 text-[#F87171] rounded-xl transition-colors cursor-pointer"
                      >
                        <AppIcon name="trash" size={16} primaryColor="#F87171" />
                      </button>
                    </div>
                  </div>

                  {/* Editor Inline de Padronização de Competência */}
                  {isEditing && (
                    <div className="pt-3 border-t border-white/[0.08] ra-reveal space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label className="text-xs space-y-1">
                          <span className="text-[11px] font-semibold text-[#94A8A0] block">
                            Mês
                          </span>
                          <select
                            value={editForm.month}
                            onChange={(e) =>
                              setEditForm((prev) => ({
                                ...prev,
                                month: Number(e.target.value),
                              }))
                            }
                            className="glass-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5]"
                          >
                            {MONTH_OPTIONS.map((m) => (
                              <option
                                key={m.value}
                                value={m.value}
                                className="bg-[#0A0D0C]"
                              >
                                {m.padded} — {m.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs space-y-1">
                          <span className="text-[11px] font-semibold text-[#94A8A0] block">
                            Ano
                          </span>
                          <select
                            value={editForm.year}
                            onChange={(e) =>
                              setEditForm((prev) => ({
                                ...prev,
                                year: Number(e.target.value),
                              }))
                            }
                            className="glass-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5] font-mono-num"
                          >
                            {YEAR_OPTIONS.map((yr) => (
                              <option
                                key={yr}
                                value={yr}
                                className="bg-[#0A0D0C]"
                              >
                                {yr}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs space-y-1">
                          <span className="text-[11px] font-semibold text-[#94A8A0] block">
                            Tipo de folha
                          </span>
                          <select
                            value={editForm.folhaType}
                            onChange={(e) =>
                              setEditForm((prev) => ({
                                ...prev,
                                folhaType: e.target.value as FolhaType,
                              }))
                            }
                            className="glass-input w-full min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#F3F7F5]"
                          >
                            {FOLHA_TYPE_OPTIONS.map((t) => (
                              <option
                                key={t.value}
                                value={t.value}
                                className="bg-[#0A0D0C]"
                              >
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[#94A8A0]">
                          Novo padrão:{' '}
                          <strong className="text-[#7ec195]">
                            {buildStandardCompetenciaMeta(editForm).label}
                          </strong>{' '}
                          (
                          <code className="font-mono-num text-[#E2EFE9]">
                            {
                              buildStandardCompetenciaMeta(editForm)
                                .standardFileName
                            }
                          </code>
                          )
                        </span>
                        <button
                          type="button"
                          onClick={() => requestSaveStandardization(ds)}
                          className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#7ec195] hover:bg-[#97d1ae] text-[#06110D] text-xs font-bold transition-all active:scale-95 cursor-pointer"
                        >
                          Salvar padrão
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Estrutura Oficial das 20 Colunas do CSV */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6">
        <h2 className="text-sm font-bold text-[#F3F7F5] mb-1">
          Layout Oficial — 20 Colunas CSV (Separador{' '}
          <code className="font-mono-num text-[#7ec195]">;</code>)
        </h2>
        <p className="text-xs text-[#94A8A0] mb-4">
          Campos esperados na exportação da Prefeitura de Rodrigues Alves:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          {CSV_EXPECTED_COLUMNS.map((col, index) => (
            <div
              key={col}
              className="flex items-center gap-2 px-3 py-2 rounded-lg glass-card"
            >
              <span className="font-mono-num text-[11px] font-semibold text-[#7ec195]">
                {String(index + 1).padStart(2, '0')}.
              </span>
              <span className="font-medium text-[#F3F7F5] truncate" title={col}>
                {col}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
