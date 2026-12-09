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
  isDarkTheme: boolean;
  /** Cor do cabeçalho editorial (faixa superior da capa) */
  heroBg: RGB;
  heroBorder?: RGB;
  heroEyebrow: RGB;
  heroTitle: RGB;
  heroSubtitle: RGB;
  heroMeta: RGB;
  heroStatBg: RGB;
  heroStatBorder: RGB;
  heroStatValue: RGB;
  heroStatLabel: RGB;
  /** Identidade visual sobre papel branco (#FFFFFF) */
  accent: RGB;
  accentDark: RGB;
  accentSoftBg: RGB;
  accentBarColors: RGB[];
  cardBg: RGB;
  cardAltBg: RGB;
  cardBorder: RGB;
  trackBg: RGB;
  inkPrimary: RGB;
  inkBody: RGB;
  inkMuted: RGB;
  tableHeadBg: RGB;
  tableHeadText: RGB;
  tableLine: RGB;
  dividerRule: RGB;
}

const DARK_EMERALD_INSIGHT_PALETTE: InsightPdfPalette = {
  isDarkTheme: true,
  heroBg: [18, 38, 32], // #122620 Verde Esmeralda Profundo
  heroEyebrow: [176, 224, 199], // #B0E0C7
  heroTitle: [255, 255, 255],
  heroSubtitle: [216, 235, 226],
  heroMeta: [176, 224, 199],
  heroStatBg: [27, 56, 47], // #1B382F
  heroStatBorder: [126, 193, 149], // #7EC195
  heroStatValue: [176, 224, 199],
  heroStatLabel: [216, 235, 226],
  accent: [126, 193, 149], // #7EC195
  accentDark: [25, 76, 57], // #194C39 (alto contraste sobre papel branco)
  accentSoftBg: [244, 249, 246], // #F4F9F6
  accentBarColors: [
    [18, 38, 32],
    [47, 111, 87],
    [72, 142, 112],
    [105, 176, 138],
    [126, 193, 149],
  ],
  cardBg: [255, 255, 255],
  cardAltBg: [246, 250, 248], // #F6FAF8
  cardBorder: [214, 232, 224], // #D6E8E0
  trackBg: [236, 244, 240], // #ECF4F0
  inkPrimary: [18, 38, 32], // #122620
  inkBody: [44, 62, 56], // #2C3E38
  inkMuted: [92, 115, 107], // #5C736B
  tableHeadBg: [18, 38, 32], // #122620
  tableHeadText: [255, 255, 255],
  tableLine: [214, 232, 224],
  dividerRule: [208, 226, 218],
};

const LIGHT_ORANGE_INSIGHT_PALETTE: InsightPdfPalette = {
  isDarkTheme: false,
  heroBg: [255, 247, 237], // #FFF7ED
  heroBorder: [253, 186, 116], // #FDBA74
  heroEyebrow: [194, 65, 12], // #C2410C
  heroTitle: [24, 20, 17], // #181411
  heroSubtitle: [78, 69, 62], // #4E453E
  heroMeta: [120, 108, 98],
  heroStatBg: [255, 255, 255],
  heroStatBorder: [253, 186, 116],
  heroStatValue: [234, 88, 12], // #EA580C
  heroStatLabel: [107, 99, 92],
  accent: [234, 88, 12], // #EA580C
  accentDark: [194, 65, 12], // #C2410C
  accentSoftBg: [255, 248, 240], // #FFF8F0
  accentBarColors: [
    [234, 88, 12],
    [249, 115, 22],
    [194, 65, 12],
    [251, 146, 60],
    [154, 52, 18],
  ],
  cardBg: [255, 255, 255],
  cardAltBg: [255, 250, 245], // #FFFAF5
  cardBorder: [242, 223, 204], // #F2DFCC
  trackBg: [247, 237, 227], // #F7EDE3
  inkPrimary: [24, 20, 17], // #181411
  inkBody: [58, 50, 44], // #3A322C
  inkMuted: [110, 101, 93], // #6E655D
  tableHeadBg: [234, 88, 12], // #EA580C
  tableHeadText: [255, 255, 255],
  tableLine: [245, 222, 199],
  dividerRule: [242, 214, 186],
};

