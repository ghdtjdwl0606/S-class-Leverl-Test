import {
  AchievementTier,
  DomainStat,
  ExamTemplate,
  GradedQuestionResult,
  GradingOptions,
  StudentSubmission,
  SubtopicStat,
} from '../types/grading';
import { replaceCircledNumbers } from './excelParser';

export const DEFAULT_GRADING_OPTIONS: GradingOptions = {
  ignoreCase: true,
  ignoreWhitespace: true,
  normalizeCircledNumbers: true,
  allowPipeAlternatives: true,
};

export function normalizeAnswerToken(raw: string, options: GradingOptions): string {
  let value = raw.trim();
  if (options.normalizeCircledNumbers) {
    value = replaceCircledNumbers(value);
  }
  if (options.ignoreWhitespace) {
    value = value.replace(/\s+/g, '');
  }
  if (options.ignoreCase) {
    value = value.toLowerCase();
  }
  return value;
}

export function isAnswerMatch(
  studentAnswer: string,
  correctAnswer: string,
  options: GradingOptions,
  meta?: { domain?: string; subtopic?: string }
): boolean {
  const trimmedStudent = studentAnswer.trim();
  if (!trimmedStudent) return false;

  const oxStudent = trimmedStudent.replace(/\s+/g, '').toLowerCase();
  const oxCorrect = correctAnswer.trim().replace(/\s+/g, '').toLowerCase();

  // Descriptive O/X grading (always case-insensitive)
  const isExplicitOxKey =
    oxCorrect === 'o' ||
    oxCorrect === 'o/x' ||
    oxCorrect === 'ox' ||
    oxCorrect === '서술' ||
    oxCorrect === '서술형';
  const isDescriptiveQuestion =
    Boolean(meta?.domain?.includes('서술')) || Boolean(meta?.subtopic?.includes('서술'));

  if ((isExplicitOxKey || isDescriptiveQuestion) && (oxStudent === 'o' || oxStudent === 'x')) {
    return oxStudent === 'o';
  }

  const normStudent = normalizeAnswerToken(studentAnswer, options);
  if (!normStudent) return false;

  if (options.allowPipeAlternatives && correctAnswer.includes('|')) {
    const candidates = correctAnswer
      .split('|')
      .map((part) => normalizeAnswerToken(part, options))
      .filter(Boolean);
    return candidates.includes(normStudent);
  }

  return normStudent === normalizeAnswerToken(correctAnswer, options);
}

export function getAchievementTier(percentage: number): AchievementTier {
  if (percentage >= 80) return 'excellent';
  if (percentage >= 60) return 'proficient';
  return 'needsFocus';
}

export function getTierLabel(tier: AchievementTier): string {
  switch (tier) {
    case 'excellent':
      return '우수';
    case 'proficient':
      return '보통';
    case 'needsFocus':
      return '보완 필요';
  }
}

