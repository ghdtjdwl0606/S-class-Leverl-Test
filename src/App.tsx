import React, { useEffect, useMemo, useState } from 'react';
import { ExamSetupPanel } from './components/ExamSetupPanel';
import { GradingInputPanel } from './components/GradingInputPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { ReportCardView } from './components/ReportCardView';
import { ExamTemplate, QuestionItem, SavedPreset, StudentSubmission } from './types/grading';

type AppTab = 'setup' | 'grade' | 'report' | 'history';

const STORAGE_EXAMS_KEY = 'chaejumnote_exams_v1';
const STORAGE_SUBMISSIONS_KEY = 'chaejumnote_submissions_v1';
const STORAGE_PRESETS_KEY = 'chaejumnote_presets_v1';

function createInitialExam(): ExamTemplate {
  const now = new Date().toISOString();
  return {
    id: `exam_${Date.now()}`,
    title: '새 시험 (1)',
    createdAt: now,
    updatedAt: now,
    questions: [],
  };
}

function loadStoredExams(): ExamTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_EXAMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ExamTemplate[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial sample
  }
  return [createInitialExam()];
}

function loadStoredSubmissions(): StudentSubmission[] {
  try {
    const raw = localStorage.getItem(STORAGE_SUBMISSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudentSubmission[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadStoredPresets(): SavedPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_PRESETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedPreset[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function App() {
  const [exams, setExams] = useState<ExamTemplate[]>(loadStoredExams);
  const [activeExamId, setActiveExamId] = useState<string>(() => exams[0]?.id ?? '');
  const [submissions, setSubmissions] = useState<StudentSubmission[]>(loadStoredSubmissions);
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(loadStoredPresets);
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(
    () => submissions[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState<AppTab>('setup');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXAMS_KEY, JSON.stringify(exams));
    } catch {
      // Ignore quota errors
    }
  }, [exams]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SUBMISSIONS_KEY, JSON.stringify(submissions));
    } catch {
      // Ignore quota errors
    }
  }, [submissions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESETS_KEY, JSON.stringify(savedPresets));
    } catch {
      // Ignore quota errors
    }
  }, [savedPresets]);

  const activeExam = useMemo(
    () => exams.find((e) => e.id === activeExamId) ?? exams[0],
    [exams, activeExamId]
  );

  const activeSubmission = useMemo(
    () => submissions.find((s) => s.id === activeSubmissionId) ?? null,
    [submissions, activeSubmissionId]
  );

  const handleCreateNewExam = () => {
    const now = new Date().toISOString();
    const newExam: ExamTemplate = {
      id: `exam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `새 시험 (${exams.length + 1})`,
      createdAt: now,
      updatedAt: now,
      questions: [],
    };
    setExams((prev) => [newExam, ...prev]);
    setActiveExamId(newExam.id);
    setActiveTab('setup');
  };

  const handleDeleteExam = (examId: string) => {
    if (exams.length <= 1) return;
    const remaining = exams.filter((e) => e.id !== examId);
    setExams(remaining);
    if (activeExamId === examId) {
      setActiveExamId(remaining[0].id);
    }
  };

  const handleUpdateExamTitle = (title: string) => {
    setExams((prev) =>
      prev.map((e) =>
        e.id === activeExam.id ? { ...e, title, updatedAt: new Date().toISOString() } : e
      )
    );
  };

  const handleUpdateQuestions = (questions: QuestionItem[]) => {
    setExams((prev) =>
      prev.map((e) =>
        e.id === activeExam.id
          ? { ...e, questions, updatedAt: new Date().toISOString() }
          : e
      )
    );
  };

  const handleGraded = (submission: StudentSubmission) => {
    setSubmissions((prev) => [submission, ...prev]);
    setActiveSubmissionId(submission.id);
    setActiveTab('report');
  };

  const handleDeleteSubmission = (id: string) => {
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
    if (activeSubmissionId === id) {
      setActiveSubmissionId(null);
    }
  };

  const handleSavePreset = (preset: SavedPreset) => {
    setSavedPresets((prev) => [preset, ...prev]);
  };

  const handleDeletePreset = (presetId: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== presetId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            채점노트
          </button>

          {/* Zone 2: Clean Single-Line Text Navigation Links */}
          <nav className="flex items-center gap-6 overflow-x-auto" aria-label="주요 메뉴">
            <button
              type="button"
              onClick={() => setActiveTab('setup')}
              className={`h-16 px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'setup'
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              문항 등록
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('grade')}
              className={`h-16 px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'grade'
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              답안 채점
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`h-16 px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'report'
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              성적표
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`h-16 px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'history'
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              채점 기록
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleCreateNewExam}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              새 시험 만들기
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print-full">
        {activeTab === 'setup' && activeExam && (
          <ExamSetupPanel
            exams={exams}
            activeExam={activeExam}
            savedPresets={savedPresets}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
            onSelectExam={setActiveExamId}
            onCreateNewExam={handleCreateNewExam}
            onDeleteExam={handleDeleteExam}
            onUpdateExamTitle={handleUpdateExamTitle}
            onUpdateQuestions={handleUpdateQuestions}
            onProceedToGrading={() => setActiveTab('grade')}
          />
        )}

        {activeTab === 'grade' && activeExam && (
          <GradingInputPanel
            exam={activeExam}
            onBackToSetup={() => setActiveTab('setup')}
            onGraded={handleGraded}
          />
        )}

        {activeTab === 'report' && (
          <ReportCardView
            submission={activeSubmission}
            onGradeAnother={() => setActiveTab('grade')}
            onGoToSetup={() => setActiveTab('setup')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPanel
            submissions={submissions}
            onOpenReport={(sub) => {
              setActiveSubmissionId(sub.id);
              setActiveTab('report');
            }}
            onDeleteSubmission={handleDeleteSubmission}
            onGoToGrading={() => setActiveTab('grade')}
          />
        )}
      </main>
    </div>
  );
}

export default App;