function getInsightPdfPalette(theme: PlatformTheme): InsightPdfPalette {
  return theme === 'light-orange'
    ? LIGHT_ORANGE_INSIGHT_PALETTE
    : DARK_EMERALD_INSIGHT_PALETTE;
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
  const target = iso ? new Date(iso) : new Date();
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(target);
  } catch {
    return '';
  }
}

function looksNumericCell(cell: string): boolean {
  const t = cell.trim();
  return /^(R\$\s*)?[-+]?[\d.,]+%?$/.test(t);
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
 * Gera um PDF editorial vetorial em papel branco (pronto para impressão e econômico em tinta),
 * aplicando a paleta do tema ativo (Esmeralda ou Branco & Laranja) nos cabeçalhos, gráficos,
 * tabelas e destaques, com proporções executivas compactas.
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
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182mm
  const bottomSafeY = pageHeight - 17;

  const drawTopAccentBar = () => {
    doc.setFillColor(...palette.accent);
    doc.rect(0, 0, pageWidth, 1.4, 'F');
  };

  drawTopAccentBar();
  let cursorY = 10;

  const addCleanPage = () => {
    doc.addPage();
    drawTopAccentBar();
    cursorY = 13;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomSafeY) {
      addCleanPage();
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(subtitle ? 12 : 8.5);
    doc.setFillColor(...palette.accent);
    doc.roundedRect(marginX, cursorY - 2.6, 1.8, 4.0, 0.5, 0.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.3);
    doc.setTextColor(...palette.inkPrimary);
    doc.text(cleanPdfText(title), marginX + 4, cursorY + 0.4);
    cursorY += 4.2;

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...palette.inkMuted);
      const subLines = doc.splitTextToSize(cleanPdfText(subtitle), contentWidth);
      doc.text(subLines, marginX, cursorY);
      cursorY += subLines.length * 3.2 + 2.0;
    } else {
      cursorY += 1.2;
    }
  };

  // =========================================================================
  // 1. CABEÇALHO EDITORIAL COMPACTO (SOBRE PAPEL BRANCO)
  // =========================================================================
  const hasStat = Boolean(insight.coverStatValue?.trim());
  const statBoxW = hasStat ? 38 : 0;
  const heroTextX = marginX + (palette.heroBorder ? 5.5 : 4.5);
  const heroTextW = hasStat
    ? contentWidth - statBoxW - 14
    : contentWidth - 10;

  const kickerText = cleanPdfText(
    insight.coverKicker ||
      `${INSIGHT_CATEGORY_META[insight.category]?.label || 'Boletim'} | ${
        INSIGHT_FORMAT_LABELS[insight.format] || 'Análise'
      }`
  ).toUpperCase();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  const titleLines = doc.splitTextToSize(cleanPdfText(insight.title), heroTextW);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.9);
  const subtitleLines = insight.subtitle
    ? doc.splitTextToSize(cleanPdfText(insight.subtitle), heroTextW)
    : [];

  const textBlockH =
    8.5 +
    titleLines.length * 5.0 +
    (subtitleLines.length > 0 ? subtitleLines.length * 3.5 + 1.8 : 0) +
    6.2;
  const heroH = Math.max(hasStat ? 26 : 22, textBlockH);

  // Fundo do cabeçalho editorial (único bloco colorido destacado na página)
  doc.setFillColor(...palette.heroBg);
  if (palette.heroBorder) {
    doc.setDrawColor(...palette.heroBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, cursorY, contentWidth, heroH, 2.2, 2.2, 'FD');
    doc.setFillColor(...palette.accent);
    doc.rect(marginX, cursorY, 2.2, heroH, 'F');
  } else {
    doc.roundedRect(marginX, cursorY, contentWidth, heroH, 2.2, 2.2, 'F');
  }

  // Filete inferior de identidade na base do cabeçalho
  doc.setFillColor(...palette.accent);
  doc.rect(marginX, cursorY + heroH - 1.1, contentWidth, 1.1, 'F');

  // Eyebrow + Meta à direita
  const metaRight = [
    insight.competenciaLabel ? cleanPdfText(insight.competenciaLabel) : '',
    formatDatePtBr(insight.publishedAt),
  ]
    .filter(Boolean)
    .join(' | ');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...palette.heroEyebrow);
  doc.text(kickerText.slice(0, 66), heroTextX, cursorY + 5.4);

  if (metaRight) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.heroMeta);
    doc.text(metaRight, marginX + contentWidth - 4.5, cursorY + 5.4, {
      align: 'right',
    });
  }

  // Título
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(...palette.heroTitle);
  doc.text(titleLines, heroTextX, cursorY + 10.8);

  // Subtítulo
  if (subtitleLines.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(...palette.heroSubtitle);
    doc.text(
      subtitleLines,
      heroTextX,
      cursorY + 11.4 + titleLines.length * 4.9
    );
  }

  // Etiqueta discreta no rodapé do cabeçalho
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.3);
  doc.setTextColor(...palette.heroMeta);
  doc.text(
    `INSIGHTS & BOLETINS | ${
      INSIGHT_CATEGORY_META[insight.category]?.label.toUpperCase() ||
      'DADOS PÚBLICOS'
    } | RODRIGUES ALVES (AC)`,
    heroTextX,
    cursorY + heroH - 3.2
  );

  // Caixa lateral de destaque numérico (se houver)
  if (hasStat) {
    const boxX = marginX + contentWidth - statBoxW - 4.2;
    const boxY = cursorY + 7.8;
    const boxH = Math.max(14, heroH - 12);

    doc.setFillColor(...palette.heroStatBg);
    doc.setDrawColor(...palette.heroStatBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(boxX, boxY, statBoxW, boxH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...palette.heroStatValue);
    const valLines = doc.splitTextToSize(
      cleanPdfText(insight.coverStatValue),
      statBoxW - 4.5
    );
    doc.text(valLines, boxX + 2.5, boxY + 5.8);

    if (insight.coverStatLabel) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...palette.heroStatLabel);
      const lblLines = doc.splitTextToSize(
        cleanPdfText(insight.coverStatLabel),
        statBoxW - 4.5
      );
      doc.text(lblLines, boxX + 2.5, boxY + 6.4 + valLines.length * 4.0);
    }
  }

  cursorY += heroH + 4.5;

  // =========================================================================
  // 2. RESUMO EXECUTIVO COMPACTO
  // =========================================================================
  if (
    insight.summary?.trim() &&
    insight.summary.trim() !== insight.subtitle?.trim()
  ) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.9);
    const summaryLines = doc.splitTextToSize(
      cleanPdfText(insight.summary),
      contentWidth - 8
    );
    const boxH = summaryLines.length * 3.6 + 4.8;
    ensureSpace(boxH + 3);

    doc.setFillColor(...palette.accentSoftBg);
    doc.setDrawColor(...palette.cardBorder);
    doc.setLineWidth(0.22);
    doc.roundedRect(marginX, cursorY, contentWidth, boxH, 1.8, 1.8, 'FD');

    doc.setFillColor(...palette.accent);
    doc.rect(marginX, cursorY + 1.2, 1.2, boxH - 2.4, 'F');

    doc.setTextColor(...palette.inkBody);
    doc.text(summaryLines, marginX + 4.2, cursorY + 4.0);
    cursorY += boxH + 4.5;
  }

  // =========================================================================
  // 3. PARÁGRAFOS EDITORIAIS (ESCALA EXECUTIVA 8.5pt)
  // =========================================================================
  const paragraphs = (insight.bodyParagraphs || []).filter((p) => p.trim());
  if (paragraphs.length > 0) {
    for (const para of paragraphs) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const lines = doc.splitTextToSize(cleanPdfText(para), contentWidth);
      const blockH = lines.length * 3.85 + 2.3;
      ensureSpace(blockH);
      doc.setTextColor(...palette.inkBody);
      doc.text(lines, marginX, cursorY);
      cursorY += blockH;
    }
    cursorY += 2.2;
  }

  // =========================================================================
  // 4. BLOCOS ESTRUTURADOS (ESCALA COMPACTA E PROPORCIONAL)
  // =========================================================================
  for (const block of insight.blocks || []) {
    // 4A. GRADE DE KPIs (até 4 cartões lado a lado na mesma linha)
    if (block.type === 'kpi_grid' && block.items.length > 0) {
      if (block.title) {
        drawSectionHeading(block.title);
      }

      const cols = Math.min(4, Math.max(2, block.items.length));
      const gap = 2.6;
      const cardW = (contentWidth - gap * (cols - 1)) / cols;
      const cardH = 15.2;

      for (let i = 0; i < block.items.length; i += cols) {
        ensureSpace(cardH + 3);
        const rowItems = block.items.slice(i, i + cols);
        rowItems.forEach((item, colIdx) => {
          const x = marginX + colIdx * (cardW + gap);
          doc.setFillColor(...palette.cardBg);
          doc.setDrawColor(...palette.cardBorder);
          doc.setLineWidth(0.22);
          doc.roundedRect(x, cursorY, cardW, cardH, 1.6, 1.6, 'FD');

          // Filete superior de destaque
          doc.setFillColor(...palette.accent);
          doc.roundedRect(x, cursorY, cardW, 1.0, 0.5, 0.5, 'F');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.3);
          doc.setTextColor(...palette.inkMuted);
          doc.text(
            cleanPdfText(item.label).toUpperCase().slice(0, 28),
            x + 2.5,
            cursorY + 4.4
          );

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.5);
          doc.setTextColor(...palette.accentDark);
          doc.text(
            cleanPdfText(item.value).slice(0, 22),
            x + 2.5,
            cursorY + 9.4
          );

          if (item.helper) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.3);
            doc.setTextColor(...palette.inkMuted);
            doc.text(
              cleanPdfText(item.helper).slice(0, 32),
              x + 2.5,
              cursorY + 13.1
            );
          }
        });
        cursorY += cardH + 2.6;
      }
      cursorY += 2.2;
    }

    // 4B. GRÁFICO VETORIAL INLINE COMPACTO (Rótulo | Barra | Valor em 1 linha)
    else if (block.type === 'chart' && block.data.length > 0) {
      drawSectionHeading(block.title, block.subtitle);

      const maxVal = Math.max(
        1,
        ...block.data.map((d) =>
          Number.isFinite(d.value) ? Math.abs(d.value) : 0
        )
      );
      const sumVal =
        block.chartType === 'pie'
          ? block.data.reduce(
              (acc, d) =>
                acc + (Number.isFinite(d.value) ? Math.max(0, d.value) : 0),
              0
            )
          : 0;

      const rowH = 6.2;
      const padY = 3.2;
      const boxH = block.data.length * rowH + padY * 2;
      ensureSpace(Math.min(boxH + 3, 70));

      const fitsInSingleBox = cursorY + boxH <= bottomSafeY;
      if (fitsInSingleBox) {
        doc.setFillColor(...palette.cardBg);
        doc.setDrawColor(...palette.cardBorder);
        doc.setLineWidth(0.22);
        doc.roundedRect(marginX, cursorY, contentWidth, boxH, 1.8, 1.8, 'FD');
      }

      cursorY += padY;

      const innerX = marginX + 3.5;
      const innerW = contentWidth - 7;
      const labelW = 54;
      const valueW = block.chartType === 'pie' ? 38 : 30;
      const barGap = 3.5;
      const barX = innerX + labelW + barGap;
      const barW = innerW - labelW - valueW - barGap * 2;

      block.data.forEach((pt, idx) => {
        ensureSpace(rowH + 1.5);
        const midY = cursorY + 3.6;

        // Rótulo à esquerda
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(...palette.inkPrimary);
        const rawLbl = cleanPdfText(pt.label);
        const shortLbl = rawLbl.length > 34 ? `${rawLbl.slice(0, 32)}...` : rawLbl;
        doc.text(shortLbl, innerX, midY);

        // Trilha da barra ao centro
        const barH = 2.2;
        const barY = midY - 1.9;
        doc.setFillColor(...palette.trackBg);
        doc.roundedRect(barX, barY, barW, barH, 0.9, 0.9, 'F');

        // Barra proporcional
        const ratio = Math.max(0.025, Math.min(1, Math.abs(pt.value) / maxVal));
        const fillW = Math.max(2, barW * ratio);
        const barColor =
          palette.accentBarColors[idx % palette.accentBarColors.length];
        doc.setFillColor(...barColor);
        doc.roundedRect(barX, barY, fillW, barH, 0.9, 0.9, 'F');

        // Valor formatado à direita
        const valText = formatChartPdfValue(pt.value, block.unit);
        const pctSuffix =
          block.chartType === 'pie' && sumVal > 0
            ? ` (${formatPercent((pt.value / sumVal) * 100)})`
            : '';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...palette.accentDark);
        doc.text(`${valText}${pctSuffix}`, innerX + innerW, midY, {
          align: 'right',
        });

        cursorY += rowH;
      });

      cursorY += padY + 3.2;
    }

    // 4C. FLASHCARDS EM GRADE COMPACTA DE 2 COLUNAS
    else if (block.type === 'flashcards' && block.cards.length > 0) {
      drawSectionHeading(
        block.title || 'Flashcards Educativos',
        `${block.cards.length} cartoes de perguntas e respostas sobre dados publicos agregados`
      );

      const cols = block.cards.length === 1 ? 1 : 2;
      const gap = 3.0;
      const cardW = (contentWidth - gap * (cols - 1)) / cols;
      const textW = cardW - 6;

      for (let i = 0; i < block.cards.length; i += cols) {
        const pair = block.cards.slice(i, i + cols);

        const prepared = pair.map((card, offset) => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          const qLines = doc.splitTextToSize(cleanPdfText(card.front), textW);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.3);
          const aLines = doc.splitTextToSize(cleanPdfText(card.back), textW);

          const height =
            8.2 + qLines.length * 3.5 + aLines.length * 3.35 + 3.8;
          return {
            index: i + offset,
            tag: card.tag,
            qLines,
            aLines,
            height,
          };
        });

        const rowCardH = Math.max(...prepared.map((p) => p.height));
        ensureSpace(rowCardH + 3);

        prepared.forEach((item, colIdx) => {
          const x = marginX + colIdx * (cardW + gap);
          doc.setFillColor(...palette.cardBg);
          doc.setDrawColor(...palette.cardBorder);
          doc.setLineWidth(0.22);
          doc.roundedRect(x, cursorY, cardW, rowCardH, 1.8, 1.8, 'FD');

          // Pequena barra superior de destaque
          doc.setFillColor(...palette.accent);
          doc.roundedRect(x, cursorY, cardW, 0.9, 0.4, 0.4, 'F');

          // Tag + número
          const tagLabel = cleanPdfText(
            item.tag
              ? `#${item.index + 1} | ${item.tag}`
              : `CARTAO #${item.index + 1}`
          ).toUpperCase();
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.2);
          doc.setTextColor(...palette.accentDark);
          doc.text(tagLabel.slice(0, 36), x + 3, cursorY + 4.4);

          // Pergunta
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          doc.setTextColor(...palette.inkPrimary);
          doc.text(item.qLines, x + 3, cursorY + 8.0);

          // Divisor fino
          const divY = cursorY + 8.5 + item.qLines.length * 3.5;
          doc.setDrawColor(...palette.cardBorder);
          doc.setLineWidth(0.18);
          doc.line(x + 3, divY, x + cardW - 3, divY);

          // Resposta
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.3);
          doc.setTextColor(...palette.inkBody);
          doc.text(item.aLines, x + 3, divY + 3.4);
        });

        cursorY += rowCardH + 2.8;
      }
      cursorY += 2.0;
    }

    // 4D. TABELA COMPARATIVA COMPACTA (ALINHADA COM EXPORTERS.TS)
    else if (
      block.type === 'comparison_table' &&
      block.columns.length > 0 &&
      block.rows.length > 0
    ) {
      drawSectionHeading(block.title);

      const columnStyles: Record<number, { halign: 'left' | 'right' }> = {};
      block.columns.forEach((_, cIdx) => {
        if (cIdx === 0) {
          columnStyles[cIdx] = { halign: 'left' };
        } else {
          const sampleCell = block.rows[0]?.[cIdx] ?? '';
          columnStyles[cIdx] = {
            halign: looksNumericCell(sampleCell) ? 'right' : 'left',
          };
        }
      });

      autoTable(doc, {
        startY: cursorY,
        margin: { left: marginX, right: marginX, bottom: 18 },
        head: [block.columns.map((c) => cleanPdfText(c))],
        body: block.rows.map((r) => r.map((cell) => cleanPdfText(cell))),
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 7.4,
          cellPadding: 1.9,
          textColor: palette.inkBody,
          fillColor: palette.cardBg,
          lineColor: palette.tableLine,
          lineWidth: 0.18,
        },
        headStyles: {
          fillColor: palette.tableHeadBg,
          textColor: palette.tableHeadText,
          fontStyle: 'bold',
          fontSize: 7.3,
        },
        alternateRowStyles: {
          fillColor: palette.cardAltBg,
        },
        columnStyles,
        didDrawPage: () => {
          drawTopAccentBar();
        },
      });

      const lastY =
        (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
          ?.finalY ?? cursorY + 20;
      cursorY = lastY + 5.0;
    }

    // 4E. CALLOUT / NOTA METODOLÓGICA COMPACTA
    else if (block.type === 'callout' && block.text?.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      const bodyLines = doc.splitTextToSize(
        cleanPdfText(block.text),
        contentWidth - 9
      );
      const boxH = 7.2 + bodyLines.length * 3.45 + 2.6;
      ensureSpace(boxH + 3);

      doc.setFillColor(...palette.accentSoftBg);
      doc.setDrawColor(...palette.cardBorder);
      doc.setLineWidth(0.22);
      doc.roundedRect(marginX, cursorY, contentWidth, boxH, 1.8, 1.8, 'FD');

      doc.setFillColor(...palette.accent);
      doc.roundedRect(marginX, cursorY, 1.8, boxH, 0.9, 0.9, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.0);
      doc.setTextColor(...palette.inkPrimary);
      doc.text(
        cleanPdfText(block.title || 'Nota Metodologica'),
        marginX + 4.8,
        cursorY + 4.7
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...palette.inkBody);
      doc.text(bodyLines, marginX + 4.8, cursorY + 8.6);

      cursorY += boxH + 4.2;
    }
  }

  // =========================================================================
  // 5. NOTA DE FONTE E CONFORMIDADE LEGAL
  // =========================================================================
  const legalText = cleanPdfText(
    insight.sourceNote || DEFAULT_INSIGHT_SOURCE_NOTE
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.9);
  const legalLines = doc.splitTextToSize(legalText, contentWidth - 6);
  const legalBoxH = legalLines.length * 3.1 + 5.0;
  ensureSpace(legalBoxH + 3);

  doc.setFillColor(...palette.cardAltBg);
  doc.setDrawColor(...palette.cardBorder);
  doc.setLineWidth(0.18);
  doc.roundedRect(marginX, cursorY, contentWidth, legalBoxH, 1.5, 1.5, 'FD');
  doc.setTextColor(...palette.inkMuted);
  doc.text(legalLines, marginX + 3, cursorY + 3.8);

  // =========================================================================
  // 6. RODAPÉ PADRONIZADO EM TODAS AS PÁGINAS
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...palette.dividerRule);
    doc.setLineWidth(0.22);
    doc.line(marginX, pageHeight - 11.5, pageWidth - marginX, pageHeight - 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    doc.setTextColor(...palette.inkMuted);
    doc.text(
      'Transparencia Rodrigues Alves (AC) | Insights & Boletins sobre Dados Publicos Agregados (LAI 12.527/2011)',
      marginX,
      pageHeight - 7.3
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.accentDark);
    doc.text(
      `Pagina ${p} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 7.3,
      { align: 'right' }
    );
  }

  const safeSlug = (insight.slug || 'boletim-rodrigues-alves')
    .replace(/[^a-z0-9-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  const modeSuffix = palette.isDarkTheme ? 'esmeralda' : 'laranja';
  doc.save(`insight-${safeSlug}-${modeSuffix}.pdf`);
}
