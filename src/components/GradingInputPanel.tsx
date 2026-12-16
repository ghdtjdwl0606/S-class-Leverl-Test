import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardPaste, Eraser } from 'lucide-react';
import { ExamTemplate, GradingOptions, StudentSubmission } from '../types/grading';
import { parseBulkAnswers } from '../utils/excelParser';
import { DEFAULT_GRADING_OPTIONS, gradeExamSubmission } from '../utils/gradingEngine';

interface GradingInputPanelProps {
  exam: ExamTemplate;
  onBackToSetup: () => void;
  onGraded: (submission: StudentSubmission) => void;
}

export const GradingInputPanel: React.FC<GradingInputPanelProps> = ({
  exam,
  onBackToSetup,
  onGraded,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const [studentName, setStudentName] = useState('');
  const [studentGroup, setStudentGroup] = useState('');
  const [examDate, setExamDate] = useState(today);
  const [teacherNote, setTeacherNote] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [options, setOptions] = useState<GradingOptions>(DEFAULT_GRADING_OPTIONS);
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);

  const answeredCount = useMemo(
    () => exam.questions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length,
    [exam.questions, answers]
  );

  const totalMaxPoints = useMemo(
    () => exam.questions.reduce((sum, q) => sum + q.points, 0),
    [exam.questions]
  );

  const focusQuestionAt = (targetIndex: number) => {
    if (targetIndex < 0) return;
    if (targetIndex >= exam.questions.length) {
      submitButtonRef.current?.focus();
      return;
    }
    const targetQuestion = exam.questions[targetIndex];
    const targetInput = inputRefs.current[targetQuestion.id];
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
    }
  };

  const handleAnswerKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (index < exam.questions.length - 1) {
        focusQuestionAt(index + 1);
      } else if (e.key === 'Enter') {
        submitButtonRef.current?.focus();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (index > 0) {
        focusQuestionAt(index - 1);
      }
    }
  };

  const handleApplyBulk = () => {
    const parsed = parseBulkAnswers(bulkText, exam.questions.length);
    if (parsed.length === 0) return;

    const nextAnswers: Record<string, string> = { ...answers };
    exam.questions.forEach((q, idx) => {
      if (parsed[idx] !== undefined) {
        nextAnswers[q.id] = parsed[idx];
      }
    });
    setAnswers(nextAnswers);
    setBulkText('');
    setShowBulkPaste(false);
  };


  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submission = gradeExamSubmission({
      exam,
      studentName,
      studentGroup,
      examDate,
      teacherNote,
      answers,
      options,
    });
    onGraded(submission);
  };

  if (exam.questions.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
        <p className="text-base font-semibold text-slate-900">
          등록된 문항이 없어 채점을 진행할 수 없습니다.
        </p>
        <p className="text-sm text-slate-500">
          먼저 &ldquo;문항 등록&rdquo; 탭에서 엑셀 문항을 붙여넣거나 문항을 추가해 주세요.
        </p>
        <button
          type="button"
          onClick={onBackToSetup}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
        >
          문항 등록하러 가기
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column: Student Info, Bulk Paste & Grading Options */}
      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-2">
                <span>{exam.title || '제목 없는 시험'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{exam.questions.length}문항</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">총 {totalMaxPoints}점</span>
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mt-1">
                응시자 정보 및 채점 설정
              </h2>
            </div>

            <button
              type="button"
              onClick={onBackToSetup}
              className="h-8 px-2.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>문항 수정</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="student-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                학생 이름
              </label>
              <input
                id="student-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="예: 김민준"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="student-group" className="block text-xs font-medium text-slate-600 mb-1.5">
                반 / 학년 / 소속
              </label>
              <input
                id="student-group"
                type="text"
                value={studentGroup}
                onChange={(e) => setStudentGroup(e.target.value)}
                placeholder="예: 고2 A반"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="exam-date" className="block text-xs font-medium text-slate-600 mb-1.5">
                응시일
              </label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono-num bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="teacher-note" className="block text-xs font-medium text-slate-600 mb-1.5">
                선생님 코멘트 (선택)
              </label>
              <input
                id="teacher-note"
                type="text"
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder="성적표 하단 표시"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {/* Grading rules */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-slate-600">
            <div className="font-medium text-slate-800">채점 기준</div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.ignoreCase}
                onChange={(e) => setOptions((o) => ({ ...o, ignoreCase: e.target.checked }))}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>영문 대소문자 구분 없음 (서술형 O/X는 항상 대소문자 무관)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.normalizeCircledNumbers}
                onChange={(e) =>
                  setOptions((o) => ({ ...o, normalizeCircledNumbers: e.target.checked }))
                }
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>원문자(①~⑤) 숫자 자동 변환</span>
            </label>
          </div>

          {/* Utility actions */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkPaste((v) => !v)}
              className={`h-9 px-3 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                showBulkPaste
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>답안 일괄 붙여넣기</span>
            </button>
          </div>

          {showBulkPaste && (
            <div className="border border-slate-200 bg-slate-50 rounded-md p-3.5 space-y-2.5">
              <div className="text-xs font-medium text-slate-800">
                답안 일괄 붙여넣기 (줄바꿈·공백·쉼표·연속 숫자 지원)
              </div>
              <textarea
                rows={3}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={`예: 3 2 5 1 4 o x\n또는 엑셀에서 답안 열을 복사해 붙여넣으세요.`}
                className="w-full p-2.5 text-xs font-mono-num bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkPaste(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleApplyBulk}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                >
                  답안 적용
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Direct Vertical Keyboard Answer Sheet */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              문항별 답안 직접 입력
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              <span className="font-mono-num text-slate-700">Enter</span> 또는{' '}
              <span className="font-mono-num text-slate-700">↑ / ↓</span> 방향키로 문항을 이동하며 입력하고, 서술형은{' '}
              <span className="font-mono-num text-slate-700">O / X</span>를 대소문자 구분 없이 입력하세요.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono-num text-slate-600">
              입력 완료{' '}
              <strong className="text-slate-900">
                {answeredCount}/{exam.questions.length}
              </strong>
            </span>
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="text-xs text-slate-500 hover:text-red-600 inline-flex items-center gap-1"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>초기화</span>
              </button>
            )}
          </div>
        </div>

        {/* Vertical Sheet Table */}
        <div className="border border-slate-200 rounded-md overflow-hidden">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-medium w-20">문항</th>
                <th className="py-2.5 px-3 font-medium">영역 · 세부항목</th>
                <th className="py-2.5 px-3 font-medium w-16 text-right">배점</th>
                <th className="py-2.5 px-4 font-medium w-44 text-right">답안 입력</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {exam.questions.map((q, idx) => {
                const val = answers[q.id] ?? '';
                const isDescriptive =
                  q.domain.includes('서술') ||
                  q.subtopic.includes('서술') ||
                  ['o', 'o/x', 'ox', '서술', '서술형'].includes(
                    q.correctAnswer.trim().toLowerCase()
                  );

                return (
                  <tr
                    key={q.id}
                    className="transition-colors hover:bg-slate-50/70 focus-within:bg-blue-50/45"
                  >
                    <td className="py-2 px-4 font-mono-num font-semibold text-slate-900">
                      {q.number}번
                    </td>
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-900 text-sm">{q.subtopic}</div>
                      <div className="text-xs text-slate-500">
                        {q.domain}
                        {isDescriptive && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="text-blue-700 font-medium">서술형 (O/X)</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 font-mono-num text-xs text-slate-500 text-right">
                      {q.points}점
                    </td>
                    <td className="py-2 px-4 text-right">
                      <input
                        ref={(el) => {
                          inputRefs.current[q.id] = el;
                        }}
                        type="text"
                        value={val}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        onKeyDown={(e) => handleAnswerKeyDown(e, idx)}
                        placeholder={isDescriptive ? 'O 또는 X' : '답안 입력'}
                        aria-label={`${q.number}번 답안 입력`}
                        autoComplete="off"
                        className="w-36 h-9 px-3 text-sm font-mono-num text-center bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 placeholder:text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Submit Bar */}
        <div className="pt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-500">
            미입력 문항은 0점(오답) 처리됩니다.
          </div>
          <button
            ref={submitButtonRef}
            type="submit"
            className="h-11 px-6 bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600/40 text-white text-sm font-semibold rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>자동 채점하고 성적표 만들기</span>
          </button>
        </div>
      </section>
    </form>
  );
};
