import Papa from 'papaparse';
import {
  CSV_EXPECTED_COLUMNS,
  PayrollDataset,
  ServidorConsolidado,
} from '../types/payroll';
import {
  buildStandardCompetenciaMeta,
  CompetenciaInput,
  detectCompetenciaFromFileName,
} from './competencia';
import {
  normalizeText,
  parseBrazilianCurrency,
  parseSimNao,
} from './formatters';

interface ColumnMapping {
  entidade?: string;
  nome?: string;
  cargo?: string;
  matricula?: string;
  tipoMatricula?: string;
  vinculo?: string;
  orgao?: string;
  lotacao?: string;
  descricao?: string;
  valorRubrica?: string;
  nivelSalarial?: string;
  organograma?: string;
  contribEmpregadoRGPS?: string;
  contribEmpregadoRatFat?: string;
  contribPatronalRGPS?: string;
  situacao?: string;
  remuneracaoContratual?: string;
  remuneracaoBruta?: string;
  remuneracaoLiquida?: string;
  efetivoComissionado?: string;
}

const HEADER_ALIASES: Record<keyof ColumnMapping, string[]> = {
  entidade: ['entidade', 'prefeitura', 'unidadeorcamentaria'],
  nome: ['nomedoservidor', 'nomeservidor', 'servidor', 'nome', 'funcionario'],
  cargo: ['cargo', 'funcao', 'cargofuncao'],
  matricula: ['matricula', 'codigomatricula', 'nummatricula', 'registro'],
  tipoMatricula: ['tipodematricula', 'tipomatricula'],
  vinculo: ['vinculoempregaticio', 'vinculo', 'regimejuridico', 'tipovinculo'],
  orgao: ['orgao', 'secretaria', 'orgaodelotacao'],
  lotacao: ['lotacao', 'setor', 'departamento', 'unidadedelotacao'],
  descricao: ['descricao', 'rubrica', 'verba', 'evento', 'descricaoverba'],
  valorRubrica: ['valor', 'valorr', 'valorrubrica', 'valorevento'],
  nivelSalarial: ['nivelsalarial', 'nivel', 'padraosalarial', 'referencia'],
  organograma: ['organograma', 'codigoorganograma', 'estruturadministrativa'],
  contribEmpregadoRGPS: [
    'contribuicaoempregadorgpsr',
    'contribuicaoempregadorgps',
    'inssservidor',
    'rgpsempregado',
  ],
  contribEmpregadoRatFat: [
    'contribuicaoempregadoratxfatr',
    'contribuicaoempregadoratxfat',
    'ratxfat',
    'ratfat',
    'contribuicaoratxfat',
  ],
  contribPatronalRGPS: [
    'contribuicaopatronalrgpsr',
    'contribuicaopatronalrgps',
    'contribuicaopatronal',
    'rgpspatronal',
    'insspatronal',
  ],
  situacao: ['situacao', 'status', 'situacaofuncional'],
  remuneracaoContratual: [
    'remuneracaocontratualr',
    'remuneracaocontratual',
    'salariocontratual',
    'salariobase',
  ],
  remuneracaoBruta: [
    'remuneracaobrutar',
    'remuneracaobruta',
    'totalbruto',
    'salariobruto',
  ],
  remuneracaoLiquida: [
    'remuneracaoliquidar',
    'remuneracaoliquida',
    'totalliquido',
    'salarioliquido',
  ],
  efetivoComissionado: [
    'efetivoemcargocomissionado',
    'efetivocomissionado',
    'cargocomissionado',
  ],
};

/**
 * Detecta automaticamente UTF-8 ou ISO-8859-1 / Windows-1252
 * evitando caracteres corrompidos () em palavras como "Órgão", "Lotação", "Situação".
 */
export function decodeBufferWithAutoEncoding(buffer: ArrayBuffer): {
  text: string;
  encoding: string;
} {
  const bytes = new Uint8Array(buffer);

  // Verificar BOM UTF-8
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const utf8Text = new TextDecoder('utf-8').decode(bytes.subarray(3));
    return { text: utf8Text, encoding: 'UTF-8 (BOM)' };
  }

  try {
    const strictUtf8 = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (!strictUtf8.includes('\uFFFD')) {
      return { text: strictUtf8, encoding: 'UTF-8' };
    }
  } catch {
    // Segue para fallback Windows-1252 / ISO-8859-1
  }

  const win1252Text = new TextDecoder('windows-1252').decode(bytes);
  return { text: win1252Text, encoding: 'ISO-8859-1 / Windows-1252' };
}

