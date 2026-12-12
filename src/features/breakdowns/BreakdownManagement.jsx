import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Eye,
  Calendar,
  RotateCcw,
  AlertTriangle,
  FileText,
  ShieldCheck,
  UserCheck,
  ExternalLink,
  Edit3,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBreakdowns } from '../../context/BreakdownContext';
import { useMachines } from '../../context/MachineContext';
import { useNotifications } from '../../context/NotificationContext';
import { getUsers } from '../users/userService';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import { usePagination } from '../../hooks/usePagination';
import {
  BREAKDOWN_STATUSES,
  BREAKDOWN_STATUS_VARIANTS,
  PRIORITY_VARIANTS,
  MACHINE_CATALOG,
  ENGINEER_OPTIONS,
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  calculateDowntimeMinutes,
  formatDowntime,
  formatDateTimeDisplay,
} from './breakdownData';
import { RCA_STATUS_VARIANTS } from './rcaData';

const BreakdownManagement = () => {
  const navigate = useNavigate();
  const {
    breakdowns,
    addBreakdown,
    updateBreakdown,
    deleteBreakdown,
    getRcaByBreakdownId,
    getNextBreakdownId,
  } = useBreakdowns();
  const { machines } = useMachines();
  const { activeRole, user, hasPermission } = useAuth();
  const { notify } = useNotifications();

  // Shared machine catalog from MachineContext (falls back to static MACHINE_CATALOG if empty)
  const machineCatalog = machines.length > 0 ? machines : MACHINE_CATALOG;
  const machineById = machineCatalog.reduce((acc, m) => {
    acc[m.id] = m;
    return acc;
  }, {});

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [priorityFilter, setPriorityFilter] = useState('All Priorities');
  const [selectedDate, setSelectedDate] = useState('');

  // Modals State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [editingBreakdownId, setEditingBreakdownId] = useState(null);
  const [deletingBreakdown, setDeletingBreakdown] = useState(null);
  const [selectedBreakdownId, setSelectedBreakdownId] = useState(null);

  // Report Breakdown Form State (Technician / Production Engineer)
  const [reportForm, setReportForm] = useState({
    machineId: MACHINE_CATALOG[0].id,
    breakdownDate: '2026-11-21',
    startTimeOnly: '10:00',
    category: 'Mechanical',
    priority: 'High',
    problemDescription: '',
    reportedBy: '',
    assignedEngineer: ENGINEER_OPTIONS[0] || '',
  });

  const [backendEngineers, setBackendEngineers] = useState([]);

  const selectedBreakdown =
    breakdowns.find((b) => b.breakdownId === selectedBreakdownId) || null;

  const canReportBreakdown = hasPermission('breakdowns.report');
  const canSubmitRca = hasPermission('breakdowns.submit_rca');
  const canCloseRca = hasPermission('breakdowns.close');
  const canAccessRca = canSubmitRca || canCloseRca;
  const isAdmin =
    hasPermission('admin.manage_users') || hasPermission('admin.manage_roles');

  useEffect(() => {
    if (!canReportBreakdown) return undefined;
    let isMounted = true;
    const loadEngineers = async () => {
      try {
        const users = await getUsers({ role: 'Engineer', status: 'Active' });
        if (!isMounted) return;
        const names = (Array.isArray(users) ? users : [])
          .filter((u) => {
            const roleName = String(u.roleName || u.role || '')
              .trim()
              .toLowerCase();
            const statusVal = String(u.status || '').trim().toLowerCase();
            const isActiveUser =
              (!statusVal || statusVal === 'active') && u.isActive !== false;
            return (!roleName || roleName === 'engineer') && isActiveUser;
          })
          .map((u) => String(u.fullName || u.name || u.employeeCode || '').trim())
          .filter(Boolean);
        setBackendEngineers(names);
      } catch {
        if (isMounted) setBackendEngineers([]);
      }
    };
    loadEngineers();
    return () => {
      isMounted = false;
    };
  }, [canReportBreakdown]);

  const engineerOptions = useMemo(() => {
    const map = new Map();
    for (const name of [...backendEngineers, ...ENGINEER_OPTIONS]) {
      const trimmed = String(name || '').trim();
      if (trimmed && !map.has(trimmed.toLowerCase())) {
        map.set(trimmed.toLowerCase(), trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [backendEngineers]);

  // Role-based record visibility
  const roleScopedBreakdowns = breakdowns.filter((item) => {
    if (activeRole === 'Technician') {
      return item.reportedByRole === 'Technician';
    }
    if (activeRole === 'Production Engineer') {
      return item.reportedByRole === 'Production Engineer';
    }
    // Engineer and Admin can view all breakdown records
    return true;
  });

  // Filtered breakdowns
  const filteredBreakdowns = roleScopedBreakdowns.filter((item) => {
    const machineMeta = machineById[item.machineId];
    const matchesStatus =
      statusFilter === 'All Status' || item.status === statusFilter;
    const matchesPriority =
      priorityFilter === 'All Priorities' || item.priority === priorityFilter;
    const matchesDate = !selectedDate || item.breakdownDate === selectedDate;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [
        item.breakdownId,
        item.machineId,
        machineMeta?.name || item.machineName,
        machineMeta?.model,
        machineMeta?.serialNo,
        item.category,
        item.problemDescription,
        item.reportedBy,
        item.assignedEngineer,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    return matchesStatus && matchesPriority && matchesDate && matchesSearch;
  });

  const {
    currentPage,
    totalPages,
    totalItems,
    startItem,
    endItem,
    paginatedItems: paginatedBreakdowns,
    setCurrentPage,
  } = usePagination(
    filteredBreakdowns,
    10,
    `${activeRole}|${searchQuery}|${statusFilter}|${priorityFilter}|${selectedDate}`
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('All Status');
    setPriorityFilter('All Priorities');
    setSelectedDate('');
  };

  // Open Report Breakdown Modal
  const handleOpenReportModal = () => {
    if (!canReportBreakdown) return;
    const defaultReporter = user?.name || activeRole || 'Technician';
    const firstMachine = machineCatalog[0] || MACHINE_CATALOG[0];
    setEditingBreakdownId(null);
    setReportForm({
      machineId: firstMachine.id,
      breakdownDate: '2026-11-21',
      startTimeOnly: '10:00',
      category: 'Mechanical',
      priority: 'High',
      problemDescription: '',
      reportedBy: defaultReporter,
      assignedEngineer: engineerOptions[0] || '',
    });
    setIsReportModalOpen(true);
  };

  // Admin: Open Edit Breakdown Modal
  const handleOpenEditBreakdown = (item) => {
    if (!isAdmin) return;
    const startParts = String(item.breakdownStartTime || '').split('T');
    setEditingBreakdownId(item.breakdownId);
    setReportForm({
      machineId: item.machineId || machineCatalog[0]?.id || MACHINE_CATALOG[0].id,
      breakdownDate: item.breakdownDate || startParts[0] || '2026-11-21',
      startTimeOnly: startParts[1]?.slice(0, 5) || '10:00',
      category: item.category || 'Mechanical',
      priority: item.priority || 'High',
      problemDescription: item.problemDescription || '',
      reportedBy: item.reportedBy || '',
      assignedEngineer:
        item.assignedEngineer && item.assignedEngineer !== 'Unassigned'
          ? item.assignedEngineer
          : engineerOptions[0] || '',
    });
    setIsReportModalOpen(true);
  };

  const handleConfirmDeleteBreakdown = () => {
    if (!isAdmin || !deletingBreakdown) return;
    const removedId = deletingBreakdown.breakdownId;
    deleteBreakdown(removedId);
    setDeletingBreakdown(null);
    notify({
      type: 'info',
      title: 'Breakdown Deleted',
      message: `Breakdown ${removedId} has been removed.`,
      roles: ['Admin'],
      route: '/breakdowns',
    });
  };

  const handleReportMachineChange = (machineId) => {
    setReportForm((prev) => ({
      ...prev,
      machineId,
    }));
  };

  const handleReportSubmit = (e) => {
    e.preventDefault();
    if (!canReportBreakdown && !(isAdmin && editingBreakdownId)) return;
    const machineObj =
      machineById[reportForm.machineId] ||
      machineCatalog[0] ||
      MACHINE_CATALOG[0];
    const assignedEngineer =
      String(reportForm.assignedEngineer || engineerOptions[0] || '').trim() ||
      'Unassigned';

    if (editingBreakdownId && isAdmin) {
      updateBreakdown(editingBreakdownId, {
        machineId: machineObj.id,
        machineName: machineObj.name,
        breakdownDate: reportForm.breakdownDate,
        breakdownStartTime: `${reportForm.breakdownDate}T${reportForm.startTimeOnly}`,
        category: reportForm.category,
        priority: reportForm.priority,
        problemDescription: reportForm.problemDescription.trim(),
        reportedBy: reportForm.reportedBy.trim(),
        assignedEngineer,
      });
      setIsReportModalOpen(false);
      setEditingBreakdownId(null);
      notify({
        type: 'success',
        title: 'Breakdown Updated',
        message: `${editingBreakdownId} has been updated.`,
        roles: ['Admin', 'Engineer'],
        route: '/breakdowns',
      });
      return;
    }

    const newRecord = {
      breakdownId: getNextBreakdownId(),
      machineId: machineObj.id,
      machineName: machineObj.name,
      breakdownDate: reportForm.breakdownDate,
      breakdownStartTime: `${reportForm.breakdownDate}T${reportForm.startTimeOnly}`,
      repairStartTime: '',
      actualRepairCompletionTime: '',
      category: reportForm.category,
      priority: reportForm.priority,
      problemDescription: reportForm.problemDescription.trim(),
      reportedBy: reportForm.reportedBy.trim(),
      reportedByRole: activeRole,
      assignedEngineer,
      status: assignedEngineer !== 'Unassigned' ? 'Assigned' : 'Reported',
      engineerRemarks: '',
      imageName: '',
      imageUrl: null,
      rca: null,
      adminRemarks: '',
      closedBy: '',
      closedAt: '',
    };

    addBreakdown(newRecord);
    setIsReportModalOpen(false);
    notify({
      type: 'warning',
      title: 'Breakdown Reported',
      message: `${newRecord.breakdownId} reported for ${newRecord.machineId} (${newRecord.priority} priority).`,
      roles: ['Admin', 'Engineer', 'Production Engineer'],
      route: '/breakdowns',
    });
  };

  // Open Details Modal
  const handleOpenDetails = (item) => {
    setSelectedBreakdownId(item.breakdownId);
  };

  return (
    <div className="space-y-5">
      {/* Role Selector Bar */}
      <section className="bg-white rounded-2xl border border-[#edf1f7] p-4 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a]">
            Breakdown Management Workflow
          </h2>
        </div>
      </section>

      {/* Breakdown Records Table Card */}
      <section className="bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col overflow-hidden">
        <div className="p-6 border-b border-[#f1f5f9] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#0f172a]">
                Machine Breakdown Records
              </h3>
              <p className="text-xs font-medium text-[#64748b] mt-0.5">
                Downtime is calculated from Breakdown Start Time to Actual Repair Completion Time (highlighted if &gt; 30 mins)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 ml-auto shrink-0">
              {canAccessRca && (
                <button
                  type="button"
                  onClick={() => navigate('/breakdowns/rca')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#eef4ff] hover:bg-[#0b57d0] text-[#0b57d0] hover:text-white text-xs font-bold transition-all cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>RCA Management</span>
                </button>
              )}

              {/* Report Breakdown Button — visible for Technician & Production Engineer */}
              {canReportBreakdown && (
                <button
                  type="button"
                  onClick={handleOpenReportModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Report Breakdown</span>
                </button>
              )}
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search ID, machine, category, engineer..."
                className="w-full sm:w-64"
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 px-3 bg-[#f3f6fb] border border-[#d6deeb] rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0] cursor-pointer"
              >
                {BREAKDOWN_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9 px-3 bg-[#f3f6fb] border border-[#d6deeb] rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0] cursor-pointer"
              >
                {['All Priorities', ...PRIORITY_OPTIONS].map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Calendar className="w-3.5 h-3.5 text-[#0b57d0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  title="Filter by Breakdown Date"
                  className="h-9 pl-8 pr-3 bg-[#f3f6fb] hover:bg-[#edf2f9] focus:bg-white border border-[#d6deeb] focus:border-[#0b57d0] rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none cursor-pointer"
                />
              </div>

              {(searchQuery ||
                statusFilter !== 'All Status' ||
                priorityFilter !== 'All Priorities' ||
                selectedDate) && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="h-9 px-3 rounded-xl bg-[#f3f6fb] hover:bg-[#e8effa] text-[#334155] hover:text-[#0b57d0] text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
            </div>

            <span className="px-3 py-1 rounded-full bg-[#eef4ff] text-[#0b57d0] text-xs font-bold">
              {filteredBreakdowns.length} Records
            </span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8fafc] border-b border-[#f1f5f9] text-[11px] font-bold text-[#64748b] uppercase tracking-wider">
                <th className="py-3.5 px-4 whitespace-nowrap">Breakdown ID</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Machine ID</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Machine Name</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Reported Date &amp; Time</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Assigned Engineer</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Downtime</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
              {paginatedBreakdowns.map((item) => {
                const machineMeta = machineById[item.machineId];
                const downtimeMins = calculateDowntimeMinutes(
                  item.breakdownStartTime,
                  item.actualRepairCompletionTime
                );
                const exceeds30 = downtimeMins !== null && downtimeMins > 30;
                const linkedRca = getRcaByBreakdownId(item.breakdownId);

                return (
                  <tr
                    key={item.breakdownId}
                    className={`transition-colors ${exceeds30
                      ? 'bg-[#feeceb]/35 hover:bg-[#feeceb]/55'
                      : 'hover:bg-[#f8fafc]/80'
                      }`}
                  >
                    <td className="py-3.5 px-4 font-bold text-[#0f172a] whitespace-nowrap">
                      {item.breakdownId}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#0b57d0] whitespace-nowrap">
                      {item.machineId}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#0f172a] whitespace-nowrap">
                      {machineMeta?.name || item.machineName}
                    </td>
                    <td className="py-3.5 px-4 text-[#64748b] whitespace-nowrap">
                      {formatDateTimeDisplay(item.breakdownStartTime)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#334155] whitespace-nowrap">
                      {item.assignedEngineer}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <span
                          className={`font-bold ${exceeds30 ? 'text-[#b91c1c]' : 'text-[#0f172a]'
                            }`}
                        >
                          {formatDowntime(downtimeMins)}
                        </span>
                        {exceeds30 && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#dc2626]">
                            <AlertTriangle className="w-3 h-3" />
                            &gt; 30 mins (RCA)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge
                        status={item.status}
                        variant={BREAKDOWN_STATUS_VARIANTS[item.status] || 'blue'}
                        showDot
                        className="px-2.5 py-0.5 text-xs"
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      {item.status !== 'Closed' && canSubmitRca && exceeds30 && (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/breakdowns/rca/form?breakdownId=${encodeURIComponent(
                                item.breakdownId
                              )}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#feeceb] hover:bg-[#dc2626] text-[#b91c1c] hover:text-white text-xs font-bold transition-all cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{linkedRca ? 'Open RCA' : 'Fill RCA'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenDetails(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#eef4ff] hover:bg-[#0b57d0] text-[#0b57d0] hover:text-white text-xs font-bold transition-all cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Details</span>
                      </button>

                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenEditBreakdown(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#f3f6fb] hover:bg-[#e2e8f0] text-[#334155] text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBreakdown(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#feeceb] hover:bg-[#dc2626] text-[#b91c1c] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredBreakdowns.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#64748b]">
                    No breakdown records match the current role and filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          startItem={startItem}
          endItem={endItem}
          onPageChange={setCurrentPage}
        />
      </section>

      {/* Modal 1: Report / Edit Breakdown Form */}
      <Modal
        isOpen={isReportModalOpen && (canReportBreakdown || (isAdmin && Boolean(editingBreakdownId)))}
        onClose={() => {
          setIsReportModalOpen(false);
          setEditingBreakdownId(null);
        }}
        title={
          editingBreakdownId
            ? `Edit Breakdown — ${editingBreakdownId}`
            : 'Report Machine Breakdown'
        }
        subtitle={
          editingBreakdownId
            ? 'Update breakdown details and assigned engineer'
            : 'Log a machine fault with start time, category, and priority'
        }
        scrollable
      >
        <form onSubmit={handleReportSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#334155] mb-1.5">
              Machine Name / Machine ID *
            </label>
            <select
              value={reportForm.machineId}
              onChange={(e) => handleReportMachineChange(e.target.value)}
              className="w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-semibold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
            >
              {machineCatalog.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} — {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">
                Breakdown Date *
              </label>
              <input
                type="date"
                required
                value={reportForm.breakdownDate}
                onChange={(e) =>
                  setReportForm({ ...reportForm, breakdownDate: e.target.value })
                }
                className="w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#334155] mb-1.5">
                Breakdown Start Time *
              </label>
              <input
                type="time"
                required
                value={reportForm.startTimeOnly}
                onChange={(e) =>
                  setReportForm({ ...reportForm, startTimeOnly: e.target.value })
                }
                className="w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">
                Breakdown Category *
              </label>
              <select
                value={reportForm.category}
                onChange={(e) =>
                  setReportForm({ ...reportForm, category: e.target.value })
                }
                className="w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#334155] mb-1.5">
                Priority *
              </label>
              <select
                value={reportForm.priority}
                onChange={(e) =>
                  setReportForm({ ...reportForm, priority: e.target.value })
                }
                className="w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              >
                {PRIORITY_OPTIONS.map((pr) => (
                  <option key={pr} value={pr}>
                    {pr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#334155] mb-1.5">
                Reported By *
              </label>
              <input
                type="text"
                required
                value={reportForm.reportedBy}
                onChange={(e) =>
                  setReportForm({ ...reportForm, reportedBy: e.target.value })
                }
                className="w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-semibold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#334155] mb-1.5">
              Assign Engineer *
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-[#0b57d0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                required
                value={reportForm.assignedEngineer || engineerOptions[0] || ''}
                onChange={(e) =>
                  setReportForm({
                    ...reportForm,
                    assignedEngineer: e.target.value,
                  })
                }
                className="w-full h-10 pl-9 pr-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              >
                {engineerOptions.map((eng) => (
                  <option key={eng} value={eng}>
                    {eng}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#334155] mb-1.5">
              Problem Description *
            </label>
            <textarea
              rows={3}
              required
              value={reportForm.problemDescription}
              onChange={(e) =>
                setReportForm({ ...reportForm, problemDescription: e.target.value })
              }
              placeholder="Describe alarm codes, observed symptoms, or machine stoppage details..."
              className="w-full p-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-medium text-[#0f172a] placeholder-[#94a3b8] focus:outline-none focus:border-[#0b57d0]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#f1f5f9]">
            <button
              type="button"
              onClick={() => setIsReportModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#d6deeb] font-bold text-[#475569] hover:bg-[#f8fafc] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] cursor-pointer"
            >
              {editingBreakdownId ? 'Save Changes' : 'Submit Breakdown Report'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Simplified Breakdown Details */}
      <Modal
        isOpen={Boolean(selectedBreakdown)}
        onClose={() => setSelectedBreakdownId(null)}
        maxWidth="max-w-3xl"
        scrollable
        headerContent={
          selectedBreakdown && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-1 rounded-lg bg-[#eef4ff] text-[#0b57d0] text-xs font-extrabold">
                {selectedBreakdown.breakdownId}
              </span>
              <span className="text-base font-extrabold text-[#0f172a]">
                {selectedBreakdown.machineId} — {selectedBreakdown.machineName}
              </span>
              <StatusBadge
                status={selectedBreakdown.status}
                variant={BREAKDOWN_STATUS_VARIANTS[selectedBreakdown.status] || 'blue'}
                showDot
                className="px-2.5 py-0.5 text-xs"
              />
            </div>
          )
        }
        footer={
          <button
            type="button"
            onClick={() => setSelectedBreakdownId(null)}
            className="px-5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold cursor-pointer"
          >
            Close Details
          </button>
        }
      >
        {selectedBreakdown &&
          (() => {
            const downtimeMins = calculateDowntimeMinutes(
              selectedBreakdown.breakdownStartTime,
              selectedBreakdown.actualRepairCompletionTime
            );
            const exceeds30 = downtimeMins !== null && downtimeMins > 30;
            const linkedRca = getRcaByBreakdownId(selectedBreakdown.breakdownId);
            const rcaStatusLabel = linkedRca
              ? linkedRca.status
              : exceeds30
                ? 'RCA Required'
                : 'Not Required';

            return (
              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                {/* Downtime > 30m Indicator */}
                {exceeds30 && (
                  <div className="p-3.5 rounded-xl bg-[#feeceb] border border-[#fecaca] text-[#991b1b] flex items-center gap-2.5 font-bold">
                    <AlertTriangle className="w-4 h-4 text-[#dc2626] shrink-0" />
                    <span>
                      Downtime ({formatDowntime(downtimeMins)}) exceeded 30 minutes — RCA Required.
                    </span>
                  </div>
                )}

                {/* Core Breakdown Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 p-4 rounded-xl bg-[#f8fafc] border border-[#edf1f7]">
                  <div>
                    <p className="text-[#64748b]">Breakdown ID</p>
                    <p className="font-bold text-[#0f172a] mt-0.5">
                      {selectedBreakdown.breakdownId}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Machine</p>
                    <p className="font-bold text-[#0f172a] mt-0.5">
                      {selectedBreakdown.machineId} — {selectedBreakdown.machineName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Type &amp; Priority</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="font-bold text-[#0f172a]">
                        {selectedBreakdown.category}
                      </span>
                      <StatusBadge
                        status={selectedBreakdown.priority}
                        variant={PRIORITY_VARIANTS[selectedBreakdown.priority] || 'blue'}
                        className="px-2 py-0.5 text-[10.5px]"
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Reported By</p>
                    <p className="font-bold text-[#0f172a] mt-0.5">
                      {selectedBreakdown.reportedBy} ({selectedBreakdown.reportedByRole})
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Assigned Engineer</p>
                    <p className="font-bold text-[#0b57d0] mt-0.5">
                      {selectedBreakdown.assignedEngineer}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Breakdown Start Time</p>
                    <p className="font-semibold text-[#0f172a] mt-0.5">
                      {formatDateTimeDisplay(selectedBreakdown.breakdownStartTime)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Repair Start Time</p>
                    <p className="font-semibold text-[#0f172a] mt-0.5">
                      {formatDateTimeDisplay(selectedBreakdown.repairStartTime)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748b]">Actual Repair Completion</p>
                    <p className="font-semibold text-[#0f172a] mt-0.5">
                      {formatDateTimeDisplay(
                        selectedBreakdown.actualRepairCompletionTime
                      )}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-3 pt-2 border-t border-[#edf1f7] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#64748b] font-semibold">
                      Total Machine Downtime (Repair Completion − Breakdown Start):
                    </span>
                    <span
                      className={`text-sm font-extrabold ${exceeds30 ? 'text-[#dc2626]' : 'text-[#0b57d0]'
                        }`}
                    >
                      {formatDowntime(downtimeMins)}
                    </span>
                  </div>
                </div>

                {/* Problem Description & Engineer Remarks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#edf1f7]">
                    <p className="font-extrabold text-[#0f172a] mb-1.5">
                      Problem Description
                    </p>
                    <p className="text-[#334155] leading-relaxed">
                      {selectedBreakdown.problemDescription}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#edf1f7]">
                    <p className="font-extrabold text-[#0f172a] mb-1.5">
                      Engineer Remarks
                    </p>
                    <p className="text-[#334155] leading-relaxed">
                      {selectedBreakdown.engineerRemarks ||
                        'No engineer inspection remarks recorded yet.'}
                    </p>
                  </div>
                </div>

                {/* Compact RCA Status & Navigation */}
                <div className="p-4 rounded-xl bg-[#eef4ff]/50 border border-[#dce7ff] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <FileText className="w-4 h-4 text-[#0b57d0]" />
                      <span className="font-extrabold text-[#0f172a]">
                        RCA Status:
                      </span>
                      <StatusBadge
                        status={rcaStatusLabel}
                        variant={
                          RCA_STATUS_VARIANTS[rcaStatusLabel] ||
                          (exceeds30 ? 'red' : 'gray')
                        }
                        showDot={rcaStatusLabel !== 'Not Required'}
                        className="px-2.5 py-0.5 text-[11px]"
                      />
                    </div>
                    <p className="text-[#475569]">
                      {linkedRca
                        ? canCloseRca
                          ? `RCA ${linkedRca.rcaId} is linked. Review and approve/close it from RCA Management.`
                          : `RCA ${linkedRca.rcaId} is linked to this breakdown.`
                        : exceeds30
                          ? 'Downtime exceeded 30 minutes. Engineer must submit the RCA report before Admin can close this breakdown.'
                          : 'RCA is not required unless machine downtime exceeds 30 minutes.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canCloseRca && linkedRca && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetRcaId = linkedRca.rcaId;
                          setSelectedBreakdownId(null);
                          navigate(
                            `/breakdowns/rca/report?rcaId=${encodeURIComponent(
                              targetRcaId
                            )}`
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View RCA Report</span>
                      </button>
                    )}

                    {canSubmitRca && exceeds30 && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = selectedBreakdown.breakdownId;
                          setSelectedBreakdownId(null);
                          navigate(
                            `/breakdowns/rca/form?breakdownId=${encodeURIComponent(
                              targetId
                            )}`
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>
                          {linkedRca ? 'View RCA Report' : 'Fill RCA'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Read-only Closure Info (only when already closed via RCA Management) */}
                {selectedBreakdown.status === 'Closed' && (
                  <div className="p-4 rounded-xl bg-[#e8f8ef]/60 border border-[#bbf7d0] space-y-1.5">
                    <h4 className="font-extrabold text-[#15803d] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#16a34a]" />
                      <span>Closure Summary</span>
                    </h4>
                    {selectedBreakdown.adminRemarks && (
                      <p className="text-[#334155]">
                        {selectedBreakdown.adminRemarks}
                      </p>
                    )}
                    {selectedBreakdown.closedBy && (
                      <p className="text-[11px] text-[#475569]">
                        Closed by{' '}
                        <strong className="text-[#0f172a]">
                          {selectedBreakdown.closedBy}
                        </strong>{' '}
                        at <strong>{selectedBreakdown.closedAt}</strong>
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
      </Modal>
      {/* Modal 4: Admin Delete Breakdown Confirmation */}
      <Modal
        isOpen={isAdmin && Boolean(deletingBreakdown)}
        onClose={() => setDeletingBreakdown(null)}
        title="Delete Breakdown Record"
        subtitle={deletingBreakdown ? `Breakdown: ${deletingBreakdown.breakdownId}` : ''}
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-4 text-xs">
          <p className="text-[#334155] font-medium leading-relaxed">
            Are you sure you want to delete breakdown{' '}
            <strong className="text-[#0f172a]">{deletingBreakdown?.breakdownId}</strong>{' '}
            for <strong className="text-[#0b57d0]">{deletingBreakdown?.machineId}</strong>? Any linked RCA draft/report will also be removed.
          </p>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#f1f5f9]">
            <button
              type="button"
              onClick={() => setDeletingBreakdown(null)}
              className="px-4 py-2 rounded-xl border border-[#d6deeb] font-bold text-[#475569] hover:bg-[#f8fafc] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteBreakdown}
              className="px-4 py-2 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Breakdown</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BreakdownManagement;
