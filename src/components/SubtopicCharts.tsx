import React from 'react';
import { DomainStat, SubtopicStat } from '../types/grading';
import { getAchievementTier, getTierLabel } from '../utils/gradingEngine';

interface SubtopicChartsProps {
  subtopicStats: SubtopicStat[];
  domainStats: DomainStat[];
  forPdf?: boolean;
}

function getBarColorClass(tier: SubtopicStat['tier']): string {
  switch (tier) {
    case 'excellent':
      return 'bg-emerald-600';
    case 'proficient':
      return 'bg-blue-600';
    case 'needsFocus':
      return 'bg-amber-600';
  }
}

function getTierTextClass(tier: SubtopicStat['tier']): string {
  switch (tier) {
    case 'excellent':
      return 'text-emerald-700';
    case 'proficient':
      return 'text-blue-700';
    case 'needsFocus':
      return 'text-amber-700';
  }
}

function getBarHex(tier: SubtopicStat['tier']): string {
  switch (tier) {
    case 'excellent':
      return '#059669';
    case 'proficient':
      return '#2563EB';
    case 'needsFocus':
      return '#D97706';
  }
}

export const SubtopicCharts: React.FC<SubtopicChartsProps> = ({
  subtopicStats,
  domainStats,
  forPdf = false,
}) => {
  if (subtopicStats.length === 0) {
    return (
      <div className="border border-slate-200 bg-white rounded-lg p-8 text-center text-sm text-slate-500">
        분석할 세부항목 데이터가 없습니다.
      </div>
    );
  }

  return (
    <section className={forPdf ? 'space-y-3.5' : 'space-y-5'}>
      {/* Section Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 ${
          forPdf ? 'pb-2.5' : 'pb-4'
        }`}
      >
        <div>
          <h3 className={forPdf ? 'text-base font-semibold text-slate-900' : 'text-lg font-semibold text-slate-900'}>
            세부항목별 성취도 그래프
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            영역별로 구분된 각 세부항목의 배점 대비 득점률(%)과 목표 기준선(80%)
          </p>
        </div>
        <span className="text-xs font-mono-num text-slate-500">
          {domainStats.length}개 영역 · {subtopicStats.length}개 세부항목
        </span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-emerald-600 inline-block rounded-xs" aria-hidden="true" />
          <span>우수 (80% 이상)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-blue-600 inline-block rounded-xs" aria-hidden="true" />
          <span>보통 (60~79%)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-amber-600 inline-block rounded-xs" aria-hidden="true" />
          <span>보완 필요 (60% 미만)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 border-t-2 border-dashed border-slate-500 inline-block" aria-hidden="true" />
          <span>목표 기준선 (80%)</span>
        </span>
      </div>

      {/* Fixed Question-Order Horizontal Percentage Bar Graph Grouped by Domain */}
      <div className={forPdf ? 'space-y-3.5' : 'space-y-6'}>
        {/* Top Axis Scale */}
        <div
          className={`hidden sm:grid ${
            forPdf ? 'grid-cols-[152px_1fr_78px]' : 'grid-cols-[190px_1fr_92px]'
          } items-end pb-1 border-b border-slate-200`}
        >
          <div className="text-xs font-medium text-slate-500">영역 · 세부항목</div>
          <div className="relative h-4 text-[11px] font-mono-num text-slate-400">
            <span className="absolute left-0 -translate-x-1/2">0%</span>
            <span className="absolute left-1/4 -translate-x-1/2">25%</span>
            <span className="absolute left-1/2 -translate-x-1/2">50%</span>
            <span className="absolute left-3/4 -translate-x-1/2">75%</span>
            <span className="absolute left-[80%] -translate-x-1/2 text-slate-700 font-medium">
              80%
            </span>
            <span className="absolute right-0 translate-x-1/2">100%</span>
          </div>
          <div className="text-right text-xs font-medium text-slate-500">달성률</div>
        </div>

        {domainStats.map((domain) => (
          <div key={domain.domain} className="space-y-1 print-break-inside-avoid">
            {/* Domain Group Header */}
            <div
              className={`flex items-center justify-between gap-3 ${
                forPdf ? 'py-1.5 px-2.5' : 'py-2 px-3'
              } bg-slate-50 border border-slate-200 rounded-md`}
            >
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 truncate">
                  {domain.domain}
                </h4>
                <span className="text-xs text-slate-500 font-mono-num shrink-0">
                  {domain.correctCount}/{domain.totalQuestions}문항
                </span>
              </div>
              <div className="flex items-baseline gap-2 font-mono-num shrink-0">
                <span className="text-xs text-slate-500">
                  {domain.earnedPoints}/{domain.maxPoints}점
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {domain.percentage.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Subtopics inside this Domain (in question order) */}
            <div className="divide-y divide-slate-100">
              {domain.subtopics.map((item) => (
                <div
                  key={item.id}
                  className={`${
                    forPdf
                      ? 'py-1.5 px-0.5 grid grid-cols-[152px_1fr_78px] gap-3'
                      : 'py-2.5 px-1 grid grid-cols-1 sm:grid-cols-[190px_1fr_92px] gap-2 sm:gap-4'
                  } items-center hover:bg-slate-50/70 transition-colors`}
                >
                  {/* Subtopic Label */}
                  <div className="min-w-0 pr-2">
                    <div className="text-sm font-medium text-slate-900 truncate" title={item.subtopic}>
                      {item.subtopic}
                    </div>
                    <div className="text-xs text-slate-500 font-mono-num mt-0.5">
                      {item.earnedPoints}/{item.maxPoints}점 · {item.correctCount}/{item.totalQuestions}문항
                    </div>
                  </div>

                  {/* Bar Track */}
                  <div className="relative h-7 bg-slate-100 rounded-sm overflow-visible">
                    <div className="absolute inset-y-0 left-1/4 border-l border-slate-200/80 pointer-events-none" />
                    <div className="absolute inset-y-0 left-1/2 border-l border-slate-200/80 pointer-events-none" />
                    <div className="absolute inset-y-0 left-3/4 border-l border-slate-200/80 pointer-events-none" />
                    <div
                      className="absolute inset-y-0 left-[80%] border-l border-dashed border-slate-500/70 z-10 pointer-events-none"
                      aria-hidden="true"
                    />

                    <div
                      className={`h-full rounded-sm transition-all duration-300 ${getBarColorClass(
                        item.tier
                      )} flex items-center justify-end pr-2`}
                      style={{ width: `${Math.max(item.percentage, 0)}%` }}
                    >
                      {item.percentage >= 24 && (
                        <span className="text-[11px] font-mono-num font-medium text-white">
                          {item.percentage.toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Percentage & Tier Label */}
                  <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1">
                    <span className="font-mono-num text-sm font-semibold text-slate-900">
                      {item.percentage.toFixed(1)}%
                    </span>
                    <span className={`text-[11px] font-medium ${getTierTextClass(item.tier)}`}>
                      {getTierLabel(item.tier)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export const DomainRadarChart: React.FC<{
  items: DomainStat[];
  forPdf?: boolean;
}> = ({ items, forPdf = false }) => {
  const count = items.length;
  const width = count === 3 ? 390 : 440;
  const height = count === 3 ? 250 : 284;
  const cx = width / 2;

  const unitPoints = items.map((_, idx) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    return {
      ux: Math.cos(angle),
      uy: Math.sin(angle),
      angle,
    };
  });

  const minUy = Math.min(...unitPoints.map((p) => p.uy));
  const maxUy = Math.max(...unitPoints.map((p) => p.uy));
  const topMargin = 14;
  const bottomMargin = count === 3 ? 18 : 28;
  const radius = (height - topMargin - bottomMargin) / Math.max(1, maxUy - minUy);
  const cy = topMargin - minUy * radius;
  const rings = [20, 40, 60, 80, 100];

  const getPoint = (index: number, pct: number) => {
    const unit = unitPoints[index];
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + unit.ux * r,
      y: cy + unit.uy * r,
      ux: unit.ux,
      uy: unit.uy,
    };
  };

  const studentPolygon = items
    .map((item, idx) => {
      const pt = getPoint(idx, item.percentage);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="w-full flex flex-col items-center">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="영역별 성취도 레이더 차트"
      >
        {/* Concentric grid polygons */}
        {rings.map((ring) => {
          const pts = items
            .map((_, idx) => {
              const p = getPoint(idx, ring);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill={ring === 100 ? '#F8FAFC' : 'none'}
              stroke={ring === 80 ? '#94A3B8' : '#E2E8F0'}
              strokeWidth={ring === 80 ? 1.2 : 1}
              strokeDasharray={ring === 80 ? '3 3' : undefined}
            />
          );
        })}

        {/* Axis lines and domain vertex labels */}
        {items.map((item, idx) => {
          const outer = getPoint(idx, 100);
          const isTopVertex = idx === 0 && outer.uy < -0.9;
          const shortLabel =
            item.domain.length > 8 ? `${item.domain.slice(0, 7)}…` : item.domain;

          let labelX = outer.x;
          let labelY = outer.y;
          let textAnchor: 'start' | 'middle' | 'end' = 'middle';

          if (isTopVertex) {
            // Place topmost domain label strictly to the right of the top vertex
            labelX = outer.x + 12;
            labelY = outer.y + 3;
            textAnchor = 'start';
          } else {
            textAnchor =
              outer.ux > 0.25 ? 'start' : outer.ux < -0.25 ? 'end' : 'middle';
            labelX =
              outer.x + (outer.ux > 0.25 ? 10 : outer.ux < -0.25 ? -10 : 0);
            labelY =
              outer.y +
              (outer.uy > 0.9
                ? 16
                : outer.uy > 0.35
                  ? 5
                  : outer.uy < -0.35
                    ? -8
                    : 0);
          }

          return (
            <g key={item.domain}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={labelX}
                y={labelY}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                fontSize={forPdf ? '14.5' : '15.5'}
                fontWeight="600"
                fill="#1E293B"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}

        {/* Student polygon */}
        <polygon
          points={studentPolygon}
          fill="rgba(37, 99, 235, 0.16)"
          stroke="#2563EB"
          strokeWidth="2.5"
        />

        {/* Ring numeric labels positioned on the LEFT of the top spoke so they never touch the top-right domain label */}
        {[40, 80, 100].map((ring) => (
          <text
            key={ring}
            x={cx - 6}
            y={cy - (ring / 100) * radius + 12}
            textAnchor="end"
            fontSize="11.5"
            fill="#64748B"
            stroke="#FFFFFF"
            strokeWidth="3"
            paintOrder="stroke"
            className="font-mono-num"
          >
            {ring}%
          </text>
        ))}

        {/* Vertex dots */}
        {items.map((item, idx) => {
          const pt = getPoint(idx, item.percentage);
          const tier = getAchievementTier(item.percentage);
          return (
            <circle
              key={item.domain}
              cx={pt.x}
              cy={pt.y}
              r={4.8}
              fill={getBarHex(tier)}
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
          );
        })}
      </svg>
    </div>
  );
};
