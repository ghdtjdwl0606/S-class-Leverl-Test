export interface QuestionItem {
  id: string;
  number: string;
  domain: string;
  subtopic: string;
  correctAnswer: string;
  points: number;
}

export interface GradingOptions {
  ignoreCase: boolean;
  ignoreWhitespace: boolean;
  normalizeCircledNumbers: boolean;
  allowPipeAlternatives: boolean;
}

export interface ExamTemplate {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  questions: QuestionItem[];
}

export interface GradedQuestionResult {
  questionId: string;
  number: string;
  domain: string;
  subtopic: string;
  correctAnswer: string;
  studentAnswer: string;
  points: number;
  earnedPoints: number;
  isCorrect: boolean;
  isUnanswered: boolean;
}

export type AchievementTier = 'excellent' | 'proficient' | 'needsFocus';

export interface SubtopicStat {
  id: string;
  domain: string;
  subtopic: string;
  totalQuestions: number;
  correctCount: number;
  earnedPoints: number;
  maxPoints: number;
  percentage: number;
  missedQuestionNumbers: string[];
  tier: AchievementTier;
}

export interface DomainStat {
  domain: string;
  totalQuestions: number;
  correctCount: number;
  earnedPoints: number;
  maxPoints: number;
  percentage: number;
  subtopics: SubtopicStat[];
}

export interface StudentSubmission {
  id: string;
  examId: string;
  examTitle: string;
  studentName: string;
  studentGroup: string;
  examDate: string;
  teacherNote: string;
  gradedAt: string;
  answers: Record<string, string>;
  results: GradedQuestionResult[];
  totalEarned: number;
  totalMax: number;
  overallPercentage: number;
  correctCount: number;
  totalQuestions: number;
  subtopicStats: SubtopicStat[];
  domainStats: DomainStat[];
  gradingOptions: GradingOptions;
}

export interface ParsedRowPreview {
  rowIndex: number;
  rawLine: string;
  number: string;
  domain: string;
  subtopic: string;
  correctAnswer: string;
  points: number;
  isValid: boolean;
  errorReason?: string;
}

export interface ExcelParseResult {
  questions: QuestionItem[];
  previews: ParsedRowPreview[];
  detectedHeader: boolean;
  delimiter: 'tab' | 'comma';
  validCount: number;
  errorCount: number;
}

export interface SavedPreset {
  id: string;
  name: string;
  tsv: string;
  questionCount: number;
  totalPoints: number;
  createdAt: string;
}

