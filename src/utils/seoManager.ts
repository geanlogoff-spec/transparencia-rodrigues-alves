import { SITE_CONFIG } from '../config/siteConfig';

export interface PublicFaqItem {
  question: string;
  answer: string;
}

/**
 * Perguntas frequentes estruturadas para cidadãos, Google Rich Results (FAQPage)
 * e citação direta por mecanismos de busca com IA (GEO).
 */
export const PUBLIC_FAQ_ITEMS: PublicFaqItem[] = [
  {
    question: 'Como consultar salários de servidores públicos de Rodrigues Alves (AC)?',
    answer:
      'Selecione o mês de competência desejado na página inicial e digite o nome do servidor, matrícula, cargo, lotação ou secretaria na barra de pesquisa. Clique em Raio-X para abrir a ficha funcional completa, ver o Custo Total ao Município e gerar o extrato em PDF ou CSV.',
  },
  {
    question: 'Esta plataforma é o site oficial da Prefeitura de Rodrigues Alves?',
    answer:
      'Não. Esta é uma plataforma privada e independente de transparência e análise de dados públicos, sem vínculo institucional com a Prefeitura Municipal de Rodrigues Alves. Os registros exibidos são extraídos dos arquivos públicos (CSV) do Portal da Transparência do município.',
  },
  {
    question: 'O que é o Custo Total ao Município exibido no Raio-X do servidor?',
    answer:
      'É a soma da Remuneração Bruta com os encargos patronais pagos diretamente pelos cofres públicos (Contribuição Patronal RGPS + RAT × FAT). Esses encargos vão para a Previdência e não entram na conta bancária do servidor.',
  },
  {
    question: 'Qual a diferença entre Remuneração Contratual, Bruta e Líquida?',
    answer:
      'A Remuneração Contratual é o vencimento-base do cargo; a Remuneração Bruta soma todos os proventos antes dos descontos legais; e a Remuneração Líquida é o valor efetivamente creditado na conta do servidor após impostos e contribuições.',
  },
  {
    question: 'A consulta nominal de remuneração pública está de acordo com a LGPD e a LAI?',
    answer:
      'Sim. A divulgação nominal dos vencimentos de agentes públicos é garantida pela Lei de Acesso à Informação (Lei nº 12.527/2011), pelo STF (Tema 483 — ARE 652.777) e pela LGPD (art. 7º, § 3º e § 4º). Nenhum dado sensível (como CPF, endereço, telefone ou conta bancária) é exibido.',
  },
  {
    question: 'Como enviar dicas, sugestões, correções ou denúncias sobre os dados?',
    answer:
      'Utilize o botão "Canal Aberto · Enviar e-mail" localizado no rodapé da página inicial para escolher a categoria (Dica, Sugestão, Crítica ou Denúncia) e enviar sua mensagem.',
  },
];

function upsertMeta(name: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function updateRouteSeo(params: {
  mode: 'public' | 'insights' | 'login' | 'admin';
  activeMonthLabel?: string | null;
  insightSlug?: string | null;
}): void {
  if (typeof document === 'undefined') return;

  if (params.mode === 'public') {
    document.title = params.activeMonthLabel
      ? `Consulta de Servidores (${params.activeMonthLabel}) — Rodrigues Alves (AC)`
      : 'Consulta de Servidores — Rodrigues Alves (AC) | Folha Pública';
    upsertMeta(
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertCanonical(`${SITE_CONFIG.siteUrl}/`);
  } else if (params.mode === 'insights') {
    document.title =
      'Insights & Boletins — Rodrigues Alves (AC) | Dados Públicos Explicados';
    upsertMeta(
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    const canonicalPath = params.insightSlug
      ? `/insights/${params.insightSlug}`
      : '/insights';
    upsertCanonical(`${SITE_CONFIG.siteUrl}${canonicalPath}`);
  } else {
    document.title = 'Acesso Restrito';
    upsertMeta('robots', 'noindex, nofollow, noarchive');
    upsertCanonical(`${SITE_CONFIG.siteUrl}/`);
  }
}
