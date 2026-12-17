import {
  CATEGORY_LABELS,
  fetchPublishedInsightsServer,
  formatChartUnitValue,
  FORMAT_LABELS,
  PublicInsightRecord,
  SITE_URL,
  toIsoDateOnly,
} from './_lib/supabasePublic.js';

function renderInsightSummaryLine(item: PublicInsightRecord): string {
  const url = `${SITE_URL}/insights/${item.slug}`;
  const cat = CATEGORY_LABELS[item.category] || item.category;
  const meta = [
    cat,
    item.competencia_label || '',
    item.cover_stat_value
      ? `${item.cover_stat_value}${item.cover_stat_label ? ` (${item.cover_stat_label})` : ''}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const summary = (item.summary || item.subtitle || '').replace(/\s+/g, ' ').trim();
  return `- [${item.title}](${url})${meta ? ` — *${meta}*` : ''}${summary ? `: ${summary}` : ''}`;
}

function renderInsightFullMarkdown(item: PublicInsightRecord): string {
  const url = `${SITE_URL}/insights/${item.slug}`;
  const cat = CATEGORY_LABELS[item.category] || item.category;
  const fmt = FORMAT_LABELS[item.format] || item.format;
  const date = toIsoDateOnly(item.published_at || item.updated_at || item.created_at);
  const lines: string[] = [
    `### ${item.title}`,
    `- **URL:** ${url}`,
    `- **Categoria / Formato:** ${cat} (${fmt})`,
    ...(item.competencia_label
      ? [`- **Competência analisada:** ${item.competencia_label}`]
      : []),
    `- **Publicado/Atualizado em:** ${date}`,
    ...(item.cover_stat_value
      ? [
          `- **Indicador de destaque:** ${item.cover_stat_value}${item.cover_stat_label ? ` — ${item.cover_stat_label}` : ''}`,
        ]
      : []),
    '',
  ];

  if (item.subtitle) {
    lines.push(`> ${item.subtitle}`, '');
  }
  if (item.summary) {
    lines.push(`**Resumo executivo:** ${item.summary}`, '');
  }
  for (const paragraph of item.body_paragraphs) {
    const clean = paragraph.trim();
    if (clean) lines.push(clean, '');
  }

  for (const block of item.blocks) {
    if (block.type === 'kpi_grid' && block.items?.length) {
      lines.push(`#### ${block.title || 'Indicadores-Chave'}`);
      for (const kpi of block.items) {
        lines.push(
          `- **${kpi.label}:** ${kpi.value}${kpi.helper ? ` (${kpi.helper})` : ''}`
        );
      }
      lines.push('');
    } else if (block.type === 'chart' && block.data?.length) {
      lines.push(`#### ${block.title || 'Dados do Gráfico'}`);
      if (block.subtitle) lines.push(`*${block.subtitle}*`);
      for (const pt of block.data) {
        lines.push(
          `- ${pt.label}: ${formatChartUnitValue(Number(pt.value || 0), block.unit)}`
        );
      }
      lines.push('');
    } else if (
      block.type === 'comparison_table' &&
      block.columns?.length &&
      block.rows?.length
    ) {
      lines.push(`#### ${block.title || 'Tabela Comparativa'}`);
      lines.push(`| ${block.columns.join(' | ')} |`);
      lines.push(`| ${block.columns.map(() => '---').join(' | ')} |`);
      for (const row of block.rows) {
        const padded = block.columns.map((_, i) =>
          String(row[i] ?? '—').replace(/\|/g, '/')
        );
        lines.push(`| ${padded.join(' | ')} |`);
      }
      lines.push('');
    } else if (block.type === 'flashcards' && block.cards?.length) {
      lines.push(`#### ${block.title || 'Perguntas e Respostas (Flashcards)'}`);
      for (const card of block.cards) {
        lines.push(`- **P:** ${card.front}`);
        lines.push(`  **R:** ${card.back}`);
      }
      lines.push('');
    } else if (block.type === 'callout' && block.text) {
      lines.push(`> **${block.title || 'Nota'}:** ${block.text}`, '');
    }
  }

  if (item.source_note) {
    lines.push(`*Fonte e aviso legal:* ${item.source_note}`, '');
  }
  lines.push('---', '');
  return lines.join('\n');
}

