import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  signal,
  effect,
  viewChild,
  OnDestroy,
  afterNextRender
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as d3 from 'd3';

export interface StageVelocityData {
  stage: string;
  actualDays: number;
  benchmarkDays: number;
  candidatesCount: number;
  passRate: number;
}

export interface SourceEffectivenessData {
  source: string;
  totalCandidates: number;
  hiresMade: number;
  conversionRate: number;
  timeToFill: number;
  costPerHire: number;
  efficiencyScore: number;
  color: string;
}

export interface FunnelStageData {
  stage: string;
  count: number;
  conversion: number;
  avgDuration: number;
  isBottleneck?: boolean;
}

/**
 * 1. Time-to-Hire Pipeline Velocity D3 Chart Component
 */
@Component({
  selector: 'app-time-to-hire-chart',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <!-- Chart Controls & Legend -->
      <div class="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <h4 class="font-bold text-slate-100 flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></span>
            Stage-by-Stage Time-to-Hire Velocity (Days)
          </h4>
          <p class="text-[11px] text-slate-400">Comparing actual average days vs industry benchmark targets across pipeline stages</p>
        </div>

        <div class="flex items-center gap-4 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-[11px]">
          <div class="flex items-center gap-1.5">
            <span class="w-3 h-1 bg-cyan-400 rounded"></span>
            <span class="text-slate-200 font-medium">Actual Days</span>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="w-3 h-0.5 bg-indigo-400 border border-dashed border-indigo-400"></span>
            <span class="text-slate-400 font-medium">Target Benchmark</span>
          </div>
        </div>
      </div>

      <!-- D3 Chart Canvas Container -->
      <div #chartContainer class="relative w-full h-[280px] rounded-xl bg-slate-950/60 border border-white/10 p-2 overflow-hidden">
        <svg #svgElement class="w-full h-full"></svg>
        
        <!-- Interactive Tooltip Overlay -->
        @if (hoveredStage(); as stage) {
          <div 
            class="absolute pointer-events-none z-20 bg-slate-900/95 border border-cyan-500/40 rounded-lg p-2.5 shadow-2xl text-xs space-y-1 backdrop-blur-md transition-all duration-150"
            [style.left.px]="tooltipX()"
            [style.top.px]="tooltipY()">
            <div class="font-bold text-cyan-300">{{ stage.stage }}</div>
            <div class="flex items-center justify-between gap-4 text-[11px] text-slate-300">
              <span>Actual Avg Time:</span>
              <span class="font-bold text-white">{{ stage.actualDays }} days</span>
            </div>
            <div class="flex items-center justify-between gap-4 text-[11px] text-slate-400">
              <span>Target Benchmark:</span>
              <span class="font-medium text-slate-300">{{ stage.benchmarkDays }} days</span>
            </div>
            <div class="flex items-center justify-between gap-4 text-[11px] text-slate-400">
              <span>Candidates Active:</span>
              <span class="font-bold text-indigo-300">{{ stage.candidatesCount }}</span>
            </div>
            <div class="flex items-center justify-between gap-4 text-[11px] text-slate-400">
              <span>Pass-Through Rate:</span>
              <span class="font-bold text-emerald-400">{{ stage.passRate }}%</span>
            </div>
          </div>
        }
      </div>

      <!-- Stage Detail Summary Pill Row -->
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
        @for (item of data(); track item.stage) {
          <button
            type="button"
            (click)="selectStage(item)"
            [class]="selectedStage()?.stage === item.stage ? 'bg-cyan-500/20 border-cyan-500 text-white' : 'bg-white/5 border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-200'"
            class="p-2 rounded-lg border text-left transition-all cursor-pointer">
            <div class="text-[10px] font-semibold truncate">{{ item.stage }}</div>
            <div class="text-sm font-bold text-cyan-300">{{ item.actualDays }}d <span class="text-[10px] font-normal text-slate-400">/ {{ item.benchmarkDays }}d</span></div>
          </button>
        }
      </div>
    </div>
  `
})
export class TimeToHireChart implements OnDestroy {
  timeRange = input<'30d' | '90d' | '1y'>('30d');
  
  chartContainer = viewChild<ElementRef<HTMLDivElement>>('chartContainer');
  svgElement = viewChild<ElementRef<SVGSVGElement>>('svgElement');

  hoveredStage = signal<StageVelocityData | null>(null);
  selectedStage = signal<StageVelocityData | null>(null);
  tooltipX = signal<number>(0);
  tooltipY = signal<number>(0);

  data = signal<StageVelocityData[]>([
    { stage: 'Sourced', actualDays: 3, benchmarkDays: 4, candidatesCount: 142, passRate: 75 },
    { stage: 'Screened', actualDays: 4, benchmarkDays: 5, candidatesCount: 98, passRate: 62 },
    { stage: 'Tech Eval', actualDays: 7, benchmarkDays: 8, candidatesCount: 45, passRate: 48 },
    { stage: 'Panel Int.', actualDays: 6, benchmarkDays: 7, candidatesCount: 22, passRate: 50 },
    { stage: 'Offer Sent', actualDays: 2, benchmarkDays: 3, candidatesCount: 11, passRate: 91 },
    { stage: 'Hired/Onb.', actualDays: 2, benchmarkDays: 2, candidatesCount: 10, passRate: 100 }
  ]);

  private resizeObserver?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      this.initChart();
      this.setupResizeObserver();
    });

    effect(() => {
      const range = this.timeRange();
      this.updateDataForRange(range);
      this.renderChart();
    });
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }

  private updateDataForRange(range: '30d' | '90d' | '1y'): void {
    if (range === '30d') {
      this.data.set([
        { stage: 'Sourced', actualDays: 3, benchmarkDays: 4, candidatesCount: 142, passRate: 75 },
        { stage: 'Screened', actualDays: 4, benchmarkDays: 5, candidatesCount: 98, passRate: 62 },
        { stage: 'Tech Eval', actualDays: 7, benchmarkDays: 8, candidatesCount: 45, passRate: 48 },
        { stage: 'Panel Int.', actualDays: 6, benchmarkDays: 7, candidatesCount: 22, passRate: 50 },
        { stage: 'Offer Sent', actualDays: 2, benchmarkDays: 3, candidatesCount: 11, passRate: 91 },
        { stage: 'Hired/Onb.', actualDays: 2, benchmarkDays: 2, candidatesCount: 10, passRate: 100 }
      ]);
    } else if (range === '90d') {
      this.data.set([
        { stage: 'Sourced', actualDays: 4, benchmarkDays: 4, candidatesCount: 380, passRate: 72 },
        { stage: 'Screened', actualDays: 5, benchmarkDays: 5, candidatesCount: 260, passRate: 58 },
        { stage: 'Tech Eval', actualDays: 9, benchmarkDays: 8, candidatesCount: 120, passRate: 45 },
        { stage: 'Panel Int.', actualDays: 8, benchmarkDays: 7, candidatesCount: 52, passRate: 52 },
        { stage: 'Offer Sent', actualDays: 3, benchmarkDays: 3, candidatesCount: 26, passRate: 88 },
        { stage: 'Hired/Onb.', actualDays: 3, benchmarkDays: 2, candidatesCount: 23, passRate: 100 }
      ]);
    } else {
      this.data.set([
        { stage: 'Sourced', actualDays: 5, benchmarkDays: 4, candidatesCount: 1240, passRate: 70 },
        { stage: 'Screened', actualDays: 6, benchmarkDays: 5, candidatesCount: 810, passRate: 55 },
        { stage: 'Tech Eval', actualDays: 10, benchmarkDays: 8, candidatesCount: 380, passRate: 42 },
        { stage: 'Panel Int.', actualDays: 9, benchmarkDays: 7, candidatesCount: 155, passRate: 51 },
        { stage: 'Offer Sent', actualDays: 4, benchmarkDays: 3, candidatesCount: 78, passRate: 85 },
        { stage: 'Hired/Onb.', actualDays: 3, benchmarkDays: 2, candidatesCount: 66, passRate: 100 }
      ]);
    }
  }

  private setupResizeObserver(): void {
    const container = this.chartContainer()?.nativeElement;
    if (!container) return;

    this.resizeObserver = new ResizeObserver(() => {
      this.renderChart();
    });
    this.resizeObserver.observe(container);
  }

  private initChart(): void {
    this.renderChart();
  }

  selectStage(stage: StageVelocityData): void {
    if (this.selectedStage()?.stage === stage.stage) {
      this.selectedStage.set(null);
    } else {
      this.selectedStage.set(stage);
    }
  }

  private renderChart(): void {
    const svgEl = this.svgElement()?.nativeElement;
    const containerEl = this.chartContainer()?.nativeElement;
    if (!svgEl || !containerEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = containerEl.clientWidth;
    const height = containerEl.clientHeight;
    const margin = { top: 25, right: 30, bottom: 40, left: 45 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    if (innerWidth <= 0 || innerHeight <= 0) return;

    const dataset = this.data();

    // Scales
    const xScale = d3.scalePoint<string>()
      .domain(dataset.map(d => d.stage))
      .range([0, innerWidth])
      .padding(0.2);

    const maxDays = Math.max(
      ...dataset.map(d => Math.max(d.actualDays, d.benchmarkDays)),
      12
    );

    const yScale = d3.scaleLinear()
      .domain([0, maxDays + 2])
      .range([innerHeight, 0]);

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Grid lines
    const yAxisGrid = d3.axisLeft(yScale)
      .tickSize(-innerWidth)
      .tickFormat(() => '')
      .ticks(5);

    g.append('g')
      .attr('class', 'grid')
      .call(yAxisGrid)
      .selectAll('line')
      .attr('stroke', 'rgba(255, 255, 255, 0.07)')
      .attr('stroke-dasharray', '3,3');

    g.selectAll('.grid .domain').remove();

    // Gradient definitions
    const defs = svg.append('defs');
    
    const areaGradient = defs.append('linearGradient')
      .attr('id', 'area-gradient-cyan')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '0%').attr('y2', '100%');

    areaGradient.append('stop')
      .attr('offset', '0%')
      .attr('stop-color', '#22d3ee')
      .attr('stop-opacity', 0.35);

    areaGradient.append('stop')
      .attr('offset', '100%')
      .attr('stop-color', '#22d3ee')
      .attr('stop-opacity', 0.0);

    // Area Generator
    const areaGen = d3.area<StageVelocityData>()
      .x(d => xScale(d.stage) || 0)
      .y0(innerHeight)
      .y1(d => yScale(d.actualDays))
      .curve(d3.curveMonotoneX);

    // Render Area
    g.append('path')
      .datum(dataset)
      .attr('fill', 'url(#area-gradient-cyan)')
      .attr('d', areaGen);

    // Target Benchmark Line Generator
    const lineBenchmark = d3.line<StageVelocityData>()
      .x(d => xScale(d.stage) || 0)
      .y(d => yScale(d.benchmarkDays))
      .curve(d3.curveMonotoneX);

    // Render Target Benchmark Line (Dashed)
    g.append('path')
      .datum(dataset)
      .attr('fill', 'none')
      .attr('stroke', '#818cf8')
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', '5,5')
      .attr('d', lineBenchmark);

    // Actual Line Generator
    const lineActual = d3.line<StageVelocityData>()
      .x(d => xScale(d.stage) || 0)
      .y(d => yScale(d.actualDays))
      .curve(d3.curveMonotoneX);

    // Render Line Path
    const linePath = g.append('path')
      .datum(dataset)
      .attr('fill', 'none')
      .attr('stroke', '#22d3ee')
      .attr('stroke-width', 3)
      .attr('d', lineActual);

    // Animate line path drawing
    const totalLength = linePath.node()?.getTotalLength() || 0;
    linePath
      .attr('stroke-dasharray', `${totalLength} ${totalLength}`)
      .attr('stroke-dashoffset', totalLength)
      .transition()
      .duration(900)
      .ease(d3.easeCubicOut)
      .attr('stroke-dashoffset', 0);

    // Draw Data Points
    const dots = g.selectAll('.dot-group')
      .data(dataset)
      .enter()
      .append('g')
      .attr('class', 'dot-group')
      .attr('transform', d => `translate(${xScale(d.stage) || 0}, ${yScale(d.actualDays)})`);

    // Outer aura ring
    dots.append('circle')
      .attr('r', 8)
      .attr('fill', '#22d3ee')
      .attr('fill-opacity', 0.2);

    // Main Dot
    dots.append('circle')
      .attr('r', 4.5)
      .attr('fill', '#06b6d4')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer');

    // Values Above Dots
    dots.append('text')
      .text(d => `${d.actualDays}d`)
      .attr('y', -12)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '10px')
      .attr('font-weight', 'bold');

    // Interactive Invisible Hit Boxes for Tooltips
    const hitboxes = g.selectAll('.hitbox')
      .data(dataset)
      .enter()
      .append('rect')
      .attr('class', 'hitbox')
      .attr('x', d => (xScale(d.stage) || 0) - (innerWidth / dataset.length / 2))
      .attr('y', 0)
      .attr('width', innerWidth / dataset.length)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .style('cursor', 'pointer');

    hitboxes
      .on('mouseenter', (event, d) => {
        const [x, y] = d3.pointer(event, containerEl);
        this.hoveredStage.set(d);
        this.tooltipX.set(Math.min(x + 10, width - 180));
        this.tooltipY.set(Math.max(y - 100, 10));
      })
      .on('mousemove', (event) => {
        const [x, y] = d3.pointer(event, containerEl);
        this.tooltipX.set(Math.min(x + 10, width - 180));
        this.tooltipY.set(Math.max(y - 100, 10));
      })
      .on('mouseleave', () => {
        this.hoveredStage.set(null);
      })
      .on('click', (_, d) => {
        this.selectStage(d);
      });

    // X Axis
    const xAxis = d3.axisBottom(xScale);
    g.append('g')
      .attr('transform', `translate(0, ${innerHeight})`)
      .call(xAxis)
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', '11px')
      .attr('font-weight', '500');

    g.selectAll('.domain').attr('stroke', 'rgba(255, 255, 255, 0.15)');
    g.selectAll('.tick line').attr('stroke', 'rgba(255, 255, 255, 0.15)');

    // Y Axis
    const yAxis = d3.axisLeft(yScale).ticks(5).tickFormat(d => `${d}d`);
    g.append('g')
      .call(yAxis)
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', '10px');
  }
}


/**
 * 2. Candidate Source Effectiveness D3 Multi-Metric Bar & Donut Component
 */
@Component({
  selector: 'app-source-effectiveness-chart',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <!-- Metric Selection & Toggle Header -->
      <div class="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <h4 class="font-bold text-slate-100 flex items-center gap-2">
            <span class="material-symbols-outlined text-indigo-400 text-sm">hub</span>
            Candidate Source Channel Effectiveness
          </h4>
          <p class="text-[11px] text-slate-400">Evaluate ROI, conversion yield %, cost efficiency, and time-to-fill across sourcing channels</p>
        </div>

        <div class="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-1">
          <button
            type="button"
            (click)="activeMetric.set('conversion')"
            [class]="activeMetric() === 'conversion' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'"
            class="px-2.5 py-1 rounded text-[11px] transition-all cursor-pointer">
            Conversion Rate (%)
          </button>
          <button
            type="button"
            (click)="activeMetric.set('time')"
            [class]="activeMetric() === 'time' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'"
            class="px-2.5 py-1 rounded text-[11px] transition-all cursor-pointer">
            Time-to-Fill (Days)
          </button>
          <button
            type="button"
            (click)="activeMetric.set('cost')"
            [class]="activeMetric() === 'cost' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'"
            class="px-2.5 py-1 rounded text-[11px] transition-all cursor-pointer">
            Cost per Hire ($)
          </button>
        </div>
      </div>

      <!-- D3 Chart Section: Dual View (Horizontal Grouped Bar & Share Donut) -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <!-- Main Grouped Bar Chart (2 cols) -->
        <div #barContainer class="lg:col-span-2 relative h-[260px] rounded-xl bg-slate-950/60 border border-white/10 p-2 overflow-hidden">
          <svg #barSvg class="w-full h-full"></svg>

          <!-- Hover Tooltip -->
          @if (hoveredSource(); as src) {
            <div 
              class="absolute pointer-events-none z-20 bg-slate-900/95 border border-indigo-500/40 rounded-lg p-2.5 shadow-2xl text-xs space-y-1 backdrop-blur-md"
              [style.left.px]="tooltipX()"
              [style.top.px]="tooltipY()">
              <div class="font-bold flex items-center gap-1.5" [style.color]="src.color">
                <span class="w-2 h-2 rounded-full" [style.background-color]="src.color"></span>
                {{ src.source }}
              </div>
              <div class="flex justify-between gap-4 text-[11px] text-slate-300">
                <span>Total Sourced:</span>
                <span class="font-bold text-white">{{ src.totalCandidates }}</span>
              </div>
              <div class="flex justify-between gap-4 text-[11px] text-slate-300">
                <span>Hires Made:</span>
                <span class="font-bold text-emerald-400">{{ src.hiresMade }} ({{ src.conversionRate }}%)</span>
              </div>
              <div class="flex justify-between gap-4 text-[11px] text-slate-300">
                <span>Avg Time-to-Fill:</span>
                <span class="font-bold text-cyan-300">{{ src.timeToFill }} days</span>
              </div>
              <div class="flex justify-between gap-4 text-[11px] text-slate-300">
                <span>Cost per Hire:</span>
                <span class="font-bold text-amber-300">\${{ src.costPerHire | number }}</span>
              </div>
              <div class="flex justify-between gap-4 text-[11px] text-slate-300 border-t border-white/10 pt-1">
                <span>Overall Efficiency:</span>
                <span class="font-black text-indigo-300">{{ src.efficiencyScore }}/100</span>
              </div>
            </div>
          }
        </div>

        <!-- Donut Hire Share Chart (1 col) -->
        <div #donutContainer class="relative h-[260px] rounded-xl bg-slate-950/60 border border-white/10 p-2 flex flex-col items-center justify-center overflow-hidden">
          <div class="absolute top-2 left-3 text-[11px] font-bold text-slate-300 uppercase tracking-wider">
            Share of Total Hires
          </div>
          <svg #donutSvg class="w-full h-full"></svg>
        </div>
      </div>
    </div>
  `
})
export class SourceEffectivenessChart implements OnDestroy {
  timeRange = input<'30d' | '90d' | '1y'>('30d');
  
