import type { PlatformTheme } from '../context/ThemeContext';
import {
  ChartBlock,
  DEFAULT_INSIGHT_SOURCE_NOTE,
  EditorialInsight,
  INSIGHT_CATEGORY_META,
  INSIGHT_FORMAT_LABELS,
} from '../types/insights';
import { formatBRL, formatInteger, formatPercent } from './formatters';

type RGB = [number, number, number];

interface InsightPdfPalette {
  isDark: boolean;
  pageBg: RGB;
  heroBg: RGB;
  heroBorder: RGB;
  cardBg: RGB;
  cardAltBg: RGB;
  cardBorder: RGB;
  accent: RGB;
  accentSoft: RGB;
  accentBarColors: RGB[];
  trackBg: RGB;
  inkPrimary: RGB;
  inkBody: RGB;
  inkMuted: RGB;
  accentInk: RGB;
  tableHeadBg: RGB;
  tableHeadText: RGB;
  tableLine: RGB;
  footerRule: RGB;
}

function getInsightPdfPalette(theme: PlatformTheme): InsightPdfPalette {
  if (theme === 'light-orange') {
    return {
      isDark: false,
      pageBg: [250, 248, 245], // #FAF8F5 Alabastro
      heroBg: [255, 247, 237], // #FFF7ED Laranja ultra-suave
      heroBorder: [253, 186, 116], // #FDBA74
      cardBg: [255, 255, 255], // #FFFFFF
      cardAltBg: [255, 250, 244], // #FFFAF4
      cardBorder: [231, 221, 211], // #E7DDD3
      accent: [234, 88, 12], // #EA580C
      accentSoft: [255, 237, 213], // #FFEDD5
      accentBarColors: [
        [234, 88, 12],
        [249, 115, 22],
        [194, 65, 12],
        [251, 146, 60],
        [154, 52, 18],
      ],
      trackBg: [243, 236, 228], // #F3ECE4
      inkPrimary: [24, 20, 17], // #181411
      inkBody: [54, 47, 41], // #362F29
      inkMuted: [107, 99, 92], // #6B635C
      accentInk: [194, 65, 12], // #C2410C
      tableHeadBg: [234, 88, 12], // #EA580C
      tableHeadText: [255, 255, 255],
      tableLine: [231, 221, 211],
      footerRule: [224, 212, 200],
    };
  }

  return {
    isDark: true,
    pageBg: [7, 12, 10], // #070C0A Obsidiana
    heroBg: [13, 36, 28], // #0D241C Esmeralda Profundo
    heroBorder: [45, 99, 76], // #2D634C
    cardBg: [14, 23, 20], // #0E1714
    cardAltBg: [18, 30, 26], // #121E1A
    cardBorder: [32, 54, 45], // #20362D
    accent: [126, 193, 149], // #7EC195
    accentSoft: [21, 51, 39], // #153327
    accentBarColors: [
      [126, 193, 149],
      [91, 168, 122],
      [151, 209, 174],
      [63, 138, 97],
      [176, 224, 199],
    ],
    trackBg: [22, 36, 30], // #16241E
    inkPrimary: [243, 247, 245], // #F3F7F5
    inkBody: [214, 227, 221], // #D6E3DD
    inkMuted: [148, 168, 160], // #94A8A0
    accentInk: [126, 193, 149], // #7EC195
    tableHeadBg: [21, 51, 39], // #153327
    tableHeadText: [176, 224, 199], // #B0E0C7
    tableLine: [34, 56, 47],
    footerRule: [32, 54, 45],
  };
}

function cleanPdfText(raw: string | null | undefined): string {
  if (!raw) return '';
  return String(raw)
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00B7/g, '|')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatChartPdfValue(value: number, unit: ChartBlock['unit']): string {
  if (unit === 'brl') return formatBRL(value);
  if (unit === 'percent') return formatPercent(value);
  return formatInteger(value);
}

function formatDatePtBr(iso: string | null | undefined): string {
  if (!iso) {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date());
  }
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export type ExportableInsightData = Pick<
  EditorialInsight,
  | 'slug'
  | 'title'
  | 'subtitle'
  | 'summary'
  | 'category'
  | 'format'
  | 'competenciaLabel'
  | 'coverKicker'
  | 'coverStatValue'
  | 'coverStatLabel'
  | 'bodyParagraphs'
  | 'blocks'
  | 'sourceNote'
  | 'publishedAt'
