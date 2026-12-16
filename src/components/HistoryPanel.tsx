import React, { useMemo, useState } from 'react';
import { Download, FileText, Search, Trash2 } from 'lucide-react';
import { StudentSubmission } from '../types/grading';
import { exportSubmissionToCsv, getAchievementTier, getTierLabel } from '../utils/gradingEngine';

interface HistoryPanelProps {
  submissions: StudentSubmission[];
  onOpenReport: (submission: StudentSubmission) => void;
  onDeleteSubmission: (id: string) => void;
  onGoToGrading: () => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  submissions,
  onOpenReport,
  onDeleteSubmission,
  onGoToGrading,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [examFilter, setExamFilter] = useState('all');

  const examTitles = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.examTitle))),
    [submissions]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (examFilter !== 'all' && s.examTitle !== examFilter) return false;
      if (!q) return true;
      return (
        s.studentName.toLowerCase().includes(q) ||
        s.studentGroup.toLowerCase().includes(q) ||
        s.examTitle.toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, examFilter]);

  const aggregate = useMemo(() => {
    if (filtered.length === 0) return null;
    const avgPct =
      filtered.reduce((sum, s) => sum + s.overallPercentage, 0) / filtered.length;
    const highest = Math.max(...filtered.map((s) => s.overallPercentage));
    return {
      count: filtered.length,
      avgPct: Math.round(avgPct * 10) / 10,
      highest: Math.round(highest * 10) / 10,
    };
  }, [filtered]);

  if (submissions.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          저장된 채점 기록이 없습니다.
        </h2>
        <p className="text-sm text-slate-500">
          답안을 입력하고 채점을 완료하면 학생별 성적표가 이곳에 자동으로 보관됩니다.
        </p>
        <button
          type="button"
          onClick={onGoToGrading}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
        >
          첫 답안 채점하기
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filter & Summary Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              채점 기록 및 학생별 성적표 보관함
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              저장된 학생별 성적표를 다시 열어보거나 CSV 파일로 내보낼 수 있습니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="학생명, 소속, 시험명 검색"
                className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 w-52"
              />
            </div>

            <select
              value={examFilter}
              onChange={(e) => setExamFilter(e.target.value)}
              aria-label="시험 필터"
              className="h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="all">전체 시험 ({submissions.length})</option>
              {examTitles.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {aggregate && (
          <div className="pt-4 border-t border-slate-100 grid grid-cols-3 gap-6">
            <div>
              <div className="text-xs text-slate-500">조회 건수</div>
              <div className="font-mono-num text-lg font-semibold text-slate-900 mt-0.5">
                {aggregate.count}건
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">평균 달성률</div>
              <div className="font-mono-num text-lg font-semibold text-blue-700 mt-0.5">
                {aggregate.avgPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">최고 달성률</div>
              <div className="font-mono-num text-lg font-semibold text-emerald-700 mt-0.5">
                {aggregate.highest.toFixed(1)}%
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Records Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">학생명 / 소속</th>
                <th className="py-3 px-4 font-medium">시험명</th>
                <th className="py-3 px-4 font-medium">응시일</th>
                <th className="py-3 px-4 font-medium text-right">점수</th>
                <th className="py-3 px-4 font-medium text-right">달성률</th>
                <th className="py-3 px-4 font-medium text-right">성취</th>
                <th className="py-3 px-4 font-medium text-right">작업</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((sub) => {
                const tier = getAchievementTier(sub.overallPercentage);
                return (
                  <tr
                    key={sub.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{sub.studentName}</div>
                      <div className="text-xs text-slate-500">{sub.studentGroup}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-[260px] truncate">
                      {sub.examTitle}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs text-slate-500">
                      {sub.examDate}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-right text-slate-800">
                      <span className="font-semibold">{sub.totalEarned}</span>
                      <span className="text-slate-400"> / {sub.totalMax}</span>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-right font-semibold text-slate-900">
                      {sub.overallPercentage.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-medium">
                      <span
                        className={
                          tier === 'excellent'
                            ? 'text-emerald-700'
                            : tier === 'proficient'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                        }
                      >
                        {getTierLabel(tier)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenReport(sub)}
                          className="h-8 px-2.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>성적표</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSubmissionToCsv(sub)}
                          title="CSV 저장"
                          className="h-8 px-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSubmission(sub.id)}
                          title="기록 삭제"
                          className="h-8 px-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