function buildColumnMapping(headers: string[]): {
  mapping: ColumnMapping;
  missingColumns: string[];
} {
  const mapping: ColumnMapping = {};
  const normalizedHeaderMap = new Map<string, string>();

  headers.forEach((rawHeader) => {
    const norm = normalizeText(rawHeader);
    if (norm && !normalizedHeaderMap.has(norm)) {
      normalizedHeaderMap.set(norm, rawHeader);
    }
  });

  (Object.keys(HEADER_ALIASES) as Array<keyof ColumnMapping>).forEach((fieldKey) => {
    const aliases = HEADER_ALIASES[fieldKey];
    for (const alias of aliases) {
      if (normalizedHeaderMap.has(alias)) {
        mapping[fieldKey] = normalizedHeaderMap.get(alias);
        break;
      }
    }

    // Fallback por substring caso o cabeçalho possua sufixo extra
    if (!mapping[fieldKey]) {
      for (const [normHeader, rawHeader] of normalizedHeaderMap.entries()) {
        if (aliases.some((alias) => alias.length >= 6 && normHeader.includes(alias))) {
          mapping[fieldKey] = rawHeader;
          break;
        }
      }
    }
  });

  // Se o arquivo tiver exatamente 20 colunas na ordem oficial mas algum cabeçalho veio truncado
  if (headers.length >= 20) {
    const orderedKeys: Array<keyof ColumnMapping> = [
      'entidade',
      'nome',
      'cargo',
      'matricula',
      'tipoMatricula',
      'vinculo',
      'orgao',
      'lotacao',
      'descricao',
      'valorRubrica',
      'nivelSalarial',
      'organograma',
      'contribEmpregadoRGPS',
      'contribEmpregadoRatFat',
      'contribPatronalRGPS',
      'situacao',
      'remuneracaoContratual',
      'remuneracaoBruta',
      'remuneracaoLiquida',
      'efetivoComissionado',
    ];
    orderedKeys.forEach((key, idx) => {
      if (!mapping[key] && headers[idx]) {
        mapping[key] = headers[idx];
      }
    });
  }

  const missingColumns: string[] = [];
  const labelByKey: Record<keyof ColumnMapping, string> = {
    entidade: CSV_EXPECTED_COLUMNS[0],
    nome: CSV_EXPECTED_COLUMNS[1],
    cargo: CSV_EXPECTED_COLUMNS[2],
    matricula: CSV_EXPECTED_COLUMNS[3],
    tipoMatricula: CSV_EXPECTED_COLUMNS[4],
    vinculo: CSV_EXPECTED_COLUMNS[5],
    orgao: CSV_EXPECTED_COLUMNS[6],
    lotacao: CSV_EXPECTED_COLUMNS[7],
    descricao: CSV_EXPECTED_COLUMNS[8],
    valorRubrica: CSV_EXPECTED_COLUMNS[9],
    nivelSalarial: CSV_EXPECTED_COLUMNS[10],
    organograma: CSV_EXPECTED_COLUMNS[11],
    contribEmpregadoRGPS: CSV_EXPECTED_COLUMNS[12],
    contribEmpregadoRatFat: CSV_EXPECTED_COLUMNS[13],
    contribPatronalRGPS: CSV_EXPECTED_COLUMNS[14],
    situacao: CSV_EXPECTED_COLUMNS[15],
    remuneracaoContratual: CSV_EXPECTED_COLUMNS[16],
    remuneracaoBruta: CSV_EXPECTED_COLUMNS[17],
    remuneracaoLiquida: CSV_EXPECTED_COLUMNS[18],
    efetivoComissionado: CSV_EXPECTED_COLUMNS[19],
  };

  (Object.keys(labelByKey) as Array<keyof ColumnMapping>).forEach((key) => {
    if (!mapping[key]) {
      missingColumns.push(labelByKey[key]);
    }
  });

  return { mapping, missingColumns };
}

function getField(row: Record<string, unknown>, colName?: string, fallback = ''): string {
  if (!colName) return fallback;
  const val = row[colName];
  if (val === null || val === undefined) return fallback;
  const str = String(val).trim();
  return str || fallback;
}

/**
 * Processa o conteúdo CSV (separado por ';' ou auto-detectado) aplicando a Regra de Ouro:
 * Consolida servidores únicos por Matrícula + Entidade para evitar dupla contagem de remunerações
 * e encargos, preservando todas as linhas de Descrição e Valor R$ em rubricas[].
 */
export interface ParseCSVOptions {
  competencia?: CompetenciaInput;
  publishedInPublic?: boolean;
}