  barContainer = viewChild<ElementRef<HTMLDivElement>>('barContainer');
  barSvg = viewChild<ElementRef<SVGSVGElement>>('barSvg');

  donutContainer = viewChild<ElementRef<HTMLDivElement>>('donutContainer');
  donutSvg = viewChild<ElementRef<SVGSVGElement>>('donutSvg');

  activeMetric = signal<'conversion' | 'time' | 'cost'>('conversion');
  hoveredSource = signal<SourceEffectivenessData | null>(null);
  tooltipX = signal<number>(0);
  tooltipY = signal<number>(0);

  sources = signal<SourceEffectivenessData[]>([
    { source: 'Employee Referrals', totalCandidates: 48, hiresMade: 9, conversionRate: 18.8, timeToFill: 14, costPerHire: 1200, efficiencyScore: 98, color: '#10b981' },
    { source: 'LinkedIn Recruiter', totalCandidates: 142, hiresMade: 12, conversionRate: 8.5, timeToFill: 21, costPerHire: 2100, efficiencyScore: 92, color: '#3b82f6' },
    { source: 'Inbound Applicants', totalCandidates: 310, hiresMade: 5, conversionRate: 1.6, timeToFill: 28, costPerHire: 500, efficiencyScore: 78, color: '#a855f7' },
    { source: 'Diversity Portals', totalCandidates: 65, hiresMade: 4, conversionRate: 6.2, timeToFill: 19, costPerHire: 1400, efficiencyScore: 89, color: '#ec4899' },
    { source: 'Exec Agencies', totalCandidates: 12, hiresMade: 3, conversionRate: 25.0, timeToFill: 35, costPerHire: 8500, efficiencyScore: 64, color: '#f59e0b' }
  ]);

