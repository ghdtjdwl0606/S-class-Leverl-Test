import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  ClipboardPaste,
  Copy,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { ExamTemplate, QuestionItem, SavedPreset } from '../types/grading';
import { parseExcelText } from '../utils/excelParser';

const EXCEL_TEMPLATE_TEXT = [
  '문항\t영역\t세부항목\t정답\t배점',
  '1\t문법\t시제와 수일치\t3\t5',
  '2\t독해\t주제 파악\t2\t6',
].join('\n');

interface ExamSetupPanelProps {
  exams: ExamTemplate[];
  activeExam: ExamTemplate;
  savedPresets: SavedPreset[];
  onSavePreset: (preset: SavedPreset) => void;
  onDeletePreset: (presetId: string) => void;
  onSelectExam: (examId: string) => void;
  onCreateNewExam: () => void;
  onDeleteExam: (examId: string) => void;
  onUpdateExamTitle: (title: string) => void;
  onUpdateQuestions: (questions: QuestionItem[]) => void;
  onProceedToGrading: () => void;
}

export const ExamSetupPanel: React.FC<ExamSetupPanelProps> = ({
  exams,
  activeExam,
  savedPresets,
  onSavePreset,
  onDeletePreset,
  onSelectExam,
  onCreateNewExam,
  onDeleteExam,
  onUpdateExamTitle,
  onUpdateQuestions,
  onProceedToGrading,
}) => {
  const [pasteText, setPasteText] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [copiedSample, setCopiedSample] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const [showPresetForm, setShowPresetForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetTsv, setPresetTsv] = useState('');
  const [presetPendingDelete, setPresetPendingDelete] = useState<SavedPreset | null>(null);

  useEffect(() => {
    if (!presetPendingDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPresetPendingDelete(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presetPendingDelete]);

  const parsedResult = useMemo(() => parseExcelText(pasteText), [pasteText]);
  const parsedPresetResult = useMemo(() => parseExcelText(presetTsv), [presetTsv]);

  const summary = useMemo(() => {
    const totalPoints = activeExam.questions.reduce((sum, q) => sum + q.points, 0);
    const domainCount = new Set(activeExam.questions.map((q) => q.domain)).size;
    const subtopicCount = new Set(
      activeExam.questions.map((q) => `${q.domain}::${q.subtopic}`)
    ).size;
    return {
      count: activeExam.questions.length,
      totalPoints,
      domainCount,
      subtopicCount,
    };
  }, [activeExam.questions]);

  const handleApplyParsed = () => {
    if (parsedResult.questions.length === 0) return;
    const nextQuestions =
      importMode === 'replace'
        ? parsedResult.questions
        : [...activeExam.questions, ...parsedResult.questions];

    onUpdateQuestions(nextQuestions);
    setImportFeedback(
      `${parsedResult.questions.length}개 문항이 ${
        importMode === 'replace' ? '등록' : '추가'
      }되었습니다.`
    );
    setPasteText('');
    setTimeout(() => setImportFeedback(null), 3500);
  };


  const handleLoadSavedPreset = (preset: SavedPreset) => {
    const result = parseExcelText(preset.tsv);
    onUpdateExamTitle(preset.name);
    onUpdateQuestions(result.questions);
    setPasteText('');
    setImportFeedback(`저장된 예시 "${preset.name}"(${result.questions.length}문항)을 불러왔습니다.`);
    setTimeout(() => setImportFeedback(null), 3500);
  };

  const questionsToTsv = (questions: QuestionItem[]) => {
    const header = '문항\t영역\t세부항목\t정답\t배점';
    const rows = questions.map(
      (q) => `${q.number}\t${q.domain}\t${q.subtopic}\t${q.correctAnswer}\t${q.points}`
    );
    return [header, ...rows].join('\n');
  };

  const handleOpenPresetForm = () => {
    setShowPresetForm((prev) => {
      const next = !prev;
      if (next) {
        if (!presetName.trim() && activeExam.title.trim()) {
          setPresetName(activeExam.title.trim());
        }
        if (!presetTsv.trim()) {
          if (pasteText.trim()) {
            setPresetTsv(pasteText.trim());
          } else if (activeExam.questions.length > 0) {
            setPresetTsv(questionsToTsv(activeExam.questions));
          }
        }
      }
      return next;
    });
  };

  const handleFillPresetFromCurrent = () => {
    if (activeExam.questions.length === 0) return;
    setPresetTsv(questionsToTsv(activeExam.questions));
    if (!presetName.trim() && activeExam.title.trim()) {
      setPresetName(activeExam.title.trim());
    }
  };

  const handleSubmitSavePreset = () => {
    if (parsedPresetResult.questions.length === 0) return;
    const cleanName = presetName.trim() || `내 엑셀 예시 (${savedPresets.length + 1})`;
    const totalPoints = parsedPresetResult.questions.reduce((sum, q) => sum + q.points, 0);
    const newPreset: SavedPreset = {
      id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      tsv: presetTsv.trim(),
      questionCount: parsedPresetResult.questions.length,
      totalPoints,
      createdAt: new Date().toISOString(),
    };
    onSavePreset(newPreset);
    setPresetName('');
    setPresetTsv('');
    setShowPresetForm(false);
    setImportFeedback(`"${cleanName}" 예시가 빠른 예시에 저장되었습니다.`);
    setTimeout(() => setImportFeedback(null), 3500);
  };

  const handleCopySampleFormat = async () => {
    try {
      await navigator.clipboard.writeText(EXCEL_TEMPLATE_TEXT);
      setCopiedSample(true);
      setTimeout(() => setCopiedSample(false), 2000);
    } catch {
      setPasteText(EXCEL_TEMPLATE_TEXT);
    }
  };

  const handleUpdateRow = (
    id: string,
    field: keyof Omit<QuestionItem, 'id'>,
    value: string
  ) => {
    const updated = activeExam.questions.map((q) => {
      if (q.id !== id) return q;
      if (field === 'points') {
        const num = Number(value);
        return { ...q, points: Number.isNaN(num) || num < 0 ? 0 : num };
      }
      return { ...q, [field]: value };
    });
    onUpdateQuestions(updated);
  };

  const handleAddRow = () => {
    const nextNum = String(activeExam.questions.length + 1);
    const lastQuestion = activeExam.questions[activeExam.questions.length - 1];
    const newRow: QuestionItem = {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      number: nextNum,
      domain: lastQuestion?.domain || '공통',
      subtopic: lastQuestion?.subtopic || '기본 항목',
      correctAnswer: '',
      points: lastQuestion?.points || 5,
    };
    onUpdateQuestions([...activeExam.questions, newRow]);
  };

  const handleRemoveRow = (id: string) => {
    onUpdateQuestions(activeExam.questions.filter((q) => q.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Exam Selector & Metadata Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4">
              <label
                htmlFor="exam-selector"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                저장된 시험지 선택
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="exam-selector"
                  value={activeExam.id}
                  onChange={(e) => onSelectExam(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title || '제목 없는 시험'} ({exam.questions.length}문항)
                    </option>
                  ))}
                </select>
                {exams.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteExam(activeExam.id)}
                    title="현재 시험지 삭제"
                    className="h-10 px-2.5 border border-slate-200 rounded-md text-slate-500 hover:text-red-600 hover:border-red-200 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-8">
              <label
                htmlFor="exam-title-input"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                시험명 / 평가 제목
              </label>
              <input
                id="exam-title-input"
                type="text"
                value={activeExam.title}
                onChange={(e) => onUpdateExamTitle(e.target.value)}
                placeholder="예: 2026학년도 1학기 중간고사 대비 평가"
                className="w-full h-10 px-3.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onCreateNewExam}
              className="h-10 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              + 새 시험지
            </button>
            <button
              type="button"
              disabled={activeExam.questions.length === 0}
              onClick={onProceedToGrading}
              className="h-10 px-5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>답안 채점하기</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-6">
          <div>
            <div className="text-xs text-slate-500">등록 문항 수</div>
            <div className="font-mono-num text-xl font-semibold text-slate-900 mt-0.5">
              {summary.count}문항
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">총 배점</div>
            <div className="font-mono-num text-xl font-semibold text-slate-900 mt-0.5">
              {summary.totalPoints}점
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">영역 수</div>
            <div className="font-mono-num text-xl font-semibold text-slate-900 mt-0.5">
              {summary.domainCount}개 영역
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">세부항목 수</div>
            <div className="font-mono-num text-xl font-semibold text-slate-900 mt-0.5">
              {summary.subtopicCount}개 항목
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Split: Excel Copy-Paste Zone + Registered Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Excel Copy-Paste Importer */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                <span>엑셀 복사·붙여넣기 자동 등록</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                엑셀이나 구글 시트에서{' '}
                <strong className="font-medium text-slate-700">
                  문항 / 영역 / 세부항목 / 정답 / 배점
                </strong>{' '}
                범위를 복사(Ctrl+C)한 뒤 아래 입력창에 붙여넣기(Ctrl+V) 하세요.
              </p>
            </div>
          </div>

          {/* Sample & Saved Quick Presets */}
          <div className="space-y-3 border border-slate-200 bg-slate-50/60 rounded-md p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-700 font-semibold">빠른 예시 불러오기</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCopySampleFormat}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 font-medium"
                >
                  {copiedSample ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>양식 복사됨</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>양식 복사</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleOpenPresetForm}
                  className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-semibold"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>{showPresetForm ? '저장 창 닫기' : '+ 내 엑셀 저장'}</span>
                </button>
              </div>
            </div>

            {/* Inline Save Custom Excel Preset Form */}
            {showPresetForm && (
              <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    빠른 예시에 내 엑셀 저장하기
                  </span>
                  {activeExam.questions.length > 0 && (
                    <button
                      type="button"
                      onClick={handleFillPresetFromCurrent}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-700"
                    >
                      현재 등록 문항 채우기
                    </button>
                  )}
                </div>

                <div>
                  <label htmlFor="preset-name-input" className="sr-only">
                    저장할 예시 이름
                  </label>
                  <input
                    id="preset-name-input"
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    placeholder="저장할 시험 이름 (예: 고1 문법 3회차)"
                    className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="preset-tsv-input" className="sr-only">
                    엑셀 데이터 붙여넣기
                  </label>
                  <textarea
                    id="preset-tsv-input"
                    rows={4}
                    value={presetTsv}
                    onChange={(e) => setPresetTsv(e.target.value)}
                    placeholder={`엑셀에서 문항/영역/세부항목/정답/배점을 복사해 붙여넣으세요.`}
                    className="w-full p-2.5 text-xs font-mono-num bg-slate-50 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-blue-600 resize-y"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono-num text-slate-500">
                    {presetTsv.trim()
                      ? parsedPresetResult.validCount > 0
                        ? `${parsedPresetResult.validCount}문항 인식됨`
                        : '인식 가능한 문항이 없습니다'
                      : '엑셀 데이터를 붙여넣으세요'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPresetForm(false)}
                      className="h-8 px-2.5 text-xs text-slate-600 hover:text-slate-900"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={parsedPresetResult.validCount === 0}
                      onClick={handleSubmitSavePreset}
                      className="h-8 px-3 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-md transition-colors"
                    >
                      예시 저장
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* User Saved Presets */}
            {savedPresets.length > 0 ? (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-500">내 저장 예시</div>
                <div className="flex flex-wrap gap-2">
                  {savedPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className="inline-flex items-center border border-blue-200 bg-white rounded-md overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadSavedPreset(preset)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-900 hover:bg-blue-50 transition-colors whitespace-nowrap shrink-0"
                        title={`${preset.name} (${preset.questionCount}문항 · ${preset.totalPoints}점) 불러오기`}
                      >
                        {preset.name}{' '}
                        <span className="font-mono-num text-slate-500">
                          ({preset.questionCount}문항)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPresetPendingDelete(preset)}
                        title="저장 예시 삭제"
                        aria-label={`${preset.name} 삭제`}
                        className="px-1.5 py-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 border-l border-blue-100 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              !showPresetForm && (
                <p className="text-xs text-slate-500">
                  저장된 예시가 없습니다. <strong className="font-medium text-slate-700">+ 내 엑셀 저장</strong>을 눌러 시험지를 이름과 함께 저장해 두세요.
                </p>
              )
            )}
          </div>

          {/* Paste Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="excel-paste-area"
                className="text-xs font-medium text-slate-700 flex items-center gap-1.5"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-slate-500" />
                <span>붙여넣기 영역 (헤더 포함·미포함 모두 자동 인식)</span>
              </label>
              {pasteText && (
                <button
                  type="button"
                  onClick={() => setPasteText('')}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  입력 지우기
                </button>
              )}
            </div>
            <textarea
              id="excel-paste-area"
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`문항\t영역\t세부항목\t정답\t배점\n1\t독서\t사실적 독해\t3\t4\n2\t독서\t추론적 독해\t5\t6\n3\t문법\t음운 변동\t1\t5`}
              className="w-full p-3 text-xs font-mono-num bg-slate-50 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
            />
          </div>

          {/* Live Parse Preview */}
          {pasteText.trim().length > 0 && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-700">
                  <span className="font-semibold text-emerald-700 font-mono-num">
                    정상 {parsedResult.validCount}건
                  </span>
                  {parsedResult.errorCount > 0 && (
                    <>
                      <span className="mx-1.5 text-slate-300">/</span>
                      <span className="font-semibold text-red-600 font-mono-num">
                        오류 {parsedResult.errorCount}건
                      </span>
                    </>
                  )}
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span className="text-slate-500">
                    {parsedResult.detectedHeader ? '헤더 자동 매핑됨' : '순서 기반 인식'}
                  </span>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-2.5 py-1 text-xs rounded transition-colors ${
                      importMode === 'replace'
                        ? 'bg-white text-slate-900 font-medium shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    덮어쓰기
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('append')}
                    className={`px-2.5 py-1 text-xs rounded transition-colors ${
                      importMode === 'append'
                        ? 'bg-white text-slate-900 font-medium shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    뒤에 추가
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-md">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="py-2 px-2.5 font-medium">문항</th>
                      <th className="py-2 px-2.5 font-medium">영역</th>
                      <th className="py-2 px-2.5 font-medium">세부항목</th>
                      <th className="py-2 px-2.5 font-medium">정답</th>
                      <th className="py-2 px-2.5 font-medium text-right">배점</th>
                      <th className="py-2 px-2.5 font-medium">상태</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedResult.previews.map((row) => (
                      <tr
                        key={`${row.rowIndex}_${row.rawLine}`}
                        className={row.isValid ? 'bg-white' : 'bg-red-50/60'}
                      >
                        <td className="py-1.5 px-2.5 font-mono-num">{row.number}</td>
                        <td className="py-1.5 px-2.5 truncate max-w-[80px]">{row.domain}</td>
                        <td className="py-1.5 px-2.5 truncate max-w-[100px]">{row.subtopic}</td>
                        <td className="py-1.5 px-2.5 font-mono-num">{row.correctAnswer || '-'}</td>
                        <td className="py-1.5 px-2.5 font-mono-num text-right">{row.points}</td>
                        <td className="py-1.5 px-2.5">
                          {row.isValid ? (
                            <span className="text-emerald-700 font-medium">정상</span>
                          ) : (
                            <span className="text-red-600 font-medium" title={row.errorReason}>
                              오류
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                disabled={parsedResult.validCount === 0}
                onClick={handleApplyParsed}
                className="w-full h-10 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-medium rounded-md transition-colors"
              >
                {parsedResult.validCount}개 문항 자동 등록하기
              </button>
            </div>
          )}

          {importFeedback && (
            <div className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2.5">
              {importFeedback}
            </div>
          )}

          {/* Format reference */}
          <div className="border-t border-slate-100 pt-4 text-xs text-slate-500 space-y-1.5">
            <div className="font-medium text-slate-700">지원하는 입력 팁</div>
            <ul className="space-y-1 list-disc list-inside">
              <li>열 순서가 달라도 1행 헤더(문항/영역/세부항목/정답/배점)가 있으면 자동 매핑됩니다.</li>
              <li>정답에 원문자(①~⑤)나 복수 정답 구분자(|, 예: <span className="font-mono-num">apple|사과</span>)를 쓸 수 있습니다.</li>
              <li>서술형 문항은 정답에 <span className="font-mono-num">O</span>(또는 <span className="font-mono-num">서술형</span>)를 입력하면 채점 시 <span className="font-mono-num">O/X</span>를 대소문자 구분 없이 채점합니다.</li>
              <li>배점에 &ldquo;3점&rdquo;처럼 문자가 섞여 있어도 숫자만 자동 추출됩니다.</li>
            </ul>
          </div>
        </section>

        {/* Right: Editable Registered Questions Table */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                등록된 문항 목록
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                각 셀을 클릭해 문항 정보와 배점을 직접 수정할 수 있습니다.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {activeExam.questions.length > 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateQuestions([])}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 border border-slate-200 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>전체 비우기</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleAddRow}
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>문항 추가</span>
              </button>
            </div>
          </div>

          {activeExam.questions.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-lg py-16 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700">
                아직 등록된 문항이 없습니다.
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                왼쪽 붙여넣기 영역에 엑셀 표를 붙여넣거나, 빠른 예시를 불러와 바로 채점을 시작해 보세요.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-medium w-20">문항</th>
                    <th className="py-2.5 px-3 font-medium min-w-[110px]">영역</th>
                    <th className="py-2.5 px-3 font-medium min-w-[150px]">세부항목</th>
                    <th className="py-2.5 px-3 font-medium min-w-[100px]">정답</th>
                    <th className="py-2.5 px-3 font-medium w-24 text-right">배점</th>
                    <th className="py-2.5 px-2 w-10 text-center" aria-label="삭제" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeExam.questions.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50/70">
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={q.number}
                          onChange={(e) => handleUpdateRow(q.id, 'number', e.target.value)}
                          aria-label="문항 번호"
                          className="w-full h-8 px-2 text-xs font-mono-num bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={q.domain}
                          onChange={(e) => handleUpdateRow(q.id, 'domain', e.target.value)}
                          aria-label="영역"
                          className="w-full h-8 px-2 text-xs bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={q.subtopic}
                          onChange={(e) => handleUpdateRow(q.id, 'subtopic', e.target.value)}
                          aria-label="세부항목"
                          className="w-full h-8 px-2 text-xs bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="text"
                          value={q.correctAnswer}
                          onChange={(e) =>
                            handleUpdateRow(q.id, 'correctAnswer', e.target.value)
                          }
                          aria-label="정답"
                          placeholder="정답 입력"
                          className="w-full h-8 px-2 text-xs font-mono-num font-medium text-blue-700 bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={q.points}
                          onChange={(e) => handleUpdateRow(q.id, 'points', e.target.value)}
                          aria-label="배점"
                          className="w-full h-8 px-2 text-xs font-mono-num text-right bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none"
                        />
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(q.id)}
                          title="문항 삭제"
                          className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Delete Saved Preset Confirmation Modal */}
      {presetPendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-preset-modal-title"
          onClick={() => setPresetPendingDelete(null)}
        >
          <div
            className="w-full max-w-sm bg-white border border-slate-200 rounded-lg shadow-lg p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3
                id="delete-preset-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                저장된 예시를 삭제할까요?
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                <strong className="font-semibold text-slate-900">
                  {presetPendingDelete.name}
                </strong>
                <span className="font-mono-num text-xs text-slate-500 ml-1">
                  ({presetPendingDelete.questionCount}문항)
                </span>
                을(를) 빠른 예시 목록에서 삭제합니다. 삭제한 예시는 복구할 수 없습니다.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPresetPendingDelete(null)}
                className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeletePreset(presetPendingDelete.id);
                  setPresetPendingDelete(null);
                  setImportFeedback('저장된 예시가 삭제되었습니다.');
                  setTimeout(() => setImportFeedback(null), 3000);
                }}
                className="h-9 px-4 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
              >
                삭제하기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
