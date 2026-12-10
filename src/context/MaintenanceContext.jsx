import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  initialPmChecklists,
  createPmChecklistFromSchedule,
} from '../features/maintenance/pmChecklistData';
import { ALLOWED_PM_FREQUENCIES } from '../features/machines/pmChecksheetData';
import { initialPmHistoryRecords } from '../features/maintenance/pmHistoryData';
import { loadFromStorage, saveToStorage } from '../utils/storage';

const PM_CHECKLISTS_STORAGE_KEY = 'sanko_gosei_pm_checklists_v1';

const MaintenanceContext = createContext(null);

const ALLOWED_PM_FREQ_MAP = {
  quarterly: 'Quarterly',
  'half-yearly': 'Half-Yearly',
  'half yearly': 'Half-Yearly',
  yearly: 'Yearly',
};

const normalizePmFrequency = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return ALLOWED_PM_FREQ_MAP[key] || '';
};

const isValidChecklistRecord = (item) =>
  Boolean(
    item &&
      typeof item === 'object' &&
      typeof item.pmId === 'string' &&
      item.pmId.trim() &&
      typeof item.machineId === 'string' &&
      Array.isArray(item.checklistItems)
  );

const INITIAL_SEED_FREQ_BY_ID = new Map(
  initialPmChecklists.map((item) => [item.pmId, item.frequency])
);

const loadInitialPmChecklists = () => {
  const stored = loadFromStorage(PM_CHECKLISTS_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    return initialPmChecklists;
  }

  const seen = new Set();
  const valid = stored
    .filter((item) => {
      if (!isValidChecklistRecord(item) || seen.has(item.pmId)) {
        return false;
      }
      seen.add(item.pmId);
      return true;
    })
    .map((item) => {
      const normalizedFreq = normalizePmFrequency(item.frequency);
      if (normalizedFreq && ALLOWED_PM_FREQUENCIES.includes(normalizedFreq)) {
        return normalizedFreq === item.frequency
          ? item
          : { ...item, frequency: normalizedFreq };
      }
      // Migrate known legacy seed records to their updated valid frequency;
      // mark unknown stale records as 'Unassigned' without guessing an arbitrary frequency.
      const seedFreq = INITIAL_SEED_FREQ_BY_ID.get(item.pmId);
      return {
        ...item,
        frequency: seedFreq || 'Unassigned',
      };
    });

  return valid.length > 0 ? valid : initialPmChecklists;
};

const formatNowTimestamp = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
};

const toCalendarTasks = (checklists) =>
  checklists.map((c) => ({
    pmId: c.pmId,
    machineId: c.machineId,
    machineName: c.machineName,
    line: c.line,
    frequency: c.frequency,
    scheduledDate: c.scheduledDate,
    scheduledTime:
      typeof c.pmSchedule === 'string' && c.pmSchedule.includes('•')
        ? c.pmSchedule.split('•')[1].trim()
        : '10:00',
    engineer: c.assignedEngineer,
    assignedEngineerId: c.assignedEngineerId || null,
    assignedTechnician: c.assignedTechnician,
    assignedTechnicianId: c.assignedTechnicianId || null,
    assignedTechnicianCode: c.assignedTechnicianCode || '',
    status: c.status,
    notes: c.finalRemarks || '',
  }));

const toAdminFailureRecord = (checklist) => {
  const failedItems = checklist.checklistItems.filter((i) => i.result === 'Fail');
  return {
    pmId: checklist.pmId,
    machineName: checklist.machineName,
    machineId: checklist.machineId,
    line: checklist.line,
    frequency: checklist.frequency,
    scheduledDate: checklist.scheduledDate,
    technicianName: checklist.assignedTechnician,
    engineerName: checklist.assignedEngineer,
    inspectionDate: checklist.inspectionDate,
    checklistItems: checklist.checklistItems,
    failedItems,
    technicianRemarks: checklist.finalRemarks,
    uploadedImages: checklist.supportingImages || [],
    submissionDate: checklist.submissionDate,
    status: checklist.status,
    adminRemarks: checklist.adminRemarks || '',
    closedBy: checklist.closedBy || '',
    closedAt: checklist.closedAt || '',
  };
};

