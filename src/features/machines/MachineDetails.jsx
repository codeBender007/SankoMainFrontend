import { useEffect, useState } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import {
  Cpu,
  Clock,
  RefreshCw,
  Activity,
  Wrench,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Gauge,
  Thermometer,
  Zap,
  Layers,
} from 'lucide-react';
import {
  EQUIPMENT_TYPES,
  CATEGORY_FIELDS,
  machineProfiles,
  auxiliarySpecs,
  machineMaintenanceHistory,
  machineRecentBreakdowns,
  machineService,
} from './machineService';
import { useMachines } from '../../context/MachineContext';
import StatusBadge from '../../components/common/StatusBadge';
import TablePagination from '../../components/common/TablePagination';
import { usePagination } from '../../hooks/usePagination';

const INJECTION = 'Injection Moulding Machine';

const buildMachineProfile = (item) => {
  const known = machineProfiles[item.id];
  // Non-injection equipment (twin loaders, dryers) has no stroke/cycle telemetry
  if (item.equipmentType && item.equipmentType !== INJECTION) {
    return {
      ...item,
      status: item.status || 'Running',
      runningHours: item.runningHours || '0 hrs',
      availability: item.uptime || '—',
    };
  }
  if (known) {
    return {
      ...known,
      ...item,
      name: item.name || known.name,
      line: item.line || known.line,
      status: item.status || known.status,
      runningHours: item.runningHours || known.runningHours,
      availability: item.uptime || known.availability,
    };
  }
  return {
    ...item,
    id: item.id,
    name: item.name,
    line: item.line,
    status: item.status || 'Running',
    runningHours: item.runningHours || '0 hrs',
    cycleCounter: '84,200 shots',
    clampingForce: '250 Ton',
    screwDiameter: '55 mm',
    maxShotWeight: '480 g',
    motorRating: '45 kW Servo',
    cycleTime: '29.0 sec',
    oilTemp: '41.2 °C',
    availability: '94.0%',
    oee: '89.5%',
  };
};