export function parsePayrollCSVText(
  csvText: string,
  fileName: string,
  encoding = 'UTF-8',
  customLabel?: string,
  isSample = false,
  options?: ParseCSVOptions
): PayrollDataset {
  const warnings: string[] = [];

  // Detectar delimitador predominante na primeira linha útil (priorizando ';')
  const firstNonEmptyLine =
    csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0) || '';
  const semicolonCount = (firstNonEmptyLine.match(/;/g) || []).length;
  const commaCount = (firstNonEmptyLine.match(/,/g) || []).length;
  const delimiter = semicolonCount >= commaCount ? ';' : ',';

  if (delimiter !== ';') {
    warnings.push(
      `Separador '${delimiter}' detectado automaticamente (o padrão esperado é ';').`
    );
  }

  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    delimiter,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.replace(/^\uFEFF/, '').trim(),
  });

  const headers = parsed.meta.fields || [];
  const { mapping, missingColumns } = buildColumnMapping(headers);

  if (missingColumns.length > 0 && missingColumns.length <= 8) {
    warnings.push(`Colunas não identificadas no cabeçalho: ${missingColumns.join(', ')}.`);
  } else if (missingColumns.length > 8) {
    warnings.push(
      `O cabeçalho do arquivo difere do layout padrão de 20 colunas (${missingColumns.length} colunas ausentes).`
    );
  }

  const servidoresMap = new Map<string, ServidorConsolidado>();
  let validRawRows = 0;

  parsed.data.forEach((row, index) => {
    const nome = getField(row, mapping.nome);
    const matricula = getField(row, mapping.matricula);
    const cargo = getField(row, mapping.cargo);

    // Ignorar linhas de rodapé/totais ou linhas completamente vazias
    if (!nome && !matricula) {
      return;
    }
    const normNome = normalizeText(nome);
    if (normNome === 'total' || normNome === 'totalgeral' || normNome === 'subtotal') {
      return;
    }

    validRawRows += 1;

    const entidade = getField(
      row,
      mapping.entidade,
      'Prefeitura Municipal de Rodrigues Alves'
    );
    const tipoMatricula = getField(row, mapping.tipoMatricula, 'Não informado');
    const vinculo = getField(row, mapping.vinculo, 'Não informado');
    const orgao = getField(row, mapping.orgao, 'Não informado');
    const lotacao = getField(row, mapping.lotacao, 'Não informado');
    const rawDescricao = getField(row, mapping.descricao, '');
    const descricao =
      !rawDescricao || rawDescricao === '-' || rawDescricao === '--'
        ? 'Sem detalhamento de rubrica (consolidado)'
        : rawDescricao;
    const valorRubrica = parseBrazilianCurrency(
      mapping.valorRubrica ? row[mapping.valorRubrica] : 0
    );
    const nivelSalarial = getField(row, mapping.nivelSalarial, 'N/A');
    const organograma = getField(row, mapping.organograma, 'N/A');

    const contribEmpregadoRGPS = parseBrazilianCurrency(
      mapping.contribEmpregadoRGPS ? row[mapping.contribEmpregadoRGPS] : 0
    );
    const contribEmpregadoRatFat = parseBrazilianCurrency(
      mapping.contribEmpregadoRatFat ? row[mapping.contribEmpregadoRatFat] : 0
    );
    const contribPatronalRGPS = parseBrazilianCurrency(
      mapping.contribPatronalRGPS ? row[mapping.contribPatronalRGPS] : 0
    );

    const situacao = getField(row, mapping.situacao, 'Ativo');
    const remuneracaoContratual = parseBrazilianCurrency(
      mapping.remuneracaoContratual ? row[mapping.remuneracaoContratual] : 0
    );
    const remuneracaoBruta = parseBrazilianCurrency(
      mapping.remuneracaoBruta ? row[mapping.remuneracaoBruta] : 0
    );
    const remuneracaoLiquida = parseBrazilianCurrency(
      mapping.remuneracaoLiquida ? row[mapping.remuneracaoLiquida] : 0
    );

    const comissionadoParsed = parseSimNao(
      mapping.efetivoComissionado ? row[mapping.efetivoComissionado] : 'Não'
    );

    // Chave única de consolidação (Regra de Ouro: Matrícula + Entidade)
    const cleanMatricula = matricula || `SEM-MAT-${normalizeText(nome)}-${normalizeText(cargo)}`;
    const uniqueKey = `${normalizeText(entidade)}::${normalizeText(cleanMatricula)}`;

    const existing = servidoresMap.get(uniqueKey);

    if (!existing) {
      servidoresMap.set(uniqueKey, {
        id: uniqueKey,
        entidade,
        nome: nome || 'Servidor sem nome',
        cargo: cargo || 'Não informado',
        matricula: matricula || 'S/M',
        tipoMatricula,
        vinculo,
        orgao,
        lotacao,
        nivelSalarial,
        organograma,
        contribEmpregadoRGPS,
        contribEmpregadoRatFat,
        contribPatronalRGPS,
        situacao,
        remuneracaoContratual,
        remuneracaoBruta,
        remuneracaoLiquida,
        efetivoComissionado: comissionadoParsed.isSim,
        efetivoComissionadoRaw: comissionadoParsed.display,
        rubricas: [
          {
            descricao,
            valor: valorRubrica,
            linhaOriginal: index + 2,
          },
        ],
        totalRubricasValor: valorRubrica,
        quantidadeLinhasCSV: 1,
      });
    } else {
      // Servidor já registrado: NÃO soma novamente Remuneração Bruta/Líquida/Contratual nem Contribuições!
      // Caso a primeira linha estivesse com 0 e uma linha seguinte traga o consolidado preenchido, preserva o valor não-zero:
      if (existing.remuneracaoContratual === 0 && remuneracaoContratual !== 0) {
        existing.remuneracaoContratual = remuneracaoContratual;
      }
      if (existing.remuneracaoBruta === 0 && remuneracaoBruta !== 0) {
        existing.remuneracaoBruta = remuneracaoBruta;
      }
      if (existing.remuneracaoLiquida === 0 && remuneracaoLiquida !== 0) {
        existing.remuneracaoLiquida = remuneracaoLiquida;
      }
      if (existing.contribEmpregadoRGPS === 0 && contribEmpregadoRGPS !== 0) {
        existing.contribEmpregadoRGPS = contribEmpregadoRGPS;
      }
      if (existing.contribEmpregadoRatFat === 0 && contribEmpregadoRatFat !== 0) {
        existing.contribEmpregadoRatFat = contribEmpregadoRatFat;
      }
      if (existing.contribPatronalRGPS === 0 && contribPatronalRGPS !== 0) {
        existing.contribPatronalRGPS = contribPatronalRGPS;
      }
      if (!existing.efetivoComissionado && comissionadoParsed.isSim) {
        existing.efetivoComissionado = true;
        existing.efetivoComissionadoRaw = 'Sim';
      }

      existing.rubricas.push({
        descricao,
        valor: valorRubrica,
        linhaOriginal: index + 2,
      });
      existing.totalRubricasValor += valorRubrica;
      existing.quantidadeLinhasCSV += 1;
    }
  });

  // Se algum servidor veio apenas com Valor R$ nas rubricas e Remuneração Bruta zerada, usa a soma positiva das rubricas como fallback seguro
  const servidores = Array.from(servidoresMap.values()).map((srv) => {
    if (srv.remuneracaoBruta === 0 && srv.totalRubricasValor > 0) {
      return {
        ...srv,
        remuneracaoBruta: srv.totalRubricasValor,
        remuneracaoContratual:
          srv.remuneracaoContratual > 0 ? srv.remuneracaoContratual : srv.totalRubricasValor,
        remuneracaoLiquida:
          srv.remuneracaoLiquida > 0
            ? srv.remuneracaoLiquida
            : Math.max(0, srv.totalRubricasValor - srv.contribEmpregadoRGPS),
      };
    }
    return srv;
  });

  // Ordenar inicialmente por maior remuneração bruta
  servidores.sort((a, b) => b.remuneracaoBruta - a.remuneracaoBruta);

  const detected =
    options?.competencia || detectCompetenciaFromFileName(fileName);
  const stdMeta = buildStandardCompetenciaMeta(detected);

  return {
    id: `ds-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fileName: stdMeta.standardFileName,
    originalFileName: fileName,
    label: customLabel || stdMeta.label,
    competenciaMonth: stdMeta.competenciaMonth,
    competenciaYear: stdMeta.competenciaYear,
    folhaType: stdMeta.folhaType,
    competenciaKey: stdMeta.competenciaKey,
    publishedInPublic: options?.publishedInPublic ?? true,
    importedAt: new Date().toISOString(),
    encoding,
    totalRawRows: validRawRows,
    servidores,
    warnings,
    isSample,
  };
}

export async function parsePayrollCSVFile(
  file: File,
  options?: ParseCSVOptions
): Promise<PayrollDataset> {
  const buffer = await file.arrayBuffer();
  const { text, encoding } = decodeBufferWithAutoEncoding(buffer);
  return parsePayrollCSVText(text, file.name, encoding, undefined, false, options);
}