const toPmHistory = (checklists) => {
  const checklistIds = new Set(checklists.map((c) => c.pmId));
    const fromChecklists = checklists
    .filter(
      (c) =>
        c.status === 'Submitted for Engineer Review' ||
        c.status === 'Rework Required' ||
        c.status === 'Pending Admin Approval' ||
        c.status === 'Completed' ||
        c.status === 'Failed / Pending Admin Review' ||
        c.status === 'Closed'
    )
    .map((c) => {
      const hasFail =
        c.hasFailures !== undefined
          ? Boolean(c.hasFailures)
          : c.checklistItems.some((i) => i.result === 'Fail');
      return {
        pmId: c.pmId,
        machineId: c.machineId,
        machineName: c.machineName,
        line: c.line,
        pmType: c.frequency,
        assignedTechnician: c.assignedTechnician,
        submittedBy: c.submittedBy || c.assignedTechnician,
        assignedEngineer: c.assignedEngineer,
        scheduledDate: c.scheduledDate,
        inspectionDate: c.inspectionDate,
        submissionDate: c.submissionDate,
        checklistResult: hasFail ? 'Fail' : 'Pass',
        pmStatus: c.status,
        technicianRemarks: c.finalRemarks,
        reviewedBy: c.reviewedBy || '',
        reviewedAt: c.reviewedAt || '',
        engineerRemarks: c.engineerRemarks || '',
        adminRemarks: c.adminRemarks || '',
        closedBy: c.closedBy || '',
        closedAt: c.closedAt || '',
        uploadedImages: (c.supportingImages || []).map((img) => ({
          name: img.name,
          uploadedAt: img.uploadedAt,
          url: img.url || null,
        })),
        checklistItems: c.checklistItems,
      };
    });

  const extraHistorical = initialPmHistoryRecords
    .filter(
      (rec) =>
        !checklistIds.has(rec.pmId) &&
        (rec.pmStatus === 'Approved' || rec.pmStatus === 'Closed')
    )
    .map((rec) => {
      const hasFail = rec.checklistItems.some((i) => i.result === 'Fail');
      return {
        pmId: rec.pmId,
        machineId: rec.machineId,
        machineName: rec.machineName,
        line: rec.line,
        pmType: rec.pmType,
        assignedTechnician: rec.assignedTechnician,
        submittedBy: rec.assignedTechnician,
        assignedEngineer: rec.assignedEngineer,
        scheduledDate: rec.scheduledDate,
        inspectionDate: rec.scheduledDate,
        submissionDate: rec.submissionDate,
        checklistResult: hasFail ? 'Fail' : 'Pass',
        pmStatus: rec.pmStatus === 'Approved' ? 'Completed' : rec.pmStatus,
        technicianRemarks: rec.technicianRemarks,
        adminRemarks: rec.adminRemarks || '',
        closedBy: rec.closedBy || '',
        closedAt: rec.closedAt || '',
        uploadedImages: rec.uploadedImages || [],
        checklistItems: rec.checklistItems,
      };
    });

  return [...fromChecklists, ...extraHistorical];
};

