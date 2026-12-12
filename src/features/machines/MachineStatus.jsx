import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Upload, ClipboardCheck, Edit3, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { useMachines } from '../../context/MachineContext';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import TablePagination from '../../components/common/TablePagination';
import { usePagination } from '../../hooks/usePagination';
import { MACHINE_STATUSES, CATEGORY_FIELDS, machineService } from './machineService';
import { getMachineChecksheetPermissions } from './checksheetService';
import ExcelUploadModal from './ExcelUploadModal';

const ID_PREFIX = {
  'Injection Moulding Machine': 'IMM',
  'Twin Loader': 'TL',
  'Hot Air Dryer': 'HAD',
  'Mold Temperature Controller': 'MTC',
  Robot: 'RBT',
  Grinder: 'GRD',
  Utilities: 'UTL',
  Assembly: 'ASM',
};

const inputCls =
  'w-full h-10 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl font-semibold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]';

const emptyForm = (machines, equipmentType = '') => {
  const prefix = ID_PREFIX[equipmentType] || 'MCH';
  const count = machines.filter((m) => m.id.startsWith(`${prefix}-`)).length + 1;
  return {
    id: `${prefix}-${String(count).padStart(2, '0')}`,
    name: '',
    equipmentType,
    category: '',
    make: '',
    model: '',
    type: 'Electrical',
    serialNo: '',
    yearOfManufacture: '',
    installationDate: '',
    maxLoad: '',
    machineSrNo: '',
    approxCost: '',
    remarks: '',
    status: 'Running',
    runningHours: '0',
    lastMaintenance: '2026-11-20',
  };
};