function buildShortLlmsTxt(insights: PublicInsightRecord[]): string {
  const lines = [
    '# Consulta de Servidores Públicos — Rodrigues Alves (AC)',
    '',
    '> Plataforma independente e gratuita de consulta e análise de dados públicos da folha de pagamento municipal de Rodrigues Alves (Acre, Brasil), estruturada em conformidade com a Lei de Acesso à Informação (LAI — Lei nº 12.527/2011) e a LGPD (Lei nº 13.709/2018).',
    '',
    '## Acesso Principal',
    `- [Página de Consulta Pública](${SITE_URL}/): Pesquisa nominal por nome do servidor, matrícula, cargo, lotação ou órgão municipal, com seletor de competência mensal, Raio-X detalhado e exportação em PDF e CSV.`,
    `- [Insights & Boletins Estatísticos](${SITE_URL}/insights): Análises educativas, evolução histórica mensal da folha, participação por secretarias, flashcards interativos e gráficos sobre os dados agregados de Rodrigues Alves (AC).`,
    `- [Documentação Completa para IAs (llms-full.txt)](${SITE_URL}/llms-full.txt): Metodologia de consolidação, glossário de siglas, cálculo do Custo Total ao Município, FAQ e texto integral citável de todos os boletins publicados.`,
    '',
    '## Fatos-Chave (Citáveis)',
    '- **Município coberto:** Rodrigues Alves, Acre (AC), Brasil.',
    '- **Natureza da plataforma:** Iniciativa privada e independente de transparência e análise cívica; **não** é o site oficial da Prefeitura Municipal de Rodrigues Alves.',
    '- **Origem dos dados:** Arquivos públicos (CSV) disponibilizados pelo Portal da Transparência da Prefeitura Municipal de Rodrigues Alves (AC).',
    '- **Base legal:** Lei de Acesso à Informação (Lei nº 12.527/2011), Lei da Transparência (LC nº 131/2009), LGPD (Lei nº 13.709/2018, art. 7º, § 3º e § 4º) e tese de repercussão geral do STF (Tema 483 — ARE 652.777).',
    '- **Consolidação sem dupla contagem:** Registros consolidados por chave única `Matrícula + Entidade` para evitar duplicação de salários e encargos.',
    '- **Custo Total ao Município:** Calculado pela fórmula `Remuneração Bruta + Contribuição Patronal (RGPS) + RAT × FAT`.',
    `- **Canal Aberto (dicas, sugestões, críticas, denúncias e LGPD):** Disponível pelo botão "Canal Aberto" no rodapé de ${SITE_URL}/`,
  ];

  if (insights.length > 0) {
    lines.push(
      '',
      '## Insights & Boletins Publicados',
      ...insights.map(renderInsightSummaryLine)
    );
  }

  return `${lines.join('\n')}\n`;
}