// Persisted single source of truth for PM checklists (pmTasks, pmHistory, and adminFailureQueue are derived)
export const MaintenanceProvider = ({ children }) => {
  const [pmChecklists, setPmChecklists] = useState(loadInitialPmChecklists);

  useEffect(() => {
    saveToStorage(PM_CHECKLISTS_STORAGE_KEY, pmChecklists);
  }, [pmChecklists]);

  const pmTasks = useMemo(() => toCalendarTasks(pmChecklists), [pmChecklists]);
  const pmHistory = useMemo(() => toPmHistory(pmChecklists), [pmChecklists]);
  const adminFailureQueue = useMemo(
    () =>
      pmChecklists
        .filter(
          (c) =>
            (c.hasFailures || c.checklistItems.some((i) => i.result === 'Fail')) &&
            (c.status === 'Pending Admin Approval' ||
              c.status === 'Failed / Pending Admin Review' ||
              c.status === 'Closed')
        )
        .map(toAdminFailureRecord),
    [pmChecklists]
  );

  // Engineer schedules a new PM task from PM Calendar -> appears in assigned Technician's PM Checksheet
  const addPmTask = (newTask) => {
    const normalizedFreq = normalizePmFrequency(newTask?.frequency);
    if (!normalizedFreq || !ALLOWED_PM_FREQUENCIES.includes(normalizedFreq)) {
      return {
        ok: false,
        error: `Invalid PM frequency '${newTask?.frequency || ''}'. Allowed frequencies: ${ALLOWED_PM_FREQUENCIES.join(', ')}.`,
      };
    }
    const normalizedTask = {
      ...newTask,
      frequency: normalizedFreq,
      status: 'Scheduled',
      assignedTechnician: newTask.assignedTechnician || 'Suresh Nair',
    };
    const newChecklist = createPmChecklistFromSchedule(normalizedTask);
    setPmChecklists((prev) => {
      const next = [
        newChecklist,
        ...prev.filter((c) => c.pmId !== newChecklist.pmId),
      ];
      saveToStorage(PM_CHECKLISTS_STORAGE_KEY, next);
      return next;
    });
    return { ok: true, checklist: newChecklist };
  };

  // Engineer updates an existing PM schedule (date, time, frequency, assigned technician, notes)
  const updatePmTask = (pmId, updates) => {
    let normalizedFreq;
    if (updates?.frequency !== undefined) {
      normalizedFreq = normalizePmFrequency(updates.frequency);
      if (!normalizedFreq || !ALLOWED_PM_FREQUENCIES.includes(normalizedFreq)) {
        return {
          ok: false,
          error: `Invalid PM frequency '${updates.frequency}'. Allowed frequencies: ${ALLOWED_PM_FREQUENCIES.join(', ')}.`,
        };
      }
    }
    setPmChecklists((prev) => {
      const next = prev.map((c) =>
        c.pmId === pmId
          ? {
              ...c,
              scheduledDate: updates.scheduledDate || c.scheduledDate,
              pmSchedule: `${updates.scheduledDate || c.scheduledDate}${
                updates.scheduledTime ? ` • ${updates.scheduledTime}` : ''
              }`,
              frequency: normalizedFreq || c.frequency,
              assignedTechnician: updates.assignedTechnician || c.assignedTechnician,
              assignedTechnicianId:
                updates.assignedTechnicianId !== undefined
                  ? updates.assignedTechnicianId
                  : c.assignedTechnicianId ?? null,
              assignedTechnicianCode:
                updates.assignedTechnicianCode !== undefined
                  ? updates.assignedTechnicianCode
                  : c.assignedTechnicianCode || '',
              assignedEngineer:
                updates.engineer !== undefined ? updates.engineer : c.assignedEngineer,
              assignedEngineerId:
                updates.engineerId !== undefined
                  ? updates.engineerId
                  : c.assignedEngineerId ?? null,
              finalRemarks:
                updates.notes !== undefined ? updates.notes : c.finalRemarks,
            }
          : c
      );
      saveToStorage(PM_CHECKLISTS_STORAGE_KEY, next);
      return next;
    });
    return { ok: true };
  };

  // Update checklist fields or Save as Draft (pmTasks derives updated status automatically)
  const updatePmChecklist = (pmId, updater) => {
    setPmChecklists((prev) =>
      prev.map((c) => (c.pmId === pmId ? updater(c) : c))
    );
  };

  // Technician submits checklist -> Always routes to Engineer Review (both Pass and Fail)
  const submitPmChecklist = (pmId, submittedBy, submissionOverride = null) => {
    const target = pmChecklists.find((c) => c.pmId === pmId);
    if (!target) return null;
    if (
      !['Scheduled', 'In Progress', 'Draft', 'Rework Required'].includes(
        target.status
      )
    ) {
      return null;
    }

    const nowTs = formatNowTimestamp();
    const effectiveChecklistItems =
      Array.isArray(submissionOverride?.checklistItems) &&
        submissionOverride.checklistItems.length > 0
        ? submissionOverride.checklistItems
        : target.checklistItems;
    const effectiveFinalRemarks =
      submissionOverride?.finalRemarks !== undefined
        ? submissionOverride.finalRemarks
        : target.finalRemarks;
    const effectiveInspectionDate =
      submissionOverride?.inspectionDate ||
      target.inspectionDate ||
      nowTs.slice(0, 10);
    const effectiveSheetData =
      submissionOverride?.pmSheetData || target.pmSheetData || null;

    const failedItems = effectiveChecklistItems.filter((i) => i.result === 'Fail');
    const hasFailures =
      submissionOverride?.hasFailures !== undefined
        ? Boolean(submissionOverride.hasFailures)
        : failedItems.length > 0;
    const nextStatus = 'Submitted for Engineer Review';
    const submitterName = submittedBy || target.assignedTechnician;

    const updatedChecklist = {
      ...target,
      checklistItems: effectiveChecklistItems,
      finalRemarks: effectiveFinalRemarks,
      pmSheetData: effectiveSheetData,
      hasFailures,
      status: nextStatus,
      submissionDate: nowTs,
      submittedBy: submitterName,
      inspectionDate: effectiveInspectionDate,
    };

    // Single source of truth update (automatically syncs pmTasks, pmHistory, adminFailureQueue & localStorage)
    setPmChecklists((prev) => [
      updatedChecklist,
      ...prev.filter((c) => c.pmId !== pmId),
    ]);

    return {
      status: nextStatus,
      hasFailures,
      failedCount: failedItems.length,
      checklist: updatedChecklist,
    };
  };

  // Engineer reviews submitted PM checklist -> Accept (Pending Admin Approval) or Request Rework (Rework Required)
  const engineerReviewPmChecklist = (
    pmId,
    decision,
    engineerRemarks = '',
    reviewedBy = 'Engineer'
  ) => {
    const target = pmChecklists.find((c) => c.pmId === pmId);
    if (!target || target.status !== 'Submitted for Engineer Review') {
      return { ok: false, error: 'PM checksheet is not awaiting Engineer review.' };
    }

    const isRework = decision === 'rework';
    const trimmedRemarks = String(engineerRemarks || '').trim();
    if (isRework && !trimmedRemarks) {
      return {
        ok: false,
        error: 'Please enter Engineer remarks explaining the required rework.',
      };
    }

    const nowTs = formatNowTimestamp();
    const nextStatus = isRework ? 'Rework Required' : 'Pending Admin Approval';
    const updated = {
      ...target,
      status: nextStatus,
      reviewedBy,
      reviewedAt: nowTs,
      engineerRemarks:
        trimmedRemarks ||
        (isRework ? 'Rework requested by Engineer.' : 'Reviewed and accepted by Engineer.'),
      engineerDecision: isRework ? 'Rework Required' : 'Accepted',
    };

    setPmChecklists((prev) => prev.map((c) => (c.pmId === pmId ? updated : c)));
    return { ok: true, status: nextStatus, checklist: updated };
  };

  // Admin final approval & closure (for both Pass and Fail after Engineer Review, plus legacy Failed queue)
  const adminApproveClosePmChecklist = (
    pmId,
    adminRemarks = '',
    closedBy = 'Admin'
  ) => {
    const target = pmChecklists.find((c) => c.pmId === pmId);
    if (
      !target ||
      (target.status !== 'Pending Admin Approval' &&
        target.status !== 'Failed / Pending Admin Review')
    ) {
      return false;
    }

    const nowTs = formatNowTimestamp();
    const remarks =
      String(adminRemarks || '').trim() ||
      'Approved and formally closed by Admin.';

    setPmChecklists((prev) =>
      prev.map((c) =>
        c.pmId === pmId
          ? {
            ...c,
            status: 'Closed',
            adminRemarks: remarks,
            closedBy,
            closedAt: nowTs,
            approvedBy: closedBy,
            approvedAt: nowTs,
            pmSheetData: c.pmSheetData
              ? { ...c.pmSheetData, verifiedBy: closedBy }
              : c.pmSheetData,
          }
          : c
      )
    );
    return true;
  };

  // Admin closure helper (preserved for PMFailureReportView compatibility)
  const closeFailedPmRecord = (pmId, adminRemarks, closedBy = 'Rajesh Kumar (Admin)') =>
    adminApproveClosePmChecklist(pmId, adminRemarks, closedBy);

  return (
    <MaintenanceContext.Provider
      value={{
        pmTasks,
        pmChecklists,
        pmHistory,
        adminFailureQueue,
        addPmTask,
        updatePmTask,
        updatePmChecklist,
        submitPmChecklist,
        engineerReviewPmChecklist,
        adminApproveClosePmChecklist,
        closeFailedPmRecord,
      }}
    >
      {children}
    </MaintenanceContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useMaintenance = () => {
  const context = useContext(MaintenanceContext);
  if (!context) {
    throw new Error('useMaintenance must be used within a MaintenanceProvider');
  }
  return context;
};