  private resizeObserver?: ResizeObserver;

  constructor() {
    afterNextRender(() => {
      this.renderCharts();
      this.setupResizeObserver();
    });

    effect(() => {
      // Re-render whenever activeMetric or timeRange changes
      this.activeMetric();
      const range = this.timeRange();
      this.updateDataForRange(range);
      this.renderCharts();
    });
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }

  private updateDataForRange(range: '30d' | '90d' | '1y'): void {
    if (range === '30d') {
      this.sources.set([
        { source: 'Employee Referrals', totalCandidates: 48, hiresMade: 9, conversionRate: 18.8, timeToFill: 14, costPerHire: 1200, efficiencyScore: 98, color: '#10b981' },
        { source: 'LinkedIn Recruiter', totalCandidates: 142, hiresMade: 12, conversionRate: 8.5, timeToFill: 21, costPerHire: 2100, efficiencyScore: 92, color: '#3b82f6' },
        { source: 'Inbound Applicants', totalCandidates: 310, hiresMade: 5, conversionRate: 1.6, timeToFill: 28, costPerHire: 500, efficiencyScore: 78, color: '#a855f7' },
        { source: 'Diversity Portals', totalCandidates: 65, hiresMade: 4, conversionRate: 6.2, timeToFill: 19, costPerHire: 1400, efficiencyScore: 89, color: '#ec4899' },
        { source: 'Exec Agencies', totalCandidates: 12, hiresMade: 3, conversionRate: 25.0, timeToFill: 35, costPerHire: 8500, efficiencyScore: 64, color: '#f59e0b' }
      ]);
    } else if (range === '90d') {
      this.sources.set([
        { source: 'Employee Referrals', totalCandidates: 120, hiresMade: 22, conversionRate: 18.3, timeToFill: 15, costPerHire: 1250, efficiencyScore: 97, color: '#10b981' },
        { source: 'LinkedIn Recruiter', totalCandidates: 410, hiresMade: 34, conversionRate: 8.3, timeToFill: 23, costPerHire: 2200, efficiencyScore: 91, color: '#3b82f6' },
        { source: 'Inbound Applicants', totalCandidates: 890, hiresMade: 14, conversionRate: 1.5, timeToFill: 30, costPerHire: 520, efficiencyScore: 75, color: '#a855f7' },
        { source: 'Diversity Portals', totalCandidates: 180, hiresMade: 11, conversionRate: 6.1, timeToFill: 20, costPerHire: 1450, efficiencyScore: 88, color: '#ec4899' },
        { source: 'Exec Agencies', totalCandidates: 28, hiresMade: 7, conversionRate: 25.0, timeToFill: 38, costPerHire: 8900, efficiencyScore: 62, color: '#f59e0b' }
      ]);
    } else {
      this.sources.set([
        { source: 'Employee Referrals', totalCandidates: 450, hiresMade: 82, conversionRate: 18.2, timeToFill: 16, costPerHire: 1300, efficiencyScore: 96, color: '#10b981' },
        { source: 'LinkedIn Recruiter', totalCandidates: 1650, hiresMade: 138, conversionRate: 8.3, timeToFill: 24, costPerHire: 2300, efficiencyScore: 90, color: '#3b82f6' },
        { source: 'Inbound Applicants', totalCandidates: 3400, hiresMade: 52, conversionRate: 1.5, timeToFill: 32, costPerHire: 550, efficiencyScore: 74, color: '#a855f7' },
        { source: 'Diversity Portals', totalCandidates: 720, hiresMade: 45, conversionRate: 6.2, timeToFill: 21, costPerHire: 1500, efficiencyScore: 87, color: '#ec4899' },
        { source: 'Exec Agencies', totalCandidates: 95, hiresMade: 23, conversionRate: 24.2, timeToFill: 40, costPerHire: 9200, efficiencyScore: 60, color: '#f59e0b' }
      ]);
    }
  }