const MachineDetails = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { machines } = useMachines();

  const allProfiles = machines.map(buildMachineProfile);
  const queryId = searchParams.get('id') || location.state?.machine?.id || machines[0]?.id || 'IMM-01';
  const [fetchedMachine, setFetchedMachine] = useState(null);

  useEffect(() => {
    let active = true;
    if (!queryId) return undefined;
    machineService
      .fetchMachineById(queryId)
      .then((res) => {
        if (active && res) setFetchedMachine(res);
      })
      .catch(() => {
        // Fallback to list/state profile if single-record fetch is unavailable
      });
    return () => {
      active = false;
    };
  }, [queryId]);

  const matchedProfile =
    (fetchedMachine && fetchedMachine.id === queryId
      ? buildMachineProfile(fetchedMachine)
      : null) ||
    allProfiles.find((m) => m.id === queryId) ||
    (location.state?.machine ? buildMachineProfile(location.state.machine) : null) ||
    allProfiles[0] ||
    machineProfiles['IMM-01'];

  const maintenancePagination = usePagination(
    machineMaintenanceHistory,
    10,
    matchedProfile.id
  );
  const selectedId = matchedProfile.id;
  const machine = matchedProfile;
  const equipmentType = machine.equipmentType || INJECTION;
  const isInjection = equipmentType === INJECTION;
  const hasCategory = (CATEGORY_FIELDS[equipmentType] || []).includes('category');

  const registerFields = [
    ['Machine ID', machine.id],
    ['Machine Name', machine.name],
    ...(hasCategory ? [['Category', machine.category]] : []),
    ['Model', machine.model],
    ['Make', machine.make],
    ['Type', machine.type],
    ['Serial No', machine.serialNo],
    ['Year of Manufacture', machine.yearOfManufacture],
    ['Installation Date', machine.installationDate],
    ['Max Connected Load', machine.maxLoad],
    ['Master List Section', equipmentType],
    ['Production Line', machine.line],
  ];
  const specFields = isInjection
    ? [
        ...registerFields,
        ['Clamping Force', machine.clampingForce],
        ['Screw Diameter', machine.screwDiameter],
        ['Max Shot Weight', machine.maxShotWeight],
        ['Drive / Motor Rating', machine.motorRating],
        ['Hydraulic / Barrel Temp', machine.oilTemp],
      ]
    : [...registerFields, ...(auxiliarySpecs[equipmentType] || [])];

  const telemetryRows = isInjection
    ? [
        [Thermometer, 'Barrel Heater Zones (1-4)', 'Normal (220°C)', true],
        [Zap, 'Servo Clamping Pressure', '145 Bar • Stable'],
        [Layers, 'Active Mold Tooling ID', 'MLD-SG-204 (4-Cavity)'],
      ]
    : [
        [
          Thermometer,
          equipmentType === 'Hot Air Dryer' ? 'Process Air Temperature' : 'Vacuum Level',
          equipmentType === 'Hot Air Dryer' ? 'Normal (80°C)' : 'Normal (-0.45 bar)',
          true,
        ],
        [Zap, 'Current Load', machine.load || '—'],
        [Layers, 'Assigned Production Line', machine.line],
      ];

  const rawCycles = parseInt(String(machine.cycleCounter || '').replace(/,/g, ''), 10) || 0;
  const rawHours = parseInt(String(machine.runningHours || '').replace(/,/g, ''), 10) || 0;
  const pmProgress = isInjection
    ? Math.min(100, Math.round((rawCycles / 150000) * 100))
    : Math.min(100, Math.round((rawHours / 4000) * 100));

  const handleMachineChange = (id) => {
    setSearchParams({ id });
  };

  return (
    <div className="space-y-5">
      {/* Top Bar: Back to Machine Status + Machine Selector */}
      <div className="bg-white rounded-2xl border border-[#edf1f7] p-4 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/machines')}
            className="p-2 rounded-xl bg-[#f3f6fb] hover:bg-[#eef4ff] text-[#334155] hover:text-[#0b57d0] transition-colors cursor-pointer"
            title="Back to Machine Status"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-extrabold text-[#0b57d0] bg-[#eef4ff] px-2.5 py-0.5 rounded-lg">
                {machine.id}
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0f172a]">
                {machine.name}
              </h2>
              <StatusBadge status={machine.status} className="px-2.5 py-0.5 text-xs" />
            </div>
            <p className="text-xs font-medium text-[#64748b] mt-0.5">
              {equipmentType} • {machine.line}
            </p>
          </div>
        </div>

        {/* Switch Machine Dropdown */}
        <div className="flex items-center gap-2.5">
          <label className="text-xs font-bold text-[#64748b] whitespace-nowrap">
            Select Machine:
          </label>
          <select
            value={selectedId}
            onChange={(e) => handleMachineChange(e.target.value)}
            className="h-9 px-3 bg-[#f3f6fb] border border-[#d6deeb] rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0] cursor-pointer"
          >
            {EQUIPMENT_TYPES.map((group) => {
              const groupItems = allProfiles.filter(
                (m) => (m.equipmentType || INJECTION) === group
              );
              if (groupItems.length === 0) return null;
              return (
                <optgroup key={group} label={group}>
                  {groupItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} — {m.name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>
      </div>

      {/* 4 Telemetry & Counter KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#eef4ff] text-[#0b57d0] flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569]">Running Hours</p>
            <h3 className="text-2xl font-extrabold text-[#0f172a] mt-0.5">
              {machine.runningHours}
            </h3>
            <p className="text-[11px] font-medium text-[#94a3b8]">Cumulative shift hours</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#f3eefe] text-[#7c3aed] flex items-center justify-center shrink-0">
            <RefreshCw className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569]">
              {isInjection ? 'Stroke / Cycle Counter' : 'Max Connected Load'}
            </p>
            <h3 className="text-2xl font-extrabold text-[#0f172a] mt-0.5">
              {isInjection ? machine.cycleCounter : machine.maxLoad}
            </h3>
            <p className="text-[11px] font-medium text-[#94a3b8]">
              {isInjection ? 'PM threshold: 150,000 shots' : `Make: ${machine.make}`}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#e8f8ef] text-[#16a34a] flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569]">Machine Availability</p>
            <h3 className="text-2xl font-extrabold text-[#0f172a] mt-0.5">
              {machine.availability}
            </h3>
            <p className="text-[11px] font-medium text-[#94a3b8]">
              {isInjection ? `OEE Index: ${machine.oee}` : 'Uptime index'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#fff4e5] text-[#ea580c] flex items-center justify-center shrink-0">
            <Gauge className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#475569]">
              {isInjection ? 'Avg. Cycle Time' : 'Current Load'}
            </p>
            <h3 className="text-2xl font-extrabold text-[#0f172a] mt-0.5">
              {isInjection ? machine.cycleTime : machine.load || '—'}
            </h3>
            <p className="text-[11px] font-medium text-[#94a3b8]">
              {isInjection ? `Oil Temp: ${machine.oilTemp}` : `Last updated: ${machine.lastUpdated || '—'}`}
            </p>
          </div>
        </div>
      </section>

      {/* Machine Specifications & Machine Status Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Machine Specifications Card (7 cols) */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6">
          <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-4 mb-5">
            <div>
              <h3 className="text-lg font-extrabold text-[#0f172a]">
                Machine Information &amp; Specifications
              </h3>
              <p className="text-xs font-medium text-[#64748b] mt-0.5">
                Technical parameters and factory line configuration
              </p>
            </div>
            <Cpu className="w-5 h-5 text-[#0b57d0]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {specFields.map(([label, value]) => (
              <div key={label} className="p-4 rounded-xl bg-[#f8fafc] border border-[#edf1f7]">
                <p className="text-xs font-medium text-[#64748b]">{label}</p>
                <p
                  className={`text-sm font-extrabold mt-1 ${
                    label === 'Machine ID' ? 'text-[#0b57d0]' : 'text-[#0f172a]'
                  }`}
                >
                  {value || '—'}
                </p>
              </div>
            ))}
            <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#edf1f7]">
              <p className="text-xs font-medium text-[#64748b]">Current Operational Status</p>
              <StatusBadge status={machine.status} className="px-2.5 py-0.5 text-xs mt-1" />
            </div>
          </div>
        </section>

        {/* Machine Status Overview / Health Diagnostics (5 cols) */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-4 mb-5">
              <div>
                <h3 className="text-lg font-extrabold text-[#0f172a]">Machine Status Overview</h3>
                <p className="text-xs font-medium text-[#64748b] mt-0.5">
                  {isInjection
                    ? 'Subsystem health & stroke cycle utilization'
                    : 'Subsystem health & operating hours utilization'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#eef4ff] text-[#0b57d0] text-xs font-bold">
                Live Telemetry
              </span>
            </div>

            <div className="space-y-3.5">
              {telemetryRows.map(([Icon, label, value, badge]) => (
                <div key={label} className="p-3.5 rounded-xl bg-[#f4f7fb] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[#0b57d0]" />
                    <span className="text-xs font-semibold text-[#334155]">{label}</span>
                  </div>
                  <span
                    className={
                      badge
                        ? 'text-xs font-bold text-[#15803d] bg-[#e8f8ef] px-2.5 py-0.5 rounded-full'
                        : 'text-xs font-bold text-[#0f172a]'
                    }
                  >
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* PM Cycle Progress Bar */}
          <div className="mt-5 pt-4 border-t border-[#f1f5f9]">
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span className="text-[#475569]">{isInjection ? 'PM Stroke Counter Progress' : 'PM Running Hours Progress'}</span>
              <span className="text-[#0b57d0]">{isInjection ? `${machine.cycleCounter} / 150,000` : `${machine.runningHours} / 4,000 hrs`}</span>
            </div>
            <div className="w-full h-2 bg-[#e2e8f0] rounded-full overflow-hidden">
              <div className="h-full bg-[#0b57d0] rounded-full" style={{ width: `${pmProgress}%` }} />
            </div>
          </div>
        </section>
      </div>

      {/* Maintenance History & Recent Breakdown History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Maintenance History Table (7 cols) */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="p-6 border-b border-[#f1f5f9] flex items-center justify-between">
            <div>
              <h3 className="text-lg font-extrabold text-[#0f172a]">Maintenance History</h3>
              <p className="text-xs font-medium text-[#64748b] mt-0.5">
                Preventive and corrective maintenance log for {machine.id}
              </p>
            </div>
            <Wrench className="w-5 h-5 text-[#0b57d0]" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#f1f5f9] text-[11px] font-bold text-[#64748b] uppercase tracking-wider">
                  <th className="py-3.5 px-5">Maintenance Date</th>
                  <th className="py-3.5 px-5">Maintenance Type</th>
                  <th className="py-3.5 px-5">Description</th>
                  <th className="py-3.5 px-5">Technician</th>
                  <th className="py-3.5 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {maintenancePagination.paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[#f8fafc]/80 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[#0f172a] whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="py-3.5 px-5 font-bold text-[#0b57d0] whitespace-nowrap">
                      {item.type}
                    </td>
                    <td className="py-3.5 px-5 text-[#475569] max-w-xs">
                      {item.description}
                    </td>
                    <td className="py-3.5 px-5 text-[#334155] font-medium whitespace-nowrap">
                      {item.technician}
                    </td>
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#e8f8ef] text-[#15803d]">
                        <CheckCircle2 className="w-3 h-3" />
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <TablePagination
            currentPage={maintenancePagination.currentPage}
            totalPages={maintenancePagination.totalPages}
            totalItems={maintenancePagination.totalItems}
            startItem={maintenancePagination.startItem}
            endItem={maintenancePagination.endItem}
            onPageChange={maintenancePagination.setCurrentPage}
          />
        </section>

        {/* Recent Breakdown History (5 cols) */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
          <div className="p-6 border-b border-[#f1f5f9] flex items-center justify-between">
            <div>
              <h3 className="text-lg font-extrabold text-[#0f172a]">Recent Breakdown History</h3>
              <p className="text-xs font-medium text-[#64748b] mt-0.5">
                Past fault incidents logged on {machine.id}
              </p>
            </div>
            <AlertTriangle className="w-5 h-5 text-[#dc2626]" />
          </div>

          <div className="p-5 space-y-3">
            {machineRecentBreakdowns.map((bd) => (
              <div
                key={bd.id}
                className="p-4 rounded-xl bg-[#f8fafc] border border-[#edf1f7] flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-[#0b57d0]">{bd.id}</span>
                    <span className="text-xs font-bold text-[#0f172a]">{bd.category}</span>
                  </div>
                  <p className="text-xs text-[#64748b] mt-1">
                    {bd.date} • Technician: <strong className="text-[#334155]">{bd.technician}</strong>
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <StatusBadge
                    status={bd.status}
                    variant={bd.status === 'Resolved' ? 'green' : 'orange'}
                    className="px-2.5 py-0.5 text-[11px]"
                  />
                  <p className="text-[11px] font-bold text-[#64748b] mt-1">
                    Downtime: {bd.downtime}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default MachineDetails;