const toIsoDateInput = (value) => {
  if (!value || value === '—') return '';
  const trimmed = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const toNumericHoursInput = (value) => {
  const digits = String(value ?? '').replace(/[^0-9]/g, '');
  return digits || '0';
};

const MachineStatus = () => {
  const navigate = useNavigate();
  const {
    machines,
    machineFilterOptions,
    isMachinesLoading,
    machinesError,
    refreshMachines,
    addMachine,
    updateMachine,
    deactivateMachine,
    machineChecksheets,
  } = useMachines();
  const { hasPermission } = useAuth();
  const canAddMachine = hasPermission('machines.add');
  const canEditMachine = hasPermission('machines.edit');
  const isAdmin =
    hasPermission('admin.manage_users') || hasPermission('admin.manage_roles');
  const canDeleteMachine = isAdmin && canEditMachine;
  const checksheetPerms = getMachineChecksheetPermissions(hasPermission);

  const submittedCount = machineChecksheets.filter(
    (r) => r.status === 'Submitted'
  ).length;
  const engineerApprovedCount = machineChecksheets.filter(
    (r) => r.status === 'Engineer Approved'
  ).length;
  const technicianActiveCount = machineChecksheets.filter(
    (r) => r.status === 'Draft' || r.status === 'Submitted'
  ).length;

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');

  // Add / Edit Machine Popup Modal State
  const [isMachineModalOpen, setIsMachineModalOpen] = useState(false);
  const [editingMachineId, setEditingMachineId] = useState(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [formData, setFormData] = useState(() => emptyForm(machines));
  const [modalError, setModalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingMachine, setDeletingMachine] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const { notify } = useNotifications();

  const TABLE_COLUMNS = [
    { key: 'sno', label: 'S.NO.' },
    { key: 'name', label: 'MACHINE NAME' },
    { key: 'category', label: 'CATEGORY' },
    { key: 'machineSrNo', label: 'MACHINE SR NO' },
    { key: 'model', label: 'MODEL' },
    { key: 'make', label: 'MAKE' },
    { key: 'type', label: 'TYPE' },
    { key: 'serialNo', label: 'Serial No' },
    { key: 'yearOfManufacture', label: 'YEAR OF MANUFACTURE' },
    { key: 'installationDate', label: 'INSTALLATION DATE' },
    { key: 'maxLoad', label: 'MAX CONNECTED LOAD' },
  ];

  const formHasField = (key) => (CATEGORY_FIELDS[formData.equipmentType] || []).includes(key);

  const mainMachineOptions = (() => {
    const fromApi = Array.isArray(machineFilterOptions?.main_machines)
      ? machineFilterOptions.main_machines.filter(Boolean)
      : [];
    if (fromApi.length > 0) return fromApi;

    const seen = new Set();
    machines.forEach((m) => {
      const val = String(m.equipmentType ?? '').trim();
      if (val) seen.add(val);
    });
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  })();

  const formCategoryOptions =
    formData.equipmentType && !mainMachineOptions.includes(formData.equipmentType)
      ? [formData.equipmentType, ...mainMachineOptions]
      : mainMachineOptions;

  const filteredMachines = machines.filter((machine) => {
    const matchesType =
      typeFilter === 'All' ||
      String(machine.equipmentType ?? '').trim().toLowerCase() ===
      typeFilter.trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [machine.id, machine.name, machine.model, machine.make, machine.serialNo, machine.line]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    return matchesType && matchesSearch;
  });

  const {
    currentPage,
    totalPages,
    totalItems,
    startItem,
    endItem,
    paginatedItems: paginatedMachines,
    setCurrentPage,
  } = usePagination(filteredMachines, 10, `${searchQuery}|${typeFilter}`);

  const handleOpenAddModal = () => {
    if (!canAddMachine) return;
    setEditingMachineId(null);
    setModalError('');
    const defaultCategory =
      typeFilter === 'All' ? mainMachineOptions[0] || '' : typeFilter;
    setFormData(emptyForm(machines, defaultCategory));
    setIsMachineModalOpen(true);
  };

  const handleOpenEditModal = async (machine) => {
    if (!canEditMachine || !machine) return;
    setEditingMachineId(machine.id);
    setModalError('');
    const mapMachineToForm = (m) => ({
      id: m.id || '',
      name: m.name || '',
      equipmentType: m.equipmentType || mainMachineOptions[0] || '',
      category: m.category || '',
      make: m.make || '',
      model: m.model || '',
      type: m.type || 'Electrical',
      serialNo: m.serialNo || '',
      yearOfManufacture: m.yearOfManufacture || '',
      installationDate: toIsoDateInput(m.installationDate),
      maxLoad: m.maxLoad || '',
      machineSrNo: m.machineSrNo || '',
      approxCost:
        m.approxCost !== null && m.approxCost !== undefined
          ? String(m.approxCost)
          : '',
      remarks: m.remarks || '',
      status: MACHINE_STATUSES.includes(m.status) ? m.status : 'Running',
      runningHours: toNumericHoursInput(m.runningHours),
      lastMaintenance: toIsoDateInput(m.lastMaintenance) || '2026-11-20',
    });

    setFormData(mapMachineToForm(machine));
    setIsMachineModalOpen(true);

    try {
      const freshMachine = await machineService.fetchMachineById(machine.id);
      if (freshMachine) {
        setFormData(mapMachineToForm(freshMachine));
      }
    } catch (err) {
      setModalError(
        err?.message || 'Unable to load latest machine details from server.'
      );
    }
  };

  const handleConfirmDeleteMachine = async () => {
    if (!canDeleteMachine || !deletingMachine || isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await deactivateMachine(deletingMachine.id);
      const removedId = deletingMachine.id;
      const removedName = deletingMachine.name;
      setDeletingMachine(null);
      await refreshMachines();
      notify({
        type: 'success',
        title: 'Machine Deleted',
        message: `${removedId} (${removedName}) has been deactivated and removed from the active register.`,
        roles: ['Admin'],
        route: '/machines',
      });
    } catch (err) {
      const msg = err?.message || 'Failed to delete machine. Please try again.';
      setDeleteError(msg);
      notify({
        type: 'error',
        title: 'Machine Deletion Failed',
        message: msg,
        route: '/machines',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseMachineModal = () => {
    setIsMachineModalOpen(false);
    setEditingMachineId(null);
    setModalError('');
  };

  const handleTypeChange = (equipmentType) => {
    if (editingMachineId) {
      const nextHasCategory = (CATEGORY_FIELDS[equipmentType] || []).includes('category');
      setFormData((prev) => ({
        ...prev,
        equipmentType,
        category: nextHasCategory ? prev.category : '',
      }));
      return;
    }
    // Switching category in Add mode regenerates the ID and category-specific fields
    const { id, category } = emptyForm(machines, equipmentType);
    setFormData({ ...formData, equipmentType, id, category });
  };

  const handleMachineFormSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    const payload = {
      id: formData.id.trim().toUpperCase(),
      name: formData.name.trim(),
      equipmentType: formData.equipmentType,
      category: formHasField('category') ? formData.category : '',
      machineSrNo: formData.machineSrNo?.trim() || '',
      model: formData.model.trim(),
      make: formData.make.trim(),
      type: formData.type,
      serialNo: formData.serialNo.trim(),
      yearOfManufacture: formData.yearOfManufacture.trim(),
      installationDate: formData.installationDate || '',
      maxLoad: formData.maxLoad.trim(),
      approxCost: formData.approxCost?.trim() || null,
      remarks: formData.remarks?.trim() || '',
      status: formData.status,
    };

    setIsSubmitting(true);
    try {
      if (editingMachineId) {
        if (!canEditMachine) return;
        await updateMachine(editingMachineId, payload);
        handleCloseMachineModal();
        notify({
          type: 'success',
          title: 'Machine Updated',
          message: `Machine ${editingMachineId} updated successfully.`,
          route: '/machines',
        });
        return;
      }

      if (!canAddMachine) return;
      const created = await addMachine(payload);
      handleCloseMachineModal();
      notify({
        type: 'success',
        title: 'Machine Created',
        message: `Machine ${created?.id || payload.id} created successfully.`,
        route: '/machines',
      });
    } catch (err) {
      setModalError(err?.message || 'Failed to save machine record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {machinesError && (
        <div className="bg-[#feeceb] rounded-2xl border border-red-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-semibold text-[#b91c1c]">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {machinesError}
          </span>
          <button
            type="button"
            onClick={refreshMachines}
            className="px-3 py-1.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-[#b91c1c] font-bold cursor-pointer self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}
      {/* Role-Based Portal Checksheet Queue Banner */}
      {checksheetPerms.canEngineerReview && submittedCount > 0 && (
        <div className="bg-white rounded-2xl border border-[#fed7aa] px-5 py-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ClipboardCheck className="w-4 h-4 text-[#ea580c] shrink-0" />
            <span className="font-semibold text-[#334155]">
              <strong className="text-[#c2410c]">{submittedCount}</strong> submitted machine
              checksheet{submittedCount > 1 ? 's are' : ' is'} awaiting Engineer review.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/machines/inspection-history')}
            className="px-3.5 py-1.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto"
          >
            Review Checksheets
          </button>
        </div>
      )}

      {checksheetPerms.canAdminApprove && engineerApprovedCount > 0 && (
        <div className="bg-white rounded-2xl border border-[#bfdbfe] px-5 py-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ClipboardCheck className="w-4 h-4 text-[#0b57d0] shrink-0" />
            <span className="font-semibold text-[#334155]">
              <strong className="text-[#0b57d0]">{engineerApprovedCount}</strong>{' '}
              Engineer-approved checksheet{engineerApprovedCount > 1 ? 's are' : ' is'} awaiting
              Admin final approval.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/machines/inspection-history')}
            className="px-3.5 py-1.5 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto"
          >
            Approve &amp; Close Checksheets
          </button>
        </div>
      )}

      {checksheetPerms.canFillAndSubmit && technicianActiveCount > 0 && (
        <div className="bg-white rounded-2xl border border-[#edf1f7] px-5 py-3.5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ClipboardCheck className="w-4 h-4 text-[#0b57d0] shrink-0" />
            <span className="font-semibold text-[#334155]">
              Open <strong>Machine Inspection</strong> to fill or submit assigned checksheets, or
              track your submitted checksheet statuses in Inspection History.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/machines/inspection-history')}
            className="px-3.5 py-1.5 rounded-xl bg-[#eef4ff] hover:bg-[#0b57d0] text-[#0b57d0] hover:text-white text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto"
          >
            My Checksheets ({technicianActiveCount})
          </button>
        </div>
      )}

      {/* Machine Master Register Table Section */}
      <section className="bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col overflow-hidden">
        <div className="p-6 border-b border-[#f1f5f9] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#0f172a]">Machine Master Register &amp; Status</h3>
              <p className="text-xs font-medium text-[#64748b] mt-0.5">
                Click View Details to inspect full machine profile &amp; telemetry
              </p>
            </div>

            {canAddMachine && (
              <div className="ml-auto flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#d6deeb] hover:border-[#0b57d0] hover:text-[#0b57d0] text-[#334155] text-xs font-bold transition-all cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Machine</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search ID, machine name, model, make, serial..."
                className="w-full sm:w-72"
              />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                aria-label="Filter by machine category"
                className="h-9 px-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0] cursor-pointer sm:w-64"
              >
                <option value="All">Main Machine Names ({machines.length})</option>
                {mainMachineOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {isMachinesLoading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[#64748b]">
              <Loader2 className="w-5 h-5 animate-spin text-[#0b57d0]" />
              <span>Loading machines from database...</span>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f8fafc] border-b border-[#f1f5f9] text-[11px] font-bold text-[#64748b] uppercase tracking-wider">
                  {TABLE_COLUMNS.map((col) => (
                    <th key={col.key} className="py-3.5 px-5 whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                  <th className="py-3.5 px-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] text-[13px]">
                {paginatedMachines.map((machine, index) => (
                  <tr
                    key={machine.id}
                    className="hover:bg-[#f8fafc] transition-colors"
                  >
                    {TABLE_COLUMNS.map((col) => {
                      if (col.key === 'sno') {
                        return (
                          <td
                            key={col.key}
                            className="py-3.5 px-5 text-[#64748b] font-semibold whitespace-nowrap"
                          >
                            {machine.sno ?? startItem + index}
                          </td>
                        );
                      }
                      if (col.key === 'name') {
                        return (
                          <td key={col.key} className="py-3.5 px-5 whitespace-nowrap">
                            <div>
                              <p className="font-semibold text-[#0f172a]">
                                {machine.name || machine.MachineName || '—'}
                              </p>
                              <p className="text-[11px] text-[#94a3b8]">
                                {machine.equipmentType || machine.MainMachine || ''}
                              </p>
                            </div>
                          </td>
                        );
                      }
                      const cellClass =
                        col.key === 'category'
                          ? 'text-[#334155] font-semibold'
                          : col.key === 'model' || col.key === 'maxLoad'
                            ? 'text-[#334155] font-medium'
                            : 'text-[#64748b]';

                      const rawFallbackMap = {
                        category: machine.category ?? machine.Category,
                        machineSrNo: machine.machineSrNo ?? machine.MachineSrNo,
                        model: machine.model ?? machine.Model,
                        make: machine.make ?? machine.Make,
                        type: machine.type ?? machine.Type,
                        serialNo: machine.serialNo ?? machine.SerialNo,
                        yearOfManufacture:
                          machine.yearOfManufacture || machine.YearOfManu,
                        installationDate:
                          machine.installationDate ?? machine.InstalLDate,
                        maxLoad: machine.maxLoad ?? machine.MaxConnect,
                      };
                      const val = rawFallbackMap[col.key] ?? machine[col.key];
                      const displayVal =
                        val === undefined || val === null || val === ''
                          ? '—'
                          : val;

                      return (
                        <td
                          key={col.key}
                          className={`py-3.5 px-5 whitespace-nowrap ${cellClass}`}
                        >
                          {displayVal}
                        </td>
                      );
                    })}
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5">
                      {canEditMachine && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(machine)}
                          aria-label={`Edit ${machine.name || machine.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eef4ff] hover:bg-[#0b57d0] text-[#0b57d0] hover:text-white text-xs font-bold transition-all cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                      {canDeleteMachine && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeletingMachine(machine);
                          }}
                          aria-label={`Delete ${machine.name || machine.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#feeceb] hover:bg-[#dc2626] text-[#b91c1c] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                      {!canEditMachine && !canDeleteMachine && (
                        <span className="text-xs text-[#94a3b8]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredMachines.length === 0 && (
                  <tr>
                    <td colSpan={TABLE_COLUMNS.length + 1} className="py-10 text-center text-sm text-[#64748b]">
                      No machines match your current search or filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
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

      {/* Excel upload modal */}
      <ExcelUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        existingMachines={machines}
        onImportSuccess={refreshMachines}
      />

      {/* Add / Edit Machine Popup Form Modal */}
      <Modal
        isOpen={isMachineModalOpen}
        onClose={handleCloseMachineModal}
        title={editingMachineId ? `Edit Machine — ${editingMachineId}` : 'Add New Machine'}
        subtitle={
          editingMachineId
            ? 'Update existing machine master details and operational status'
            : 'Register a new machine into the master register'
        }
        maxWidth="max-w-xl"
        scrollable
      >
        <form onSubmit={handleMachineFormSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          {modalError && (
            <div className="p-3 rounded-xl bg-[#feeceb] border border-red-200 text-[#b91c1c] font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Category *</label>
              <select
                value={formData.equipmentType}
                onChange={(e) => handleTypeChange(e.target.value)}
                className={inputCls}
              >
                {formCategoryOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Machine ID</label>
              <input
                type="text"
                value={formData.id}
                disabled={Boolean(editingMachineId)}
                onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                className={`${inputCls} font-bold disabled:opacity-65 disabled:cursor-not-allowed`}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Machine Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Toshiba 220T Servo"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Make</label>
              <input
                type="text"
                value={formData.make}
                onChange={(e) => setFormData({ ...formData, make: e.target.value })}
                placeholder="e.g. Milacron"
                className={inputCls}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Model</label>
              <input
                type="text"
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                placeholder="e.g. OMEGA 350-41 OZ"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Serial No</label>
              <input
                type="text"
                value={formData.serialNo}
                onChange={(e) => setFormData({ ...formData, serialNo: e.target.value })}
                className={inputCls}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Type</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className={inputCls}
              >
                {['Electrical', 'Servo', 'Hydraulic', 'Hybrid', 'All Electrical'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Year of Manufacture</label>
              <input
                type="text"
                value={formData.yearOfManufacture}
                onChange={(e) => setFormData({ ...formData, yearOfManufacture: e.target.value })}
                placeholder="e.g. 2022"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Max Connected Load</label>
              <input
                type="text"
                value={formData.maxLoad}
                onChange={(e) => setFormData({ ...formData, maxLoad: e.target.value })}
                placeholder="e.g. 150 A / 2.5 KW"
                className={inputCls}
              />
            </div>
          </div>

          {formHasField('category') && (
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Category (A / B / C)</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className={inputCls}
              >
                {['', 'A', 'B', 'C'].map((c) => (
                  <option key={c} value={c}>
                    {c || '—'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-bold text-[#334155] mb-1.5">Current Status</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className={inputCls}
            >
              {MACHINE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Installation Date</label>
              <input
                type="date"
                value={formData.installationDate}
                onChange={(e) => setFormData({ ...formData, installationDate: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Running Hours</label>
              <input
                type="number"
                min="0"
                value={formData.runningHours}
                onChange={(e) => setFormData({ ...formData, runningHours: e.target.value })}
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Last Maintenance Date</label>
              <input
                type="date"
                value={formData.lastMaintenance}
                onChange={(e) => setFormData({ ...formData, lastMaintenance: e.target.value })}
                className={inputCls}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Machine SR No (Client Ref)</label>
              <input
                type="text"
                value={formData.machineSrNo || ''}
                onChange={(e) => setFormData({ ...formData, machineSrNo: e.target.value })}
                placeholder="e.g. SR-01"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block font-bold text-[#334155] mb-1.5">Approx. Cost</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.approxCost || ''}
                onChange={(e) => setFormData({ ...formData, approxCost: e.target.value })}
                placeholder="Optional numeric cost"
                className={inputCls}
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleCloseMachineModal}
              className="px-4 py-2 rounded-xl border border-[#d6deeb] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] disabled:opacity-60 text-white font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] transition-all cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : editingMachineId ? 'Update Machine' : 'Save Machine'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Delete Machine Confirmation Modal */}
      <Modal
        isOpen={canDeleteMachine && Boolean(deletingMachine)}
        onClose={() => !isDeleting && setDeletingMachine(null)}
        title="Delete Machine"
        subtitle={
          deletingMachine
            ? `${deletingMachine.id} — ${deletingMachine.name}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-4 text-xs">
          {deleteError && (
            <div className="p-3 rounded-xl bg-[#feeceb] border border-[#fecaca] text-[#b91c1c] font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{deleteError}</span>
            </div>
          )}
          <p className="text-[#334155] font-medium leading-relaxed">
            Are you sure you want to delete machine{' '}
            <strong className="text-[#0b57d0]">{deletingMachine?.id}</strong> (
            <strong className="text-[#0f172a]">{deletingMachine?.name}</strong>)? This will deactivate the machine from the active register.
          </p>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#f1f5f9]">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setDeletingMachine(null)}
              className="px-4 py-2 rounded-xl border border-[#d6deeb] font-bold text-[#475569] hover:bg-[#f8fafc] disabled:opacity-60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDeleteMachine}
              className="px-4 py-2 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isDeleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>{isDeleting ? 'Deleting...' : 'Delete Machine'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default MachineStatus;