  private setupResizeObserver(): void {
    const barEl = this.barContainer()?.nativeElement;
    const donutEl = this.donutContainer()?.nativeElement;
    if (!barEl && !donutEl) return;

    this.resizeObserver = new ResizeObserver(() => {
      this.renderCharts();
    });
    if (barEl) this.resizeObserver.observe(barEl);
    if (donutEl) this.resizeObserver.observe(donutEl);
  }

  private renderCharts(): void {
    this.renderBarChart();
    this.renderDonutChart();
  }

  private renderBarChart(): void {
    const svgEl = this.barSvg()?.nativeElement;
    const containerEl = this.barContainer()?.nativeElement;
    if (!svgEl || !containerEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = containerEl.clientWidth;
    const height = containerEl.clientHeight;
    const margin = { top: 20, right: 50, bottom: 25, left: 130 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    if (innerWidth <= 0 || innerHeight <= 0) return;

    const dataset = this.sources();
    const metric = this.activeMetric();

    const getValue = (d: SourceEffectivenessData): number => {
      if (metric === 'conversion') return d.conversionRate;
      if (metric === 'time') return d.timeToFill;
      return d.costPerHire;
    };

    const formatValue = (val: number): string => {
      if (metric === 'conversion') return `${val}%`;
      if (metric === 'time') return `${val} days`;
      return `$${val.toLocaleString()}`;
    };

    const maxVal = d3.max(dataset, getValue) || 100;

    const yScale = d3.scaleBand<string>()
      .domain(dataset.map(d => d.source))
      .range([0, innerHeight])
      .padding(0.25);

    const xScale = d3.scaleLinear()
      .domain([0, maxVal * 1.15])
      .range([0, innerWidth]);

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Draw background bars
    g.selectAll('.bg-bar')
      .data(dataset)
      .enter()
      .append('rect')
      .attr('class', 'bg-bar')
      .attr('y', d => yScale(d.source) || 0)
      .attr('height', yScale.bandwidth())
      .attr('x', 0)
      .attr('width', innerWidth)
      .attr('fill', 'rgba(255, 255, 255, 0.04)')
      .attr('rx', 4);

    // Draw main value bars
    const bars = g.selectAll('.bar')
      .data(dataset)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('y', d => yScale(d.source) || 0)
      .attr('height', yScale.bandwidth())
      .attr('x', 0)
      .attr('width', 0)
      .attr('fill', d => d.color)
      .attr('rx', 4)
      .style('cursor', 'pointer');

    // Animate width
    bars.transition()
      .duration(800)
      .ease(d3.easeCubicOut)
      .attr('width', d => xScale(getValue(d)));

    // Value Labels
    g.selectAll('.val-label')
      .data(dataset)
      .enter()
      .append('text')
      .attr('class', 'val-label')
      .attr('y', d => (yScale(d.source) || 0) + yScale.bandwidth() / 2 + 4)
      .attr('x', d => xScale(getValue(d)) + 8)
      .attr('fill', '#f1f5f9')
      .attr('font-size', '11px')
      .attr('font-weight', 'bold')
      .text(d => formatValue(getValue(d)));

    // Interactions
    bars.on('mouseenter', (event, d) => {
      const [x, y] = d3.pointer(event, containerEl);
      this.hoveredSource.set(d);
      this.tooltipX.set(Math.min(x + 10, width - 200));
      this.tooltipY.set(Math.max(y - 80, 10));
    })
    .on('mousemove', (event) => {
      const [x, y] = d3.pointer(event, containerEl);
      this.tooltipX.set(Math.min(x + 10, width - 200));
      this.tooltipY.set(Math.max(y - 80, 10));
    })
    .on('mouseleave', () => {
      this.hoveredSource.set(null);
    });

    // Y Axis (Source names)
    const yAxis = d3.axisLeft(yScale);
    g.append('g')
      .call(yAxis)
      .selectAll('text')
      .attr('fill', '#cbd5e1')
      .attr('font-size', '11px')
      .attr('font-weight', '500');

    g.selectAll('.domain').remove();
    g.selectAll('.tick line').remove();
  }

  private renderDonutChart(): void {
    const svgEl = this.donutSvg()?.nativeElement;
    const containerEl = this.donutContainer()?.nativeElement;
    if (!svgEl || !containerEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = containerEl.clientWidth;
    const height = containerEl.clientHeight;
    const radius = Math.min(width, height) / 2 - 25;

    if (radius <= 0) return;

    const g = svg.append('g')
      .attr('transform', `translate(${width / 2}, ${height / 2 + 10})`);

    const dataset = this.sources();
    const totalHires = d3.sum(dataset, d => d.hiresMade);

    const pie = d3.pie<SourceEffectivenessData>()
      .value(d => d.hiresMade)
      .sort(null);

    const arc = d3.arc<d3.PieArcDatum<SourceEffectivenessData>>()
      .innerRadius(radius * 0.55)
      .outerRadius(radius);

    const arcHover = d3.arc<d3.PieArcDatum<SourceEffectivenessData>>()
      .innerRadius(radius * 0.55)
      .outerRadius(radius + 6);

    const arcs = g.selectAll('.arc')
      .data(pie(dataset))
      .enter()
      .append('g')
      .attr('class', 'arc');

    arcs.append('path')
      .attr('d', d => arc(d))
      .attr('fill', d => d.data.color)
      .attr('stroke', '#090d16')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('mouseenter', function(_event, d) {
        d3.select(this)
          .transition()
          .duration(150)
          .attr('d', arcHover(d));
      })
      .on('mouseleave', function(_event, d) {
        d3.select(this)
          .transition()
          .duration(150)
          .attr('d', arc(d));
      });

    // Center Summary Text
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.2em')
      .attr('fill', '#ffffff')
      .attr('font-size', '18px')
      .attr('font-weight', '900')
      .text(totalHires);

    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1.2em')
      .attr('fill', '#94a3b8')
      .attr('font-size', '10px')
      .attr('text-transform', 'uppercase')
      .attr('letter-spacing', '0.05em')
      .text('Total Hires');
  }
}


/**
 * 3. D3 Interactive Pipeline Funnel & Bottleneck Flow Component
 */
@Component({
  selector: 'app-pipeline-funnel-chart',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h4 class="font-bold text-slate-100 flex items-center gap-2 text-xs uppercase tracking-wider">
            <span class="material-symbols-outlined text-purple-400 text-sm">filter_alt</span>
            Candidate Conversion Funnel & Bottleneck Audit
          </h4>
          <p class="text-[11px] text-slate-400">Identify exact stage drop-off rates and systemic velocity friction points</p>
        </div>
        <div class="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-1">
          <span class="material-symbols-outlined text-xs">warning</span>
          Friction Warning: Tech Eval (7 Days Avg)
        </div>
      </div>

      <!-- Funnel Stage Bar Cards -->
      <div class="space-y-2">
        @for (st of funnelData(); track st.stage; let i = $index) {
          <div class="p-3 rounded-xl bg-white/5 border border-white/10 hover:border-purple-500/40 transition-all space-y-1.5">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-slate-200 flex items-center gap-2">
                <span class="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center justify-center text-[10px]">
                  {{ i + 1 }}
                </span>
                {{ st.stage }}
              </span>
              <div class="flex items-center gap-4 text-[11px]">
                <span class="text-slate-400">Total: <strong class="text-white">{{ st.count }}</strong></span>
                <span class="text-slate-400">Pass: <strong class="text-emerald-400">{{ st.conversion }}%</strong></span>
                <span class="text-slate-400">Time: <strong [class]="st.isBottleneck ? 'text-amber-400 font-bold' : 'text-cyan-300'">{{ st.avgDuration }} days</strong></span>
              </div>
            </div>

            <!-- Funnel Width Bar -->
            <div class="w-full h-2.5 rounded-full bg-slate-900 overflow-hidden relative">
              <div 
                class="h-full rounded-full transition-all duration-700"
                [class]="st.isBottleneck ? 'bg-gradient-to-r from-amber-500 to-rose-500' : 'bg-gradient-to-r from-indigo-500 to-purple-500'"
                [style.width.%]="(st.count / funnelData()[0].count) * 100">
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `
})
export class PipelineFunnelChart {
  funnelData = signal<FunnelStageData[]>([
    { stage: 'Applications & Sourced', count: 310, conversion: 100, avgDuration: 3 },
    { stage: 'Initial Recruiter Screen', count: 180, conversion: 58, avgDuration: 4 },
    { stage: 'Technical Assessment', count: 75, conversion: 41, avgDuration: 7, isBottleneck: true },
    { stage: 'Panel & Onsite Interview', count: 32, conversion: 42, avgDuration: 6 },
    { stage: 'Executive Offer Extended', count: 14, conversion: 43, avgDuration: 2 },
    { stage: 'Accepted & Onboarded', count: 12, conversion: 85, avgDuration: 2 }
  ]);
}
