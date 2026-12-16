import { ExcelParseResult, ParsedRowPreview, QuestionItem } from '../types/grading';

const CIRCLED_MAP: Record<string, string> = {
  '①': '1',
  '②': '2',
  '③': '3',
  '④': '4',
  '⑤': '5',
  '⑥': '6',
  '⑦': '7',
  '⑧': '8',
  '⑨': '9',
  '⑩': '10',
  '⑪': '11',
  '⑫': '12',
  '⑬': '13',
  '⑭': '14',
  '⑮': '15',
};

export function replaceCircledNumbers(input: string): string {
  return input.replace(/[①-⑮]/g, (ch) => CIRCLED_MAP[ch] ?? ch);
}

/**
 * Parses a TSV or CSV block copied directly from Excel / Google Sheets / Hancom Cell.
 */
export function parseExcelText(rawText: string): ExcelParseResult {
  const trimmed = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!trimmed) {
    return {
      questions: [],
      previews: [],
      detectedHeader: false,
      delimiter: 'tab',
      validCount: 0,
      errorCount: 0,
    };
  }

  const lines = splitLogicalRows(trimmed).filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return {
      questions: [],
      previews: [],
      detectedHeader: false,
      delimiter: 'tab',
      validCount: 0,
      errorCount: 0,
    };
  }

  const tabCount = lines.slice(0, 5).reduce((acc, l) => acc + (l.split('\t').length - 1), 0);
  const delimiter: 'tab' | 'comma' = tabCount > 0 ? 'tab' : 'comma';
  const rows = lines.map((line) => parseDelimitedLine(line, delimiter === 'tab' ? '\t' : ','));

  // Detect header row by checking common Korean / English keywords
  const firstRowNormalized = rows[0].map((c) => c.replace(/\s+/g, '').toLowerCase());
  const headerMapping = detectHeaderMapping(firstRowNormalized);
  const detectedHeader = headerMapping !== null;

  const dataRows = detectedHeader ? rows.slice(1) : rows;
  const previews: ParsedRowPreview[] = [];
  const questions: QuestionItem[] = [];

  dataRows.forEach((cols, idx) => {
    const cleanCols = cols.map((c) => c.trim());
    // Skip completely empty rows
    if (cleanCols.every((c) => c === '')) {
      return;
    }

    let number = '';
    let domain = '';
    let subtopic = '';
    let correctAnswer = '';
    let pointsRaw = '';

    if (headerMapping) {
      number = headerMapping.number !== -1 ? (cleanCols[headerMapping.number] ?? '') : String(idx + 1);
      domain = headerMapping.domain !== -1 ? (cleanCols[headerMapping.domain] ?? '') : '공통';
      subtopic = headerMapping.subtopic !== -1 ? (cleanCols[headerMapping.subtopic] ?? '') : '';
      correctAnswer = headerMapping.answer !== -1 ? (cleanCols[headerMapping.answer] ?? '') : '';
      pointsRaw = headerMapping.points !== -1 ? (cleanCols[headerMapping.points] ?? '') : '1';
    } else if (cleanCols.length >= 5) {
      [number, domain, subtopic, correctAnswer, pointsRaw] = cleanCols;
    } else if (cleanCols.length === 4) {
      // Assume 문항 | 세부항목 | 정답 | 배점 or 영역 | 세부항목 | 정답 | 배점
      const firstIsNum = /^\d+번?$/.test(cleanCols[0]);
      if (firstIsNum) {
        [number, subtopic, correctAnswer, pointsRaw] = cleanCols;
        domain = '공통';
      } else {
        number = String(idx + 1);
        [domain, subtopic, correctAnswer, pointsRaw] = cleanCols;
      }
    } else if (cleanCols.length === 3) {
      number = String(idx + 1);
      domain = '공통';
      [subtopic, correctAnswer, pointsRaw] = cleanCols;
    } else {
      number = cleanCols[0] ?? String(idx + 1);
      correctAnswer = cleanCols[1] ?? '';
    }

    const cleanNumber = number.replace(/번$/, '').trim() || String(idx + 1);
    const cleanDomain = domain || '공통';
    const cleanSubtopic = subtopic || cleanDomain || '기본 항목';
    const cleanAnswer = correctAnswer.trim();

    const extractedPointsMatch = pointsRaw.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    const points = extractedPointsMatch ? Number(extractedPointsMatch[0]) : cleanCols.length < 5 && !pointsRaw ? 1 : NaN;

    let isValid = true;
    let errorReason: string | undefined;

    if (!cleanAnswer) {
      isValid = false;
      errorReason = '정답이 비어 있습니다';
    } else if (Number.isNaN(points) || points <= 0) {
      isValid = false;
      errorReason = '배점이 올바른 양수가 아닙니다';
    } else if (cleanCols.length < 3) {
      isValid = false;
      errorReason = '열 개수가 부족합니다 (문항/영역/세부항목/정답/배점)';
    }

    const rowIndex = detectedHeader ? idx + 2 : idx + 1;
    const safePoints = Number.isNaN(points) || points <= 0 ? 0 : points;

    previews.push({
      rowIndex,
      rawLine: cleanCols.join(' | '),
      number: cleanNumber,
      domain: cleanDomain,
      subtopic: cleanSubtopic,
      correctAnswer: cleanAnswer,
      points: safePoints,
      isValid,
      errorReason,
    });

    if (isValid) {
      questions.push({
        id: `q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        number: cleanNumber,
        domain: cleanDomain,
        subtopic: cleanSubtopic,
        correctAnswer: cleanAnswer,
        points: safePoints,
      });
    }
  });

  return {
    questions,
    previews,
    detectedHeader,
    delimiter,
    validCount: previews.filter((p) => p.isValid).length,
    errorCount: previews.filter((p) => !p.isValid).length,
  };
}

interface HeaderMapping {
  number: number;
  domain: number;
  subtopic: number;
  answer: number;
  points: number;
}

function detectHeaderMapping(headers: string[]): HeaderMapping | null {
  const findIdx = (patterns: RegExp[]) =>
    headers.findIndex((h) => patterns.some((re) => re.test(h)));

  const numberIdx = findIdx([/^(문항|문항번호|번호|no\.?|num|question|#)$/]);
  const domainIdx = findIdx([/^(영역|대영역|과목|대단원|파트|domain|section|area)$/]);
  const subtopicIdx = findIdx([/^(세부항목|세부영역|세부|단원|소단원|유형|평가요소|항목|subtopic|topic|detail)$/]);
  const answerIdx = findIdx([/^(정답|답|답안|모범답안|answer|key)$/]);
  const pointsIdx = findIdx([/^(배점|점수|points?|score|weight)$/]);

  // Require at least 2 recognized header columns (including answer or subtopic/domain)
  const matches = [numberIdx, domainIdx, subtopicIdx, answerIdx, pointsIdx].filter((i) => i !== -1).length;
  if (matches >= 2 && (answerIdx !== -1 || subtopicIdx !== -1 || domainIdx !== -1)) {
    return {
      number: numberIdx,
      domain: domainIdx,
      subtopic: subtopicIdx,
      answer: answerIdx,
      points: pointsIdx,
    };
  }
  return null;
}

function splitLogicalRows(text: string): string[] {
  const rows: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if (ch === '\n' && !inQuotes) {
      rows.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.length > 0) {
    rows.push(current);
  }
  return rows;
}

function parseDelimitedLine(line: string, sep: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      cells.push(current.replace(/\n+/g, ' '));
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.replace(/\n+/g, ' '));
  return cells;
}

export interface SamplePreset {
  id: string;
  label: string;
  title: string;
  tsv: string;
}

export const SAMPLE_EXCEL_PRESETS: SamplePreset[] = [
  {
    id: 'korean-mock',
    label: '국어 모의평가 (15문항)',
    title: '2026 1학기 국어 종합 성취도 평가',
    tsv: [
      '문항\t영역\t세부항목\t정답\t배점',
      '1\t화법과 작문\t발표 전략 파악\t3\t4',
      '2\t화법과 작문\t고쳐쓰기 및 자료 활용\t2\t5',
      '3\t화법과 작문\t발표 전략 파악\t5\t4',
      '4\t문법\t음운 변동\t1\t6',
      '5\t문법\t문장 성분과 호응\t4\t7',
      '6\t문법\t음운 변동\t2\t6',
      '7\t독서\t사실적 독해\t3\t6',
      '8\t독서\t추론적 독해\t5\t8',
      '9\t독서\t비판적·적용 독해\t4\t9',
      '10\t독서\t추론적 독해\t1\t8',
      '11\t독서\t사실적 독해\t2\t6',
      '12\t문학\t현대시 표현 기법\t4\t7',
      '13\t문학\t고전소설 서사 구조\t3\t8',
      '14\t문학\t현대시 표현 기법\t1\t7',
      '15\t문학\t고전소설 서사 구조\t5\t9',
    ].join('\n'),
  },
  {
    id: 'math-unit',
    label: '수학 단원평가 (12문항)',
    title: '중3 수학 1학기 중간 대비 단원평가',
    tsv: [
      '문항\t영역\t세부항목\t정답\t배점',
      '1\t수와 연산\t제곱근의 성질\t3\t6',
      '2\t수와 연산\t무리수의 계산\t2\t7',
      '3\t수와 연산\t제곱근의 성질\t5\t7',
      '4\t문자와 식\t다항식의 곱셈과 인수분해\t4\t8',
      '5\t문자와 식\t이차방정식의 풀이\t1\t8',
      '6\t문자와 식\t다항식의 곱셈과 인수분해\t3\t9',
      '7\t문자와 식\t이차방정식의 활용\t2\t10',
      '8\t함수\t이차함수의 그래프\t5\t9',
      '9\t함수\t이차함수의 최댓값과 최솟값\t4\t10',
      '10\t함수\t이차함수의 그래프\t1\t8',
      '11\t문자와 식\t이차방정식의 풀이\t12\t9',
      '12\t함수\t이차함수의 최댓값과 최솟값\t-3\t9',
    ].join('\n'),
  },
  {
    id: 'english-eval',
    label: '영어 실력 진단 (10문항)',
    title: '고등 영어 어법·독해 진단 평가',
    tsv: [
      '문항\t영역\t세부항목\t정답\t배점',
      '1\t어법·어휘\t시제와 수일치\t2\t8',
      '2\t어법·어휘\t관계사 및 분사구문\t4\t10',
      '3\t어법·어휘\t문맥상 어휘 추론\t3\t10',
      '4\t독해\t주제 및 요지 파악\t1\t9',
      '5\t독해\t빈칸 추론\t5\t12',
      '6\t독해\t글의 순서 배열\t2\t11',
      '7\t독해\t빈칸 추론\t3\t12',
      '8\t독해\t주제 및 요지 파악\t4\t9',
      '9\t서술형\t핵심 어구 영작\tdespite\t9',
      '10\t서술형\t요약문 완성\tincrease\t10',
    ].join('\n'),
  },
];

export function parseBulkAnswers(rawText: string, expectedCount: number): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // If multiline or tabbed or space/comma separated
  const tokens = trimmed
    .replace(/\r\n/g, '\n')
    .split(/[\t\n,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (tokens.length > 1) {
    return tokens.map((t) => {
      // Strip leading "1." or "1)" if user pasted numbered answers like "1. 3"
      const match = t.match(/^\d+[.)]\s*(.+)$/);
      return match ? match[1].trim() : t;
    });
  }

  // If single token has spaces, split by spaces
  const spaceTokens = trimmed.split(/\s+/).filter(Boolean);
  if (spaceTokens.length > 1) {
    return spaceTokens;
  }

  // If single continuous string of digits/circled numbers like "132541" matching expectedCount
  const normalizedChars = replaceCircledNumbers(trimmed).replace(/\s+/g, '');
  if (normalizedChars.length >= 2 && normalizedChars.length <= expectedCount && /^[1-5a-eA-E]+$/.test(normalizedChars)) {
    return normalizedChars.split('');
  }

  return [trimmed];
}
