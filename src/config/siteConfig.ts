/**
 * Configurações institucionais e jurídicas centralizadas da plataforma.
 * Preencha `officialPortalUrl` e `contactEmail` antes de publicar o site online.
 */
export const SITE_CONFIG = {
  /** URL canônica de produção (usada em canonical, Open Graph, Sitemap e llms.txt) */
  siteUrl: 'https://transparencia-rodriguesalves.vercel.app',
  /** Nome exibido no cabeçalho e metadados da plataforma */
  platformName: 'Rodrigues Alves',
  /** Subtítulo exibido sob o nome na página inicial */
  platformSubtitle: 'Análise de Dados Públicos',
  /** Nome completo da fonte pública oficial dos arquivos CSV */
  officialSourceName:
    'Portal da Transparência da Prefeitura Municipal de Rodrigues Alves (AC)',
  /**
   * Link opcional para o Portal da Transparência oficial da Prefeitura.
   * Quando preenchido (ex.: 'https://transparencia.rodriguesalves.ac.gov.br'),
   * exibe automaticamente um botão de acesso direto à fonte oficial no modal.
   */
  officialPortalUrl: '',
  /**
   * E-mail de contato / canal aberto (dicas, sugestões, críticas, denúncias e atendimento LGPD).
   */
  contactEmail: 'rodriguesalvestransparente@tutamail.com',
} as const;