export function gradeExamSubmission(params: {
  exam: ExamTemplate;
  studentName: string;
  studentGroup: string;
  examDate: string;
  teacherNote: string;
  answers: Record<string, string>;
  options?: GradingOptions;
}): StudentSubmission {
  const options = params.options ?? DEFAULT_GRADING_OPTIONS;
  const { exam, answers } = params;

  const results: GradedQuestionResult[] = exam.questions.map((q) => {
    const studentAnswer = (answers[q.id] ?? '').trim();
    const isUnanswered = studentAnswer.length === 0;
    const isCorrect =
      !isUnanswered &&
      isAnswerMatch(studentAnswer, q.correctAnswer, options, {
        domain: q.domain,
        subtopic: q.subtopic,
      });

    return {
      questionId: q.id,
      number: q.number,
      domain: q.domain || '공통',
      subtopic: q.subtopic || '기본 항목',
      correctAnswer: q.correctAnswer,
      studentAnswer,
      points: q.points,
      earnedPoints: isCorrect ? q.points : 0,
      isCorrect,
      isUnanswered,
    };
  });

  const totalEarned = results.reduce((sum, r) => sum + r.earnedPoints, 0);
  const totalMax = results.reduce((sum, r) => sum + r.points, 0);
  const overallPercentage = totalMax > 0 ? Math.round((totalEarned / totalMax) * 1000) / 10 : 0;
  const correctCount = results.filter((r) => r.isCorrect).length;

  // Group by Domain + Subtopic
  const subtopicMap = new Map<
    string,
    {
      domain: string;
      subtopic: string;
      totalQuestions: number;
      correctCount: number;
      earnedPoints: number;
      maxPoints: number;
      missedQuestionNumbers: string[];
    }
  >();

  results.forEach((r) => {
    const key = `${r.domain}::${r.subtopic}`;
    const existing = subtopicMap.get(key) ?? {
      domain: r.domain,
      subtopic: r.subtopic,
      totalQuestions: 0,
      correctCount: 0,
      earnedPoints: 0,
      maxPoints: 0,
      missedQuestionNumbers: [],
    };

    existing.totalQuestions += 1;
    existing.earnedPoints += r.earnedPoints;
    existing.maxPoints += r.points;
    if (r.isCorrect) {
      existing.correctCount += 1;
    } else {
      existing.missedQuestionNumbers.push(r.number);
    }

    subtopicMap.set(key, existing);
  });

  const subtopicStats: SubtopicStat[] = Array.from(subtopicMap.entries()).map(([id, item]) => {
    const percentage = item.maxPoints > 0 ? Math.round((item.earnedPoints / item.maxPoints) * 1000) / 10 : 0;
    return {
      id,
      domain: item.domain,
      subtopic: item.subtopic,
      totalQuestions: item.totalQuestions,
      correctCount: item.correctCount,
      earnedPoints: item.earnedPoints,
      maxPoints: item.maxPoints,
      percentage,
      missedQuestionNumbers: item.missedQuestionNumbers,
      tier: getAchievementTier(percentage),
    };
  });

  // Group into DomainStats
  const domainMap = new Map<string, SubtopicStat[]>();
  subtopicStats.forEach((st) => {
    const list = domainMap.get(st.domain) ?? [];
    list.push(st);
    domainMap.set(st.domain, list);
  });

  const domainStats: DomainStat[] = Array.from(domainMap.entries()).map(([domain, subtopics]) => {
    const totalQuestions = subtopics.reduce((s, st) => s + st.totalQuestions, 0);
    const correctInDomain = subtopics.reduce((s, st) => s + st.correctCount, 0);
    const earnedPoints = subtopics.reduce((s, st) => s + st.earnedPoints, 0);
    const maxPoints = subtopics.reduce((s, st) => s + st.maxPoints, 0);
    const percentage = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 1000) / 10 : 0;

    return {
      domain,
      totalQuestions,
      correctCount: correctInDomain,
      earnedPoints,
      maxPoints,
      percentage,
      subtopics,
    };
  });

  return {
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    examId: exam.id,
    examTitle: exam.title,
    studentName: params.studentName.trim() || '미입력 학생',
    studentGroup: params.studentGroup.trim() || '미지정',
    examDate: params.examDate,
    teacherNote: params.teacherNote.trim(),
    gradedAt: new Date().toISOString(),
    answers,
    results,
    totalEarned,
    totalMax,
    overallPercentage,
    correctCount,
    totalQuestions: results.length,
    subtopicStats,
    domainStats,
    gradingOptions: options,
  };
}

export function generateDiagnosticSummary(submission: StudentSubmission): {
  headline: string;
  strengths: SubtopicStat[];
  weaknesses: SubtopicStat[];
} {
  const sorted = [...submission.subtopicStats].sort((a, b) => b.percentage - a.percentage);
  const strengths = sorted.filter((s) => s.percentage >= 80).slice(0, 3);
  const weaknesses = [...submission.subtopicStats]
    .filter((s) => s.percentage < 70)
    .sort((a, b) => a.percentage - b.percentage)
    .slice(0, 3);

  let headline = '';
  if (submission.overallPercentage >= 90) {
    headline = '전반적인 평가 영역에서 매우 안정적이고 높은 이해도를 보이고 있습니다.';
  } else if (submission.overallPercentage >= 75) {
    headline = '핵심 개념 성취도가 양호하며 일부 취약 세부항목 보완 시 상위권 도약이 가능합니다.';
  } else if (submission.overallPercentage >= 60) {
    headline = '기초 개념은 형성되어 있으나 세부항목별 편차를 줄이는 집중 학습이 필요합니다.';
  } else {
    headline = '취약 세부항목을 중심으로 개념 복습과 오답 문항 재풀이가 우선적으로 권장됩니다.';
  }

  return { headline, strengths, weaknesses };
}

export function exportSubmissionToCsv(submission: StudentSubmission): void {
  const header = ['문항', '영역', '세부항목', '입력답안', '정답', '배점', '득점', '정오'];
  const rows = submission.results.map((r) => [
    r.number,
    r.domain,
    r.subtopic,
    r.studentAnswer || '(미입력)',
    r.correctAnswer,
    String(r.points),
    String(r.earnedPoints),
    r.isCorrect ? 'O' : 'X',
  ]);

  const summaryRows = [
    [],
    ['학생명', submission.studentName, '소속', submission.studentGroup, '응시일', submission.examDate],
    ['총점', `${submission.totalEarned}/${submission.totalMax}`, '달성률', `${submission.overallPercentage}%`],
    [],
    ['영역', '세부항목', '문항수', '정답수', '득점', '배점', '달성률(%)'],
    ...submission.subtopicStats.map((s) => [
      s.domain,
      s.subtopic,
      String(s.totalQuestions),
      String(s.correctCount),
      String(s.earnedPoints),
      String(s.maxPoints),
      `${s.percentage}%`,
    ]),
  ];

  const escapeCsv = (cell: string) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    [header, ...rows, ...summaryRows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${submission.studentName}_${submission.examTitle}_성적표.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
