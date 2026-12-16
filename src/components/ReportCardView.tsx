import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileDown,
  Loader2,
  Printer,
} from 'lucide-react';
import { StudentSubmission } from '../types/grading';
import {
  exportSubmissionToCsv,
  generateDiagnosticSummary,
  getAchievementTier,
  getTierLabel,
} from '../utils/gradingEngine';
import {
  A4_CONTENT_HEIGHT_PX,
  A4_PADDING_PX,
  A4_WIDTH_PX,
  buildPdfFromCapturedPages,
  CapturedReportPage,
  captureReportPages,
  PDF_MIN_SINGLE_PAGE_SCALE,
} from '../utils/pdfExporter';
import { DomainRadarChart, SubtopicCharts } from './SubtopicCharts';

interface ReportCardViewProps {
  submission: StudentSubmission | null;
  onGradeAnother: () => void;
  onGoToSetup: () => void;
}

export const ReportCardView: React.FC<ReportCardViewProps> = ({
  submission,
  onGradeAnother,
  onGoToSetup,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const [printPages, setPrintPages] = useState<CapturedReportPage[]>([]);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [splitDiagnosticPage, setSplitDiagnosticPage] = useState(false);

  const measureFullRef = useRef<HTMLDivElement | null>(null);
  const pdfSinglePageRef = useRef<HTMLDivElement | null>(null);
  const pdfPage1Ref = useRef<HTMLDivElement | null>(null);
  const pdfPage2Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!submission || !measureFullRef.current) return;
    const raf = requestAnimationFrame(() => {
      if (!measureFullRef.current) return;
      const totalHeight = measureFullRef.current.scrollHeight;
      const requiredScale = Math.min(1, A4_CONTENT_HEIGHT_PX / Math.max(1, totalHeight));
      // If shrinking onto 1 page would drop body text (10.5pt) to <= 9pt, split Diagnostic to Page 2
      setSplitDiagnosticPage(requiredScale <= PDF_MIN_SINGLE_PAGE_SCALE);
    });
    return () => cancelAnimationFrame(raf);
  }, [submission]);

  if (!submission) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          아직 생성된 성적표가 없습니다.
        </h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          문항을 등록한 뒤 학생 답안을 입력하면 자동 채점 결과와 세부항목별 성취도 그래프 성적표가 생성됩니다.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToSetup}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
          >
            문항 등록 확인
          </button>
          <button
            type="button"
            onClick={onGradeAnother}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
          >
            답안 입력 및 채점하기
          </button>
        </div>
      </div>
    );
  }

  const overallTier = getAchievementTier(submission.overallPercentage);
  const diagnostic = generateDiagnosticSummary(submission);

  const getPdfFilename = () => {
    const safeStudent = submission.studentName.replace(/[\\/:*?"<>|]/g, '_');
    const safeExam = submission.examTitle.replace(/[\\/:*?"<>|]/g, '_');
    return `${safeStudent}_${safeExam}_성적표.pdf`;
  };

  const resolvePdfPageElements = () => {
    let useTwoPages = splitDiagnosticPage;
    if (measureFullRef.current) {
      const totalHeight = measureFullRef.current.scrollHeight;
      const requiredScale = Math.min(1, A4_CONTENT_HEIGHT_PX / Math.max(1, totalHeight));
      useTwoPages = requiredScale <= PDF_MIN_SINGLE_PAGE_SCALE;
      setSplitDiagnosticPage(useTwoPages);
    }

    const pages: HTMLElement[] = [];
    if (useTwoPages) {
      if (pdfPage1Ref.current) pages.push(pdfPage1Ref.current);
      if (pdfPage2Ref.current) pages.push(pdfPage2Ref.current);
    } else if (pdfSinglePageRef.current) {
      pages.push(pdfSinglePageRef.current);
    }

    return { pages, useTwoPages };
  };

  const handleDownloadPdf = async (reasonNotice?: string) => {
    if (isExportingPdf || isPreparingPrint) return;
    setIsExportingPdf(true);
    setPdfFeedback(null);

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const { pages, useTwoPages } = resolvePdfPageElements();
      const captured = await captureReportPages(pages);
      buildPdfFromCapturedPages(captured, getPdfFilename());

      setPdfFeedback(
        reasonNotice ??
          (useTwoPages
            ? '글자 크기(9pt 이상) 유지를 위해 2페이지 PDF로 저장되었습니다.'
            : '1페이지 A4 PDF 파일이 저장되었습니다.')
      );
    } catch {
      setPdfFeedback('PDF 생성 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setIsExportingPdf(false);
      setTimeout(() => setPdfFeedback(null), 5000);
    }
  };

  const handlePrint = async () => {
    if (isExportingPdf || isPreparingPrint) return;
    setIsPreparingPrint(true);
    setPdfFeedback(null);

    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const { pages } = resolvePdfPageElements();
      const captured = await captureReportPages(pages);
      setPrintPages(captured);

      // Wait for React to mount <img> tags and decode image data before calling window.print()
      await Promise.all(
        captured.map(
          (p) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.onload = () => resolve();
              img.onerror = () => resolve();
              img.src = p.dataUrl;
            })
        )
      );
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      let beforePrintFired = false;
      const onBeforePrint = () => {
        beforePrintFired = true;
      };
      const onAfterPrint = () => {
        setPrintPages([]);
      };
      window.addEventListener('beforeprint', onBeforePrint, { once: true });
      window.addEventListener('afterprint', onAfterPrint, { once: true });

      try {
        window.print();
      } catch {
        // Blocked in sandboxed iframe
      }

      setTimeout(() => {
        window.removeEventListener('beforeprint', onBeforePrint);
        if (!beforePrintFired) {
          window.removeEventListener('afterprint', onAfterPrint);
          setPrintPages([]);
          buildPdfFromCapturedPages(captured, getPdfFilename());
          setPdfFeedback(
            '미리보기 환경에서 브라우저 인쇄 창이 제한되어 PDF 파일로 바로 저장했습니다.'
          );
          setTimeout(() => setPdfFeedback(null), 5000);
        }
      }, 300);
    } catch {
      setPdfFeedback('인쇄 화면 준비 중 오류가 발생했습니다. 다시 시도해 주세요.');
      setTimeout(() => setPdfFeedback(null), 5000);
    } finally {
      setIsPreparingPrint(false);
    }
  };

  const showDomainRadar = submission.domainStats.length >= 3;
  const domainNamesText =
    submission.domainStats.map((d) => d.domain).join(', ') || '-';

  const renderReportHeader = (compactForPdf = false) => (
    <header className={`border-b border-slate-200 ${compactForPdf ? 'pb-4' : 'pb-6'}`}>
      {showDomainRadar ? (
        <div
          className={`grid ${
            compactForPdf
              ? 'grid-cols-12 gap-5 items-center'
              : 'grid-cols-1 lg:grid-cols-12 gap-6 items-center'
          }`}
        >
          {/* Left: Student/Exam Title + Overall Score & Achievement Tier */}
          <div className={compactForPdf ? 'col-span-6 space-y-4' : 'lg:col-span-6 space-y-5'}>
            <div>
              <div className="text-xs font-medium text-blue-700 tracking-wide">
                개인별 학습 성취도 성적표
              </div>
              <h1
                className={`${
                  compactForPdf ? 'text-xl' : 'text-2xl sm:text-3xl'
                } font-bold text-slate-900 mt-1`}
              >
                {submission.examTitle}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="font-semibold text-slate-900">
                  {submission.studentName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{submission.studentGroup}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{submission.examDate}</span>
              </div>
            </div>

            <div
              className={`border-t border-slate-100 ${
                compactForPdf ? 'pt-3.5 grid-cols-2 gap-x-4 gap-y-3' : 'pt-5 grid-cols-2 gap-x-6 gap-y-4'
              } grid`}
            >
              <div>
                <div className="text-xs text-slate-500">종합 점수</div>
                <div
                  className={`font-mono-num ${
                    compactForPdf ? 'text-2xl' : 'text-3xl'
                  } font-bold text-slate-900 tracking-tight mt-0.5`}
                >
                  {submission.totalEarned}
                  <span className="text-sm font-normal text-slate-400">
                    {' '}
                    / {submission.totalMax}점
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">종합 성취 등급</div>
                <div
                  className={`${
                    compactForPdf ? 'text-2xl' : 'text-3xl'
                  } font-bold mt-0.5 ${
                    overallTier === 'excellent'
                      ? 'text-emerald-700'
                      : overallTier === 'proficient'
                        ? 'text-blue-700'
                        : 'text-amber-700'
                  }`}
                >
                  {getTierLabel(overallTier)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">기준: 80% 이상 우수</div>
              </div>

              <div>
                <div className="text-xs text-slate-500">정답 문항</div>
                <div
                  className={`font-mono-num ${
                    compactForPdf ? 'text-base' : 'text-lg'
                  } font-semibold text-slate-900 mt-0.5`}
                >
                  {submission.correctCount} / {submission.totalQuestions}문항
                </div>
                <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                  오답 {submission.totalQuestions - submission.correctCount}문항
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">평가 영역</div>
                <div
                  className={`${
                    compactForPdf ? 'text-sm' : 'text-base'
                  } font-semibold text-slate-900 mt-0.5 leading-snug break-keep`}
                >
                  {domainNamesText}
                </div>
                <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                  세부항목 {submission.subtopicStats.length}개
                </div>
              </div>
            </div>
          </div>

          {/* Right: Enlarged Domain Radar Graph */}
          <div
            className={`${
              compactForPdf ? 'col-span-6 p-2.5' : 'lg:col-span-6 p-3.5'
            } border border-slate-200 rounded-lg bg-white`}
          >
            <div className="flex items-center justify-between mb-0.5">
              <h2 className="text-xs font-semibold text-slate-900">
                영역별 균형 레이더 그래프
              </h2>
            </div>
            <DomainRadarChart
              items={submission.domainStats.slice(0, 10)}
              forPdf={compactForPdf}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-blue-700 tracking-wide">
                개인별 학습 성취도 성적표
              </div>
              <h1
                className={`${
                  compactForPdf ? 'text-xl' : 'text-2xl sm:text-3xl'
                } font-bold text-slate-900 mt-1`}
              >
                {submission.examTitle}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="font-semibold text-slate-900">
                  {submission.studentName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{submission.studentGroup}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{submission.examDate}</span>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs text-slate-500">종합 점수</div>
              <div
                className={`font-mono-num ${
                  compactForPdf ? 'text-2xl' : 'text-3xl sm:text-4xl'
                } font-bold text-slate-900 tracking-tight`}
              >
                {submission.totalEarned}
                <span className="text-base font-normal text-slate-400">
                  {' '}
                  / {submission.totalMax}점
                </span>
              </div>
            </div>
          </div>

          {/* 3-column Summary KPIs (no overall percentage rate) */}
          <div
            className={`${
              compactForPdf ? 'mt-4 pt-4 grid-cols-3 gap-4' : 'mt-6 pt-6 grid-cols-1 sm:grid-cols-3 gap-6'
            } border-t border-slate-100 grid`}
          >
            <div>
              <div className="text-xs text-slate-500">종합 성취 등급</div>
              <div
                className={`${
                  compactForPdf ? 'text-lg' : 'text-xl'
                } font-semibold mt-0.5 ${
                  overallTier === 'excellent'
                    ? 'text-emerald-700'
                    : overallTier === 'proficient'
                      ? 'text-blue-700'
                      : 'text-amber-700'
                }`}
              >
                {getTierLabel(overallTier)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">기준: 80% 이상 우수</div>
            </div>

            <div>
              <div className="text-xs text-slate-500">정답 문항</div>
              <div
                className={`font-mono-num ${
                  compactForPdf ? 'text-lg' : 'text-xl'
                } font-semibold text-slate-900 mt-0.5`}
              >
                {submission.correctCount} / {submission.totalQuestions}문항
              </div>
              <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                오답 {submission.totalQuestions - submission.correctCount}문항
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500">평가 영역</div>
              <div
                className={`${
                  compactForPdf ? 'text-base' : 'text-lg'
                } font-semibold text-slate-900 mt-0.5 leading-snug break-keep`}
              >
                {domainNamesText}
              </div>
              <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                세부항목 {submission.subtopicStats.length}개
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );

  const renderDiagnosticSection = (compactForPdf = false, forceTwoCols = false) => (
    <section
      className={`border-t border-slate-200 ${
        compactForPdf ? 'pt-5 space-y-3.5' : 'pt-8 space-y-5'
      } print-break-inside-avoid ${splitDiagnosticPage && !compactForPdf ? 'print-break-before' : ''}`}
    >
      <div>
        <h3 className={`${compactForPdf ? 'text-base' : 'text-lg'} font-semibold text-slate-900`}>
          학습 진단 및 보완 가이드
        </h3>
        <p className="text-sm text-slate-600 mt-1">
          {submission.teacherNote || diagnostic.headline}
        </p>
      </div>

      <div className={`grid ${forceTwoCols ? 'grid-cols-2 gap-4' : 'grid-cols-1 md:grid-cols-2 gap-6'}`}>
        {/* Strengths */}
        <div className={`border border-slate-200 rounded-lg ${compactForPdf ? 'p-4 space-y-2' : 'p-5 space-y-3'}`}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-sm font-semibold text-slate-900">
              강점 세부항목 (80% 이상)
            </h4>
            <span className="text-xs font-medium text-emerald-700">우수 영역</span>
          </div>
          {diagnostic.strengths.length === 0 ? (
            <p className="text-xs text-slate-500 py-1.5">
              80% 이상을 달성한 세부항목이 아직 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {diagnostic.strengths.map((st) => (
                <li
                  key={st.id}
                  className="py-1.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{st.subtopic}</span>
                    <span className="text-xs text-slate-500 ml-2">{st.domain}</span>
                  </div>
                  <span className="font-mono-num font-semibold text-emerald-700 shrink-0">
                    {st.percentage.toFixed(1)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Weaknesses */}
        <div className={`border border-slate-200 rounded-lg ${compactForPdf ? 'p-4 space-y-2' : 'p-5 space-y-3'}`}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-sm font-semibold text-slate-900">
              집중 보완 항목 (70% 미만)
            </h4>
            <span className="text-xs font-medium text-amber-700">복습 권장</span>
          </div>
          {diagnostic.weaknesses.length === 0 ? (
            <p className="text-xs text-slate-500 py-1.5">
              70% 미만의 취약 세부항목 없이 고르게 학습했습니다.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {diagnostic.weaknesses.map((st) => (
                <li
                  key={st.id}
                  className="py-1.5 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-900">{st.subtopic}</span>
                    <span className="text-xs text-slate-500 ml-2">{st.domain}</span>
                  </div>
                  <span className="font-mono-num font-semibold text-amber-700 shrink-0">
                    {st.percentage.toFixed(1)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      {/* Top Action Toolbar (hidden when printing) */}
      <div className="space-y-2 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={onGradeAnother}
            className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>다른 학생 답안 채점</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => exportSubmissionToCsv(submission)}
              className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>엑셀(CSV) 저장</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={isExportingPdf || isPreparingPrint}
              className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {isPreparingPrint ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>인쇄 준비 중...</span>
                </>
              ) : (
                <>
                  <Printer className="w-3.5 h-3.5" />
                  <span>성적표 인쇄</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf()}
              disabled={isExportingPdf || isPreparingPrint}
              className="h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-500 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>PDF 생성 중...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5" />
                  <span>PDF 파일 저장</span>
                </>
              )}
            </button>
          </div>
        </div>

        {pdfFeedback && (
          <div className="text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
            {pdfFeedback}
          </div>
        )}
      </div>

      {/* On-screen Interactive Report Card Container (hidden when printing so A4 sheet prints identically to PDF) */}
      <article className="bg-white border border-slate-200 rounded-lg p-6 sm:p-10 space-y-10 no-print">
        {renderReportHeader(false)}

        <SubtopicCharts
          subtopicStats={submission.subtopicStats}
          domainStats={submission.domainStats}
        />

        {renderDiagnosticSection(false, false)}
      </article>

      {/* Dedicated A4 Print Sheet (matches PDF 파일 저장 output identically) */}
      <div className="print-only-sheet bg-white text-slate-900">
        {printPages.length > 0 ? (
          printPages.map((page, idx) => {
            const renderedHeightMm = (page.height / page.width) * 210;
            const imgWidthMm =
              renderedHeightMm <= 296 ? 210 : (296 / renderedHeightMm) * 210;
            return (
              <div
                key={idx}
                className={`w-[210mm] h-[296mm] bg-white flex items-start justify-center overflow-hidden ${
                  idx < printPages.length - 1 ? 'print-break-after' : ''
                }`}
              >
                <img
                  src={page.dataUrl}
                  alt={`${submission.studentName} 성적표 ${idx + 1}페이지`}
                  style={{ width: `${imgWidthMm}mm`, height: 'auto' }}
                />
              </div>
            );
          })
        ) : (
          <div
            className="bg-white text-slate-900 mx-auto"
            style={{ width: `${A4_WIDTH_PX}px`, padding: `${A4_PADDING_PX}px`, fontSize: '14px' }}
          >
            <div className="space-y-6">
              {renderReportHeader(true)}
              <SubtopicCharts
                subtopicStats={submission.subtopicStats}
                domainStats={submission.domainStats}
                forPdf
              />
              {splitDiagnosticPage ? (
                <div className="print-break-before">
                  {renderDiagnosticSection(false, true)}
                </div>
              ) : (
                renderDiagnosticSection(true, true)
              )}
            </div>
          </div>
        )}
      </div>

      {/* Offscreen A4 Print/PDF Measurement & Capture Containers (fixed 794px A4 width, 14px = 10.5pt base) */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 pointer-events-none select-none no-print"
        style={{ width: `${A4_WIDTH_PX}px`, fontSize: '14px' }}
      >
        {/* 1) Full Combined Measurement & Single-Page Capture */}
        <div
          ref={(el) => {
            pdfSinglePageRef.current = el;
          }}
          className="bg-white text-slate-900"
          style={{ width: `${A4_WIDTH_PX}px`, padding: `${A4_PADDING_PX}px` }}
        >
          <div ref={measureFullRef} className="space-y-6">
            {renderReportHeader(true)}
            <SubtopicCharts
              subtopicStats={submission.subtopicStats}
              domainStats={submission.domainStats}
              forPdf
            />
            {renderDiagnosticSection(true, true)}
          </div>
        </div>

        {/* 2) Page 1 Only (when >9pt threshold triggers 2-page split) */}
        <div
          ref={pdfPage1Ref}
          className="bg-white text-slate-900 space-y-6"
          style={{ width: `${A4_WIDTH_PX}px`, padding: `${A4_PADDING_PX}px` }}
        >
          {renderReportHeader(true)}
          <SubtopicCharts
            subtopicStats={submission.subtopicStats}
            domainStats={submission.domainStats}
            forPdf
          />
        </div>

        {/* 3) Page 2 Only: Compact Student Banner + Full-Size Learning Diagnostic Guide */}
        <div
          ref={pdfPage2Ref}
          className="bg-white text-slate-900 space-y-6"
          style={{ width: `${A4_WIDTH_PX}px`, padding: `${A4_PADDING_PX}px` }}
        >
          <div className="flex items-end justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-medium text-blue-700">
                개인별 학습 성취도 성적표 · 진단 요약 (2 / 2)
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {submission.examTitle}
              </h2>
              <div className="text-xs text-slate-600 mt-1 flex items-center gap-2">
                <span className="font-semibold text-slate-900">{submission.studentName}</span>
                <span>·</span>
                <span>{submission.studentGroup}</span>
                <span>·</span>
                <span className="font-mono-num">{submission.examDate}</span>
              </div>
            </div>
            <div className="text-right font-mono-num">
              <div className="text-xs text-slate-500">종합 점수</div>
              <div className="text-xl font-bold text-slate-900">
                {submission.totalEarned} / {submission.totalMax}점
              </div>
            </div>
          </div>

          {renderDiagnosticSection(false, true)}
        </div>
      </div>
    </div>
  );
};