>;

/**
 * Gera um PDF editorial estruturado e vetorial do boletim,
 * respeitando fielmente o tema atual da página (Modo Claro ou Modo Escuro).
 */
export async function exportInsightToPdf(
  insight: ExportableInsightData,
  theme: PlatformTheme
): Promise<void> {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default;

  const palette = getInsightPdfPalette(theme);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  const bottomSafeY = pageHeight - 20;

  const paintedPages = new Set<number>();

  const paintCurrentPageBackground = () => {
    const pageNum = doc.getCurrentPageInfo().pageNumber;
    if (paintedPages.has(pageNum)) return;
    paintedPages.add(pageNum);
    doc.setFillColor(...palette.pageBg);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    // Filete superior de identidade visual
    doc.setFillColor(...palette.accent);
    doc.rect(0, 0, pageWidth, 2.2, 'F');
  };

  paintCurrentPageBackground();

  let cursorY = 12;

  const addThemedPage = () => {
    doc.addPage();
    paintCurrentPageBackground();
    cursorY = 16;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomSafeY) {
      addThemedPage();
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(subtitle ? 16 : 11);
    doc.setFillColor(...palette.accent);
    doc.roundedRect(marginX, cursorY - 3.2, 2.2, 5.2, 0.8, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...palette.inkPrimary);
    doc.text(cleanPdfText(title), marginX + 5, cursorY + 0.5);
    cursorY += 5.5;

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...palette.inkMuted);
      const subLines = doc.splitTextToSize(cleanPdfText(subtitle), contentWidth);
      doc.text(subLines, marginX, cursorY);
      cursorY += subLines.length * 4 + 2.5;
    } else {
      cursorY += 1.5;
    }
  };

  // =========================================================================
  // 1. CABEÇALHO EDITORIAL (CAPA SINCRONIZADA COM O TEMA ATUAL)
  // =========================================================================
  const hasStat = Boolean(insight.coverStatValue?.trim());
  const statBoxW = hasStat ? 48 : 0;
  const heroTextW = hasStat ? contentWidth - statBoxW - 14 : contentWidth - 12;

  const kickerText = cleanPdfText(
    insight.coverKicker ||
      `${INSIGHT_CATEGORY_META[insight.category]?.label || 'Boletim'} | ${INSIGHT_FORMAT_LABELS[insight.format] || 'Análise'}`
  ).toUpperCase();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(cleanPdfText(insight.title), heroTextW);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const subtitleLines = insight.subtitle
    ? doc.splitTextToSize(cleanPdfText(insight.subtitle), heroTextW)
    : [];

  const heroInnerH =
    11 + titleLines.length * 6.8 + (subtitleLines.length > 0 ? subtitleLines.length * 4.4 + 3 : 0) + 10;
  const heroH = Math.max(hasStat ? 44 : 34, heroInnerH);

  doc.setFillColor(...palette.heroBg);
  doc.setDrawColor(...palette.heroBorder);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX, cursorY, contentWidth, heroH, 3.5, 3.5, 'FD');

  // Faixa vertical esquerda de destaque na capa
  doc.setFillColor(...palette.accent);
  doc.roundedRect(marginX, cursorY, 2.8, heroH, 1.4, 1.4, 'F');

  // Kicker + Meta
  const metaRight = [
    insight.competenciaLabel ? cleanPdfText(insight.competenciaLabel) : '',
    formatDatePtBr(insight.publishedAt),
  ]
    .filter(Boolean)
    .join(' | ');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...palette.accentInk);
  doc.text(kickerText.slice(0, 62), marginX + 7, cursorY + 7.5);

  if (metaRight) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.inkMuted);
    doc.text(metaRight, marginX + contentWidth - 6, cursorY + 7.5, {
      align: 'right',
    });
  }

  // Título
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.setTextColor(...palette.inkPrimary);
  doc.text(titleLines, marginX + 7, cursorY + 15.5);

  // Subtítulo
  if (subtitleLines.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...palette.inkBody);
    doc.text(subtitleLines, marginX + 7, cursorY + 16.5 + titleLines.length * 6.6);
  }

  // Etiqueta inferior dentro da capa
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...palette.inkMuted);
  doc.text(
    `INSIGHTS & BOLETINS | ${INSIGHT_CATEGORY_META[insight.category]?.label.toUpperCase() || 'DADOS PÚBLICOS'} | MODO ${palette.isDark ? 'ESCURO' : 'CLARO'}`,
    marginX + 7,
    cursorY + heroH - 4.2
  );

  // Card de métrica destaque à direita (se existir)
  if (hasStat) {
    const boxX = marginX + contentWidth - statBoxW - 5;
    const boxY = cursorY + 11.5;
    const boxH = heroH - 18;
    doc.setFillColor(...palette.cardBg);
    doc.setDrawColor(...palette.heroBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(boxX, boxY, statBoxW, boxH, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...palette.accentInk);
    const statValLines = doc.splitTextToSize(
      cleanPdfText(insight.coverStatValue),
      statBoxW - 6
    );
    doc.text(statValLines, boxX + 3.5, boxY + 9.5);

    if (insight.coverStatLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...palette.inkMuted);
      const statLblLines = doc.splitTextToSize(
        cleanPdfText(insight.coverStatLabel),
        statBoxW - 6
      );
      doc.text(statLblLines, boxX + 3.5, boxY + 10.5 + statValLines.length * 5.2);
    }
  }

  cursorY += heroH + 6;

  // =========================================================================
  // 2. RESUMO EXECUTIVO (SE EXISTIR E NÃO DUPLICAR O SUBTÍTULO)
  // =========================================================================
  if (
    insight.summary?.trim() &&
    insight.summary.trim() !== insight.subtitle?.trim()
  ) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.2);
    const summaryLines = doc.splitTextToSize(
      cleanPdfText(insight.summary),
      contentWidth - 10
    );
    const boxH = summaryLines.length * 4.5 + 7;
    ensureSpace(boxH + 4);

    doc.setFillColor(...palette.cardBg);
    doc.setDrawColor(...palette.cardBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY, contentWidth, boxH, 2.5, 2.5, 'FD');

    doc.setFillColor(...palette.accent);
    doc.rect(marginX, cursorY + 2, 1.4, boxH - 4, 'F');

    doc.setTextColor(...palette.inkBody);
    doc.text(summaryLines, marginX + 5.5, cursorY + 5.6);
    cursorY += boxH + 6;
  }

  // =========================================================================
  // 3. PARÁGRAFOS EDITORIAIS
  // =========================================================================
  const paragraphs = (insight.bodyParagraphs || []).filter((p) => p.trim());
  if (paragraphs.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...palette.inkBody);

    for (const para of paragraphs) {
      const lines = doc.splitTextToSize(cleanPdfText(para), contentWidth);
      const blockH = lines.length * 4.9 + 3;
      ensureSpace(blockH);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(...palette.inkBody);
      doc.text(lines, marginX, cursorY);
      cursorY += blockH;
    }
    cursorY += 3;
  }

  // =========================================================================
  // 4. BLOCOS INTERATIVOS FORMATADOS VETORIALMENTE
  // =========================================================================
  for (const block of insight.blocks || []) {
    if (block.type === 'kpi_grid' && block.items.length > 0) {
      if (block.title) {
        drawSectionHeading(block.title);
      }

      const cols = block.items.length === 3 ? 3 : 2;
      const gap = 3.5;
      const cardW = (contentWidth - gap * (cols - 1)) / cols;
      const cardH = 22;

      for (let i = 0; i < block.items.length; i += cols) {
        ensureSpace(cardH + 4);
        const rowItems = block.items.slice(i, i + cols);
        rowItems.forEach((item, colIdx) => {
          const x = marginX + colIdx * (cardW + gap);
          doc.setFillColor(...palette.cardBg);
          doc.setDrawColor(...palette.cardBorder);
          doc.setLineWidth(0.25);
          doc.roundedRect(x, cursorY, cardW, cardH, 2.2, 2.2, 'FD');

          // Filete superior de cor
          doc.setFillColor(...palette.accent);
          doc.roundedRect(x, cursorY, cardW, 1.3, 0.8, 0.8, 'F');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.4);
          doc.setTextColor(...palette.inkMuted);
          doc.text(
            cleanPdfText(item.label).toUpperCase().slice(0, 38),
            x + 3.5,
            cursorY + 6.2
          );

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(12.5);
          doc.setTextColor(...palette.accentInk);
          doc.text(cleanPdfText(item.value).slice(0, 26), x + 3.5, cursorY + 13.2);

          if (item.helper) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.4);
            doc.setTextColor(...palette.inkMuted);
            doc.text(cleanPdfText(item.helper).slice(0, 44), x + 3.5, cursorY + 18.5);
          }
        });
        cursorY += cardH + 3.5;
      }
      cursorY += 3;
    } else if (block.type === 'chart' && block.data.length > 0) {
      drawSectionHeading(block.title, block.subtitle);

      const maxVal = Math.max(
        1,
        ...block.data.map((d) => (Number.isFinite(d.value) ? Math.abs(d.value) : 0))
      );
      const sumVal =
        block.chartType === 'pie'
          ? block.data.reduce(
              (acc, d) => acc + (Number.isFinite(d.value) ? Math.max(0, d.value) : 0),
              0
            )
          : 0;

      const rowH = 11.5;
      const boxPadding = 5;
      const estimatedH = block.data.length * rowH + boxPadding * 2;
      ensureSpace(Math.min(estimatedH + 4, 80));

      const cardStartY = cursorY;
      const willFitSingleCard = cursorY + estimatedH <= bottomSafeY;
      if (willFitSingleCard) {
        doc.setFillColor(...palette.cardBg);
        doc.setDrawColor(...palette.cardBorder);
        doc.setLineWidth(0.25);
        doc.roundedRect(marginX, cardStartY, contentWidth, estimatedH, 2.5, 2.5, 'FD');
      }

      cursorY += boxPadding;

      block.data.forEach((pt, idx) => {
        ensureSpace(rowH + 2);
        const innerX = marginX + 4.5;
        const innerW = contentWidth - 9;
        const valText = formatChartPdfValue(pt.value, block.unit);
        const pctSuffix =
          block.chartType === 'pie' && sumVal > 0
            ? ` (${formatPercent((pt.value / sumVal) * 100)})`
            : '';

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.4);
        doc.setTextColor(...palette.inkPrimary);
        doc.text(cleanPdfText(pt.label).slice(0, 52), innerX, cursorY + 2.8);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.4);
        doc.setTextColor(...palette.accentInk);
        doc.text(`${valText}${pctSuffix}`, innerX + innerW, cursorY + 2.8, {
          align: 'right',
        });

        // Trilha da barra
        const barY = cursorY + 4.6;
        const barH = 3.2;
        doc.setFillColor(...palette.trackBg);
        doc.roundedRect(innerX, barY, innerW, barH, 1.4, 1.4, 'F');

        // Preenchimento proporcional
        const ratio = Math.max(0.03, Math.min(1, Math.abs(pt.value) / maxVal));
        const fillW = Math.max(3, innerW * ratio);
        const barColor =
          palette.accentBarColors[idx % palette.accentBarColors.length];
        doc.setFillColor(...barColor);
        doc.roundedRect(innerX, barY, fillW, barH, 1.4, 1.4, 'F');

        cursorY += rowH;
      });

      cursorY += boxPadding + 4;
    } else if (block.type === 'flashcards' && block.cards.length > 0) {
      drawSectionHeading(
        block.title || 'Flashcards Educativos',
        `${block.cards.length} cartoes de perguntas e respostas baseados em dados publicos agregados`
      );

      block.cards.forEach((card, idx) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        const qLines = doc.splitTextToSize(cleanPdfText(card.front), contentWidth - 10);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        const aLines = doc.splitTextToSize(cleanPdfText(card.back), contentWidth - 10);

        const cardH = 12 + qLines.length * 4.5 + aLines.length * 4.2 + 5;
        ensureSpace(cardH + 3);

        doc.setFillColor(...palette.cardBg);
        doc.setDrawColor(...palette.cardBorder);
        doc.setLineWidth(0.25);
        doc.roundedRect(marginX, cursorY, contentWidth, cardH, 2.4, 2.4, 'FD');

        // Tag pill
        const tagLabel = cleanPdfText(
          card.tag ? `CARTAO ${idx + 1} | ${card.tag}` : `CARTAO ${idx + 1}`
        ).toUpperCase();
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...palette.accentInk);
        doc.text(tagLabel, marginX + 4.5, cursorY + 5.5);

        // Pergunta
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...palette.inkPrimary);
        doc.text(qLines, marginX + 4.5, cursorY + 10.5);

        // Divisor sutil
        const divY = cursorY + 11.2 + qLines.length * 4.5;
        doc.setDrawColor(...palette.cardBorder);
        doc.setLineWidth(0.2);
        doc.line(marginX + 4.5, divY, marginX + contentWidth - 4.5, divY);

        // Resposta
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...palette.inkBody);
        doc.text(aLines, marginX + 4.5, divY + 4.5);

        cursorY += cardH + 3.5;
      });
      cursorY += 2;
    } else if (
      block.type === 'comparison_table' &&
      block.columns.length > 0 &&
      block.rows.length > 0
    ) {
      drawSectionHeading(block.title);

      autoTable(doc, {
        startY: cursorY,
        margin: { left: marginX, right: marginX, bottom: 22 },
        head: [block.columns.map((c) => cleanPdfText(c))],
        body: block.rows.map((r) => r.map((cell) => cleanPdfText(cell))),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.3,
          cellPadding: 2.8,
          textColor: palette.inkBody,
          fillColor: palette.cardBg,
          lineColor: palette.tableLine,
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: palette.tableHeadBg,
          textColor: palette.tableHeadText,
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: palette.cardAltBg,
        },
        willDrawPage: () => {
          paintCurrentPageBackground();
        },
      });

      const lastY =
        (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
          ?.finalY ?? cursorY + 24;
      cursorY = lastY + 7;
    } else if (block.type === 'callout' && block.text?.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      const bodyLines = doc.splitTextToSize(
        cleanPdfText(block.text),
        contentWidth - 11
      );
      const boxH = 10 + bodyLines.length * 4.3 + 3.5;
      ensureSpace(boxH + 4);

      doc.setFillColor(...palette.accentSoft);
      doc.setDrawColor(...palette.heroBorder);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, cursorY, contentWidth, boxH, 2.4, 2.4, 'FD');

      doc.setFillColor(...palette.accent);
      doc.roundedRect(marginX, cursorY, 2.4, boxH, 1.2, 1.2, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...palette.inkPrimary);
      doc.text(cleanPdfText(block.title || 'Nota Metodologica'), marginX + 6, cursorY + 6.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.6);
      doc.setTextColor(...palette.inkBody);
      doc.text(bodyLines, marginX + 6, cursorY + 11.2);

      cursorY += boxH + 6;
    }
  }

  // =========================================================================
  // 5. BLOCO FINAL DE FONTE E CONFORMIDADE LEGAL
  // =========================================================================
  const legalText = cleanPdfText(
    insight.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const legalLines = doc.splitTextToSize(legalText, contentWidth - 8);
  const legalBoxH = legalLines.length * 3.8 + 8;
  ensureSpace(legalBoxH + 4);

  doc.setFillColor(...palette.cardBg);
  doc.setDrawColor(...palette.cardBorder);
  doc.setLineWidth(0.2);
  doc.roundedRect(marginX, cursorY, contentWidth, legalBoxH, 2, 2, 'FD');
  doc.setTextColor(...palette.inkMuted);
  doc.text(legalLines, marginX + 4, cursorY + 5.2);

  // =========================================================================
  // 6. RODAPÉ PADRONIZADO EM TODAS AS PÁGINAS
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...palette.footerRule);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13.5, pageWidth - marginX, pageHeight - 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...palette.inkMuted);
    doc.text(
      'Transparencia Rodrigues Alves (AC) | Insights & Boletins sobre Dados Publicos Agregados (LAI 12.527/2011)',
      marginX,
      pageHeight - 8.5
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.accentInk);
    doc.text(`Pagina ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const safeSlug = (insight.slug || 'boletim-rodrigues-alves')
    .replace(/[^a-z0-9-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  const modeSuffix = palette.isDark ? 'escuro' : 'claro';
  doc.save(`insight-${safeSlug}-${modeSuffix}.pdf`);
}