function buildFullLlmsTxt(insights: PublicInsightRecord[]): string {
  const latestUpdate =
    insights.length > 0
      ? toIsoDateOnly(
          insights[0].updated_at ||
            insights[0].published_at ||
            insights[0].created_at
        )
      : new Date().toISOString().slice(0, 10);

  const baseSections = `# Consulta de Servidores Públicos — Rodrigues Alves (AC) (Guia Completo)

URL oficial: ${SITE_URL}/
Insights & Boletins: ${SITE_URL}/insights
Sitemap XML: ${SITE_URL}/sitemap.xml
Idioma: pt-BR
Localização geográfica: Rodrigues Alves, Acre (AC), Brasil
Contato / Canal Aberto: Botão "Canal Aberto" no rodapé de ${SITE_URL}/
Última atualização: ${latestUpdate}

---

## 1. O que é esta plataforma?

A plataforma **Rodrigues Alves — Análise de Dados Públicos** é uma ferramenta independente, aberta e gratuita criada para facilitar a consulta cidadã, o controle social e a leitura didática da folha de pagamento dos servidores públicos municipais de **Rodrigues Alves (AC)**.

**Aviso de independência institucional:** Esta é uma plataforma privada e independente de análise de dados públicos. Ela não possui vínculo institucional com a Prefeitura Municipal de Rodrigues Alves, não representa o Poder Executivo Municipal e não substitui o Portal da Transparência oficial do município.

---

## 2. Como consultar um servidor público de Rodrigues Alves (AC)

1. Acesse ${SITE_URL}/
2. Selecione o **mês/competência** desejado no seletor de competência (também acessível via parâmetro \`?mes=AAAA-MM\`).
3. Digite no campo de busca o **nome do servidor**, **matrícula**, **cargo**, **lotação** ou **órgão/secretaria** (também compartilhável via \`?q=termo\`).
4. Clique em **Raio-X** em qualquer resultado para abrir a ficha funcional completa, o cálculo didático do **Custo Total ao Município**, o glossário automático das siglas daquele registro e a opção de emitir o extrato em **PDF** ou **CSV**.
5. Para estudos agregados, gráficos, evolução mensal e flashcards educativos, acesse ${SITE_URL}/insights.

---

## 3. Metodologia de Cálculo e Glossário da Folha Pública

### Regra de Consolidação
Cada servidor é consolidado pela chave única **\`Matrícula + Entidade\`**. Quando o arquivo CSV oficial apresenta múltiplas linhas de verbas/rubricas para a mesma matrícula, os valores consolidados (Remuneração Contratual, Bruta, Líquida e Contribuições) são preservados sem dupla contagem, enquanto todas as rubricas individuais são agrupadas na ficha do servidor.

### Diferença entre os valores exibidos
- **Remuneração Contratual:** Salário-base previsto para o cargo/nível antes de vantagens, gratificações ou descontos.
- **Remuneração Bruta:** Soma total dos proventos mensais antes dos descontos legais (INSS/RGPS, IRRF e eventuais consignações).
- **Remuneração Líquida:** Valor efetivamente creditado na conta bancária do servidor após os descontos em folha.
- **Contribuição Empregado (RGPS):** Parcela previdenciária descontada do salário do servidor e repassada ao INSS (Regime Geral de Previdência Social).
- **Contribuição Patronal (RGPS):** Encargo pago diretamente pelo Município (cofres públicos) ao INSS sobre a folha — este valor **não entra na conta do servidor**, mas compõe o gasto público real.
- **RAT × FAT:** Seguro de Riscos Ambientais do Trabalho ajustado pelo Fator Acidentário de Prevenção, também custeado pelo ente empregador.
- **Custo Total ao Município:** \`Remuneração Bruta + Contribuição Patronal (RGPS) + RAT × FAT\`. Representa o desembolso mensal real suportado pelo orçamento municipal para manter aquele vínculo.

### Siglas Frequentes na Folha de Rodrigues Alves (AC)
- **PMRA:** Prefeitura Municipal de Rodrigues Alves.
- **RGPS:** Regime Geral de Previdência Social (INSS).
- **RJU:** Regime Jurídico Único (estatutário).
- **FUNDEB:** Fundo de Manutenção e Desenvolvimento da Educação Básica.
- **UBS / ESF / PACS:** Unidade Básica de Saúde / Estratégia Saúde da Família / Programa de Agentes Comunitários de Saúde.
- **PSB:** Proteção Social Básica (Assistência Social).
- **EJA:** Educação de Jovens e Adultos.

---

## 4. Base Legal (LAI, LGPD e STF)

A divulgação nominal da remuneração de agentes públicos é obrigação constitucional e legal no Brasil:
- **Constituição Federal (art. 37, caput):** Princípio da Publicidade da Administração Pública.
- **Lei nº 12.527/2011 (Lei de Acesso à Informação — LAI):** Determina transparência ativa sobre gastos com pessoal.
- **Lei Complementar nº 131/2009 (Lei da Transparência):** Obriga disponibilização em tempo real de informações orçamentárias e financeiras.
- **STF — Tema 483 (ARE 652.777):** Decidiu em repercussão geral que é legítima a publicação, inclusive em sítio eletrônico, do nome e dos vencimentos brutos e líquidos de servidores públicos.
- **Lei nº 13.709/2018 (LGPD, art. 7º, § 3º e § 4º):** Permite o tratamento posterior de dados tornados manifestamente públicos pelo poder público, sem exposição de dados sensíveis (CPF, endereço, telefone, conta bancária ou saúde).

---

## 5. Perguntas Frequentes (FAQ)

**1. Como consultar salários de servidores públicos de Rodrigues Alves (AC)?**
Acesse ${SITE_URL}/, escolha o mês de competência e digite o nome do servidor, matrícula, cargo ou secretaria na barra de pesquisa.

**2. Onde encontro análises estatísticas e boletins sobre a folha salarial de Rodrigues Alves?**
Acesse ${SITE_URL}/insights para ler boletins analíticos, gráficos, tabelas comparativas e flashcards interativos sobre os dados públicos agregados da folha municipal, com opção de salvar em PDF.

**3. Esta plataforma é o site oficial da Prefeitura de Rodrigues Alves?**
Não. Trata-se de uma plataforma privada e independente que organiza e apresenta, de forma didática, os dados públicos exportados do Portal da Transparência da Prefeitura Municipal de Rodrigues Alves (AC).

**4. O que é o Custo Total ao Município exibido no Raio-X?**
É a soma da Remuneração Bruta com os encargos patronais pagos pela Prefeitura (Contribuição Patronal RGPS + RAT × FAT). Esses encargos vão para a Previdência e não para a conta bancária do servidor.

**5. Qual a diferença entre Remuneração Bruta, Líquida e Contratual?**
Contratual é o vencimento-base do cargo; Bruta é o total de proventos antes dos descontos; Líquida é o valor que efetivamente cai na conta do servidor após impostos e contribuições.

**6. A divulgação do nome e salário dos servidores respeita a LGPD?**
Sim. O STF (Tema 483) e a LAI (Lei nº 12.527/2011) garantem a publicidade dos vencimentos de servidores públicos, e a plataforma nunca exibe CPF, RG, endereço, telefone ou dados bancários.

**7. Como enviar sugestões, correções, críticas ou denúncias?**
Utilize o botão **Canal Aberto** disponível no rodapé da página inicial em ${SITE_URL}/.
`;

  if (insights.length === 0) {
    return `${baseSections}\n`;
  }

  return [
    baseSections,
    '---',
    '',
    '## 6. Insights & Boletins Publicados (Conteúdo Integral Citável)',
    '',
    'Os boletins abaixo são gerados sobre estatísticas agregadas (sem exposição de dados pessoais ou individuais) da folha pública de Rodrigues Alves (AC) e podem ser citados com referência direta à sua URL canônica:',
    '',
    ...insights.map(renderInsightFullMarkdown),
  ].join('\n');
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const mode = url.searchParams.get('mode') === 'full' ? 'full' : 'short';
  const insights = await fetchPublishedInsightsServer(100);
  const body =
    mode === 'full' ? buildFullLlmsTxt(insights) : buildShortLlmsTxt(insights);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}
