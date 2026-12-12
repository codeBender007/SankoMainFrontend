import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LabelList,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  TrendingDown,
  TrendingUp,
  BarChart3,
} from 'lucide-react';
import { useMachines } from '../../context/MachineContext';
import { useMaintenance } from '../../context/MaintenanceContext';
import { useInventory } from '../../context/InventoryContext';
import { productionService } from '../production/productionService';
import {
  SAMPLE_MACHINE_STATUS,
  SAMPLE_PM_MONTHLY_TREND,
  SAMPLE_LOW_STOCK_PARTS,
  TEMP_SAMPLE_MTTR_DATA,
  TEMP_SAMPLE_MTBF_DATA,
  TEMP_SAMPLE_MACHINE_BREAKDOWNS,
  TEMP_SAMPLE_MONTHLY_DOWNTIME,
  buildMachineProductionPerformance,
  getTopBreakdownMachines,
  CHART_COLORS,
  AXIS_TICK_STYLE,
} from './dashboardData';

// Compact Inline Legend for Card Headers
const InlineLegend = ({ items }) => (
  <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-medium text-[#475569]">
    {items.map((item) => (
      <span key={item.label} className="inline-flex items-center gap-1.5">
        <span
          className={`shrink-0 ${item.dashed ? 'w-3.5 border-t-2 border-dashed' : 'w-2.5 h-2.5 rounded-xs'
            }`}
          style={
            item.dashed
              ? { borderColor: item.color }
              : { backgroundColor: item.color }
          }
        />
        <span>{item.label}</span>
      </span>
    ))}
  </div>
);

// Custom Tooltip for Reliability & Breakdown Charts
const ReliabilityTooltip = ({ active, payload, label, valueLabel, unitLabel = '' }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0];

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-[0_8px_24px_rgba(15,23,42,0.10)] px-3.5 py-2.5 text-xs">
      <p className="font-bold text-[#0f172a]">{label}</p>
      <p className="text-[#475569] mt-1 font-medium">
        {valueLabel}:{' '}
        <span className="font-bold text-[#0f172a] tabular-nums">
          {point.value}
          {unitLabel ? ` ${unitLabel}` : ''}
        </span>
      </p>
    </div>
  );
};

