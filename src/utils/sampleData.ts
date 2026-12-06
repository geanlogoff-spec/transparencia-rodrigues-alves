import { PayrollDataset } from '../types/payroll';
import {
  decodeBufferWithAutoEncoding,
  parsePayrollCSVText,
} from './csvParser';

const DEFAULT_CSV_FILE_NAME = 'Servidores e Remunerações - 11- 2026.CSV';
const DEFAULT_CSV_PUBLIC_PATH = 'data/servidores_remuneracoes_11_2026.csv';

let cachedDefaultCsvBuffer: ArrayBuffer | null = null;

/**
 * Carrega de forma assíncrona a competência padrão da plataforma (public/data/...),
 * mantendo os 362 KB do CSV fora do bundle JavaScript inicial para pintura imediata.
 */
export async function loadDefaultDatasets(): Promise<PayrollDataset[]> {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const url = `${normalizedBase}${DEFAULT_CSV_PUBLIC_PATH}`;

  let buffer = cachedDefaultCsvBuffer;
  if (!buffer) {
    const response = await fetch(url, { cache: 'default' });
    if (!response.ok) {
      throw new Error(
        `Falha ao carregar base padrão (${response.status} ${response.statusText}).`
      );
    }
    buffer = await response.arrayBuffer();
    cachedDefaultCsvBuffer = buffer;
  }

  const { text, encoding } = decodeBufferWithAutoEncoding(buffer.slice(0));
  const datasetNov2026 = parsePayrollCSVText(
    text,
    DEFAULT_CSV_FILE_NAME,
    encoding,
    undefined,
    true,
    {
      competencia: { month: 11, year: 2026, folhaType: 'mensal' },
      publishedInPublic: true,
    }
  );

  return [datasetNov2026];
}