// Custom Tooltip for Grouped Production Performance (Target vs Actual)
const ProductionPerformanceTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const fullName = payload[0]?.payload?.fullMachineName || label;

  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-[0_8px_24px_rgba(15,23,42,0.10)] px-3.5 py-2.5 text-xs space-y-1.5">
      <p className="font-bold text-[#0f172a]">{fullName}</p>
      {payload.map((entry) => (
        <div
          key={entry.dataKey}
          className="flex items-center justify-between gap-4 text-[#475569] font-medium tabular-nums"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: entry.color }}
            />
            <span>{entry.name}:</span>
          </span>
          <span className="font-bold text-[#0f172a]">
            {Number(entry.value || 0).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
};

// Empty state shown when backend / timestamp / operating-hour data is unavailable
const ChartEmptyState = ({ reason }) => (
  <div className="h-64 w-full rounded-xl bg-[#f8fafc] border border-dashed border-[#dce4ef] flex flex-col items-center justify-center text-center px-6">
    <div className="w-10 h-10 rounded-xl bg-white border border-[#e2e8f0] text-[#94a3b8] flex items-center justify-center mb-2.5">
      <BarChart3 className="w-5 h-5" />
    </div>
    <p className="text-sm font-bold text-[#334155]">Data not available</p>
    <p className="text-xs text-[#64748b] mt-1 max-w-sm leading-relaxed">
      {reason}
    </p>
  </div>
);

const Dashboard = () => {
  const { machines } = useMachines();
  const { pmTasks } = useMaintenance();
  const { spareParts } = useInventory();

  // Temporary 12-month sample MTTR & MTBF data (replace with backend API data when ready)
  const mttrMonthlyData = TEMP_SAMPLE_MTTR_DATA;
  const mtbfMonthlyData = TEMP_SAMPLE_MTBF_DATA;
  const topBreakdownMachines = getTopBreakdownMachines(
    TEMP_SAMPLE_MACHINE_BREAKDOWNS,
    5
  );
  const monthlyDowntimeData = TEMP_SAMPLE_MONTHLY_DOWNTIME;
  const machineProductionPerformance = buildMachineProductionPerformance(
    productionService.getMonitoringRecords()
  );

  // Machine Status Overview (uses shared MachineContext state, falls back to sample)
  const registeredMachines = machines.length > 0 ? machines : SAMPLE_MACHINE_STATUS;
  const machineStatusCounts = registeredMachines.reduce(
    (acc, m) => {
      const st = (m.status || '').toLowerCase();
      if (st.includes('breakdown')) acc.Breakdown += 1;
      else if (st.includes('pm') || st.includes('maintenance')) acc['Under Maintenance'] += 1;
      else if (st.includes('idle')) acc.Idle += 1;
      else acc.Running += 1;
      return acc;
    },
    { Running: 0, Idle: 0, 'Under Maintenance': 0, Breakdown: 0 }
  );
  const totalMachinesCount = registeredMachines.length || 1;
  const machineStatusDonutData = [
    { name: 'Running', value: machineStatusCounts.Running, color: CHART_COLORS.emerald },
    { name: 'Idle', value: machineStatusCounts.Idle, color: CHART_COLORS.slateMuted },
    { name: 'Under Maintenance', value: machineStatusCounts['Under Maintenance'], color: CHART_COLORS.amber },
    { name: 'Breakdown', value: machineStatusCounts.Breakdown, color: CHART_COLORS.rose },
  ];

  // 3. Preventive Maintenance Status (uses shared MaintenanceContext state)
  const pmStatusCounts = pmTasks.reduce(
    (acc, t) => {
      if (acc[t.status] !== undefined) acc[t.status] += 1;
      return acc;
    },
    { Upcoming: 0, 'Due Today': 0, Overdue: 0, Completed: 0 }
  );
  const totalPmCount = pmTasks.length || 1;
  const pmStatusDonutData = [
    { name: 'Upcoming', value: pmStatusCounts.Upcoming, color: CHART_COLORS.primary },
    { name: 'Due Today', value: pmStatusCounts['Due Today'], color: CHART_COLORS.amber },
    { name: 'Overdue', value: pmStatusCounts.Overdue, color: CHART_COLORS.rose },
    { name: 'Completed', value: pmStatusCounts.Completed, color: CHART_COLORS.emerald },
  ];

  // 4. Spare Parts Stock Status (uses shared InventoryContext state)
  const stockCounts = spareParts.reduce(
    (acc, p) => {
      const avail = Number(p.availableStock);
      const min = Number(p.minThreshold);
      if (avail <= 0) acc['Out of Stock'] += 1;
      else if (avail < min) acc['Low Stock'] += 1;
      else acc['In Stock'] += 1;
      return acc;
    },
    { 'In Stock': 0, 'Low Stock': 0, 'Out of Stock': 0 }
  );
  const totalSparePartsCount = spareParts.length || 1;
  const sparePartsDonutData = [
    { name: 'In Stock', value: stockCounts['In Stock'], color: CHART_COLORS.emerald },
    { name: 'Low Stock', value: stockCounts['Low Stock'], color: CHART_COLORS.amber },
    { name: 'Out of Stock', value: stockCounts['Out of Stock'], color: CHART_COLORS.rose },
  ];

  // 5. Top Low Stock Spare Parts
  const liveLowStock = spareParts
    .filter((p) => Number(p.availableStock) < Number(p.minThreshold))
    .sort((a, b) => Number(a.availableStock) - Number(b.availableStock));
  const lowStockChartData = (
    liveLowStock.length > 0 ? liveLowStock : SAMPLE_LOW_STOCK_PARTS
  ).map((p) => ({
    partCode: p.partCode,
    description: p.description,
    Available: Number(p.availableStock),
    MinReorder: Number(p.minThreshold),
    isOutOfStock: Number(p.availableStock) <= 0,
  }));

  return (
    <div className="space-y-5">
      {/* Monthly MTTR Trend & Monthly MTBF Trend Bar Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Graph: Monthly MTTR Trend (6 cols) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
            <div>
              <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
                Monthly MTTR Trend
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Average repair time in hours • Lower MTTR indicates improvement
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <InlineLegend
                items={[{ label: 'MTTR (hrs)', color: CHART_COLORS.primary }]}
              />
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#eef4ff] text-[#1d4ed8] text-[11px] font-semibold">
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Lower is better</span>
              </span>
            </div>
          </div>

          {mttrMonthlyData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={mttrMonthlyData}
                  margin={{ top: 8, right: 16, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    interval={0}
                    tickFormatter={(val) => String(val).slice(0, 3)}
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}h`}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={
                      <ReliabilityTooltip
                        valueLabel="Average Repair Time"
                        unitLabel="hrs"
                      />
                    }
                  />
                  <Bar
                    dataKey="mttr"
                    name="Average Repair Time"
                    fill={CHART_COLORS.primary}
                    radius={[4, 4, 0, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <ChartEmptyState reason="No completed breakdown repairs with valid repair start and completion timestamps." />
          )}
        </section>

        {/* Graph: Monthly MTBF Trend (6 cols) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
            <div>
              <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
                Monthly MTBF Trend
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Average operating time in hours • Higher MTBF indicates improvement
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <InlineLegend
                items={[{ label: 'MTBF (hrs)', color: CHART_COLORS.emerald }]}
              />
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ecfdf5] text-[#059669] text-[11px] font-semibold">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Higher is better</span>
              </span>
            </div>
          </div>

          {mtbfMonthlyData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={mtbfMonthlyData}
                  margin={{ top: 8, right: 16, left: -8, bottom: 0 }}
                >
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    interval={0}
                    tickFormatter={(val) => String(val).slice(0, 3)}
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}h`}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={
                      <ReliabilityTooltip
                        valueLabel="Average Operating Time"
                        unitLabel="hrs"
                      />
                    }
                  />
                  <Bar
                    dataKey="mtbf"
                    name="Average Operating Time"
                    fill={CHART_COLORS.emerald}
                    radius={[4, 4, 0, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <ChartEmptyState reason="Actual monthly machine operating hours are not yet recorded in the system." />
          )}
        </section>
      </div>

      {/* Machine Breakdown Analysis & Machine Downtime Analysis (Side by Side) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Graph: Machine Breakdown Analysis (Vertical Column Chart - Top 5) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
            <div>
              <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
                Machine Breakdown Analysis
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Top 5 machines with the highest breakdown counts (sorted highest to lowest)
              </p>
            </div>

            <InlineLegend
              items={[{ label: 'Number of Breakdowns', color: CHART_COLORS.rose }]}
            />
          </div>

          {topBreakdownMachines.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topBreakdownMachines}
                  margin={{ top: 24, right: 20, left: -12, bottom: 16 }}
                >
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="machineName"
                    interval={0}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    height={44}
                    tick={({ x, y, payload }) => {
                      const raw = String(payload?.value || '');
                      const lastSpace = raw.lastIndexOf(' ');
                      const line1 = lastSpace > 0 ? raw.slice(0, lastSpace) : raw;
                      const line2 = lastSpace > 0 ? raw.slice(lastSpace + 1) : '';

                      return (
                        <g transform={`translate(${x},${y})`}>
                          <text
                            x={0}
                            y={0}
                            dy={14}
                            textAnchor="middle"
                            fill="#334155"
                            fontSize={11.5}
                            fontWeight={600}
                          >
                            <tspan x="0" dy="14">
                              {line1}
                            </tspan>
                            {line2 && (
                              <tspan x="0" dy="15" fill="#64748b" fontWeight={600}>
                                {line2}
                              </tspan>
                            )}
                          </text>
                        </g>
                      );
                    }}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, (dataMax) => Math.ceil(dataMax + 2)]}
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={
                      <ReliabilityTooltip valueLabel="Number of Breakdowns" />
                    }
                  />
                  <Bar
                    dataKey="breakdowns"
                    name="Number of Breakdowns"
                    fill={CHART_COLORS.rose}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  >
                    <LabelList
                      dataKey="breakdowns"
                      position="top"
                      offset={6}
                      style={{ fill: '#0f172a', fontSize: 12, fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <ChartEmptyState reason="No machine breakdown records are available." />
          )}
        </section>

        {/* Graph: Machine Downtime Analysis (Vertical Column Chart - 12 Months) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
            <div>
              <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
                Machine Downtime Analysis
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Monthly total machine downtime in hours.
              </p>
            </div>

            <InlineLegend
              items={[{ label: 'Downtime Hours', color: CHART_COLORS.amber }]}
            />
          </div>

          {monthlyDowntimeData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyDowntimeData}
                  margin={{ top: 24, right: 16, left: -8, bottom: 4 }}
                >
                  <CartesianGrid stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    interval={0}
                    tickFormatter={(val) => String(val).slice(0, 3)}
                    tick={AXIS_TICK_STYLE}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, (dataMax) => Math.ceil(dataMax + 6)]}
                    tick={AXIS_TICK_STYLE}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}h`}
                  />
                  <Tooltip
                    cursor={{ fill: '#f8fafc' }}
                    content={
                      <ReliabilityTooltip
                        valueLabel="Downtime"
                        unitLabel="hrs"
                      />
                    }
                  />
                  <Bar
                    dataKey="downtimeHours"
                    name="Downtime Hours"
                    fill={CHART_COLORS.amber}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  >
                    <LabelList
                      dataKey="downtimeHours"
                      position="top"
                      offset={6}
                      style={{ fill: '#0f172a', fontSize: 11.5, fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <ChartEmptyState reason="No machine downtime records are available." />
          )}
        </section>
      </div>

      {/* Graph: Production Performance – Target vs Actual (Grouped Vertical Column Chart) */}
      <section className="bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
          <div>
            <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
              Production Performance
            </h3>
            <p className="text-xs text-[#64748b] mt-0.5">
              Machine-wise target vs actual production.
            </p>
          </div>

          <InlineLegend
            items={[
              { label: 'Target Production', color: '#cbd5e1' },
              { label: 'Actual Production', color: CHART_COLORS.primary },
            ]}
          />
        </div>

        {machineProductionPerformance.length > 0 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={machineProductionPerformance}
                barGap={4}
                barCategoryGap="22%"
                margin={{ top: 12, right: 16, left: -6, bottom: 4 }}
              >
                <CartesianGrid stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="machineLabel"
                  interval={0}
                  tick={AXIS_TICK_STYLE}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  allowDecimals={false}
                  tickFormatter={(v) =>
                    v === 0
                      ? '0'
                      : `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k`
                  }
                  tick={AXIS_TICK_STYLE}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={<ProductionPerformanceTooltip />}
                />
                <Bar
                  dataKey="targetProduction"
                  name="Target Production"
                  fill="#cbd5e1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
                <Bar
                  dataKey="actualProduction"
                  name="Actual Production"
                  fill={CHART_COLORS.primary}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <ChartEmptyState reason="No machine-wise production performance data is available." />
        )}
      </section>

      {/* Graphs 4, 5 & 6: Three Enterprise Donut Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Machine Status Overview */}
        <section className="bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="pb-3 border-b border-[#f1f5f9]">
            <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
              Machine Status Overview
            </h3>
            <p className="text-xs text-[#64748b] mt-0.5">
              Distribution of registered molding machines
            </p>
          </div>

          <div className="relative h-52 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={machineStatusDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={76}
                  paddingAngle={2}
                  cornerRadius={3}
                  stroke="none"
                >
                  {machineStatusDonutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold text-[#0f172a] tabular-nums">
                {registeredMachines.length}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b] mt-0.5">
                Total Units
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#f1f5f9] text-xs">
            {machineStatusDonutData.map((item) => {
              const pct = ((item.value / totalMachinesCount) * 100).toFixed(0);
              return (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[#475569] font-medium">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span>{item.name}</span>
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-[#0f172a]">{item.value}</span>
                    <span className="text-[11px] text-[#94a3b8] w-9 text-right">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Preventive Maintenance Status */}
        <section className="bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="pb-3 border-b border-[#f1f5f9]">
            <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
              Preventive Maintenance Status
            </h3>
            <p className="text-xs text-[#64748b] mt-0.5">
              Current breakdown of scheduled PM tasks
            </p>
          </div>

          <div className="relative h-52 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pmStatusDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={76}
                  paddingAngle={2}
                  cornerRadius={3}
                  stroke="none"
                >
                  {pmStatusDonutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold text-[#0f172a] tabular-nums">
                {pmTasks.length}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b] mt-0.5">
                PM Tasks
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#f1f5f9] text-xs">
            {pmStatusDonutData.map((item) => {
              const pct = ((item.value / totalPmCount) * 100).toFixed(0);
              return (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[#475569] font-medium">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span>{item.name}</span>
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-[#0f172a]">{item.value}</span>
                    <span className="text-[11px] text-[#94a3b8] w-9 text-right">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Spare Parts Stock Status */}
        <section className="bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="pb-3 border-b border-[#f1f5f9]">
            <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
              Spare Parts Stock Status
            </h3>
            <p className="text-xs text-[#64748b] mt-0.5">
              Inventory health across maintenance store SKUs
            </p>
          </div>

          <div className="relative h-52 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sparePartsDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={76}
                  paddingAngle={2}
                  cornerRadius={3}
                  stroke="none"
                >
                  {sparePartsDonutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold text-[#0f172a] tabular-nums">
                {spareParts.length}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b] mt-0.5">
                Total SKUs
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[#f1f5f9] text-xs">
            {sparePartsDonutData.map((item) => {
              const pct = ((item.value / totalSparePartsCount) * 100).toFixed(0);
              return (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[#475569] font-medium">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span>{item.name}</span>
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-[#0f172a]">{item.value}</span>
                    <span className="text-[11px] text-[#94a3b8] w-9 text-right">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Graphs 7 & 8: PM Completion Trend & Top Low Stock Spare Parts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Preventive Maintenance Completion Trend (6 cols) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
            <div>
              <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
                Preventive Maintenance Completion Trend
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Monthly Scheduled, Completed, and Pending PM tasks
              </p>
            </div>
            <InlineLegend
              items={[
                { label: 'Scheduled', color: '#cbd5e1' },
                { label: 'Completed', color: CHART_COLORS.emerald },
                { label: 'Pending', color: CHART_COLORS.amber },
              ]}
            />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={SAMPLE_PM_MONTHLY_TREND}
                barGap={4}
                margin={{ top: 4, right: 6, left: -16, bottom: 0 }}
              >
                <CartesianGrid stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={AXIS_TICK_STYLE}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  tick={AXIS_TICK_STYLE}
                  axisLine={false}
                  tickLine={false}
                />
                <Bar
                  dataKey="Scheduled"
                  name="Scheduled PM"
                  fill="#cbd5e1"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="Completed"
                  name="Completed PM"
                  fill={CHART_COLORS.emerald}
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="Pending"
                  name="Pending PM"
                  fill={CHART_COLORS.amber}
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Top Low Stock Spare Parts (Horizontal Bar Chart - 6 cols) */}
        <section className="xl:col-span-6 bg-white rounded-2xl border border-[#e8eef5] shadow-[0_1px_3px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 mb-5 border-b border-[#f1f5f9]">
            <div>
              <h3 className="text-[15px] font-bold text-[#0f172a] tracking-tight">
                Top Low Stock Spare Parts
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5">
                Available Stock vs Minimum Reorder Quantity
              </p>
            </div>
            <InlineLegend
              items={[
                { label: 'Min Reorder', color: CHART_COLORS.baseline },
                { label: 'Low Stock', color: CHART_COLORS.amber },
                { label: 'Out of Stock', color: CHART_COLORS.rose },
              ]}
            />
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={lowStockChartData}
                layout="vertical"
                barGap={4}
                margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid stroke="#f1f5f9" horizontal={false} />
                <XAxis
                  type="number"
                  tick={AXIS_TICK_STYLE}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="partCode"
                  width={62}
                  tick={{ fill: '#334155', fontSize: 11.5, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Bar
                  dataKey="MinReorder"
                  name="Min Reorder Qty"
                  fill={CHART_COLORS.baseline}
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="Available"
                  name="Available Stock"
                  fill={CHART_COLORS.amber}
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                >
                  {lowStockChartData.map((entry) => (
                    <Cell
                      key={entry.partCode}
                      fill={entry.isOutOfStock ? CHART_COLORS.rose : CHART_COLORS.amber}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Clean Structured Low-Stock Summary List */}
          <div className="mt-4 pt-3 border-t border-[#f1f5f9] divide-y divide-[#f8fafc] text-xs">
            {lowStockChartData.map((part) => (
              <div
                key={part.partCode}
                className="py-1.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: part.isOutOfStock
                        ? CHART_COLORS.rose
                        : CHART_COLORS.amber,
                    }}
                  />
                  <span className="font-semibold text-[#0f172a] shrink-0">
                    {part.partCode}
                  </span>
                  <span className="text-[#64748b] truncate">{part.description}</span>
                </div>
                <span className="font-semibold tabular-nums shrink-0 text-[#334155]">
                  <span
                    className={
                      part.isOutOfStock ? 'text-[#e11d48]' : 'text-[#d97706]'
                    }
                  >
                    {part.Available}
                  </span>
                  <span className="text-[#94a3b8]"> / {part.MinReorder}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
