import { createContext, useContext, useEffect, useState } from 'react';
import {
  initialBreakdownRecords,
  calculateDowntimeMinutes,
} from '../features/breakdowns/breakdownData';
import { initialRcaReports } from '../features/breakdowns/rcaData';
import { loadFromStorage, saveToStorage } from '../utils/storage';

const BreakdownContext = createContext(null);

const BREAKDOWNS_STORAGE_KEY = 'sanko_gosei_breakdowns_v1';
const RCA_REPORTS_STORAGE_KEY = 'sanko_gosei_rca_reports_v1';

const loadInitialBreakdowns = () => {
  const saved = loadFromStorage(BREAKDOWNS_STORAGE_KEY, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return initialBreakdownRecords;
  }

  const seenIds = new Set();
  const validRecords = [];
  for (const item of saved) {
    if (
      item &&
      typeof item === 'object' &&
      typeof item.breakdownId === 'string' &&
      item.breakdownId.trim() &&
      !seenIds.has(item.breakdownId)
    ) {
      seenIds.add(item.breakdownId);
      validRecords.push(item);
    }
  }

  return validRecords.length > 0 ? validRecords : initialBreakdownRecords;
};

const loadInitialRcaReports = () => {
  const saved = loadFromStorage(RCA_REPORTS_STORAGE_KEY, null);
  if (!Array.isArray(saved) || saved.length === 0) {
    return initialRcaReports;
  }

  const seenIds = new Set();
  const validReports = [];
  for (const item of saved) {
    if (
      item &&
      typeof item === 'object' &&
      typeof item.rcaId === 'string' &&
      item.rcaId.trim() &&
      typeof item.breakdownId === 'string' &&
      item.breakdownId.trim() &&
      !seenIds.has(item.rcaId)
    ) {
      seenIds.add(item.rcaId);
      validReports.push(item);
    }
  }

  return validReports.length > 0 ? validReports : initialRcaReports;
};

const getNextSequenceNumber = (items, idField, fallbackBase = 0) => {
  let maxNum = fallbackBase;
  for (const item of items) {
    const idValue = item?.[idField];
    if (typeof idValue === 'string') {
      const match = idValue.match(/(\d+)$/);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (!Number.isNaN(parsed) && parsed > maxNum) {
          maxNum = parsed;
        }
      }
    }
  }
  return maxNum + 1;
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

const formatTodayDate = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Shared React state for Breakdown Management and RCA Management with localStorage persistence
export const BreakdownProvider = ({ children }) => {
  const [breakdowns, setBreakdowns] = useState(loadInitialBreakdowns);
  const [rcaReports, setRcaReports] = useState(loadInitialRcaReports);

  useEffect(() => {
    saveToStorage(BREAKDOWNS_STORAGE_KEY, breakdowns);
  }, [breakdowns]);

  useEffect(() => {
    saveToStorage(RCA_REPORTS_STORAGE_KEY, rcaReports);
  }, [rcaReports]);

  const addBreakdown = (newBreakdown) => {
    setBreakdowns((prev) => [newBreakdown, ...prev]);
  };

  const updateBreakdown = (breakdownId, updates) => {
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.breakdownId === breakdownId ? { ...b, ...updates } : b
      )
    );
  };

  const deleteBreakdown = (breakdownId) => {
    setBreakdowns((prev) => prev.filter((b) => b.breakdownId !== breakdownId));
    setRcaReports((prev) => prev.filter((r) => r.breakdownId !== breakdownId));
  };

  // Save RCA as Draft or Submit for Admin Review
  const saveRcaReport = (reportData, mode = 'Draft') => {
    const isSubmit = mode === 'Submit';
    const nextStatus = isSubmit ? 'Pending Admin Review' : 'Draft';
    const submissionDate = isSubmit
      ? reportData.submissionDate || formatTodayDate()
      : reportData.submissionDate || '';

    const normalizedReport = {
      ...reportData,
      status: nextStatus,
      submissionDate,
      targetDate: reportData.targetCompletionDate || reportData.targetDate || '',
    };

    setRcaReports((prev) => {
      const exists = prev.some((r) => r.breakdownId === normalizedReport.breakdownId);
      if (exists) {
        return prev.map((r) =>
          r.breakdownId === normalizedReport.breakdownId ? normalizedReport : r
        );
      }
      return [normalizedReport, ...prev];
    });

    // Keep parent breakdown status synchronized (never altering actualRepairCompletionTime)
    setBreakdowns((prev) =>
      prev.map((b) =>
        b.breakdownId === normalizedReport.breakdownId
          ? {
              ...b,
              status: isSubmit ? 'Pending Admin Approval' : 'RCA Required',
              rca: {
                rootCause: normalizedReport.finalRootCause,
                whyHappened: normalizedReport.why4 || normalizedReport.why1,
                correctiveAction: normalizedReport.permanentCountermeasure,
                preventiveAction: normalizedReport.preventionPlan,
                responsiblePerson: normalizedReport.responsiblePerson,
                rcaDate: submissionDate || formatTodayDate(),
                engineerRemarks: normalizedReport.engineerRemarks,
              },
            }
          : b
      )
    );

    return normalizedReport;
  };

  // Admin: Approve & Close RCA (only allowed for submitted RCAs in Pending Admin Review)
  const approveAndCloseRca = (rcaId, adminRemarks = '', adminName = 'Admin') => {
    const targetReport = rcaReports.find((r) => r.rcaId === rcaId);
    if (!targetReport || targetReport.status !== 'Pending Admin Review') {
      return false;
    }

    const targetBreakdown = breakdowns.find(
      (b) => b.breakdownId === targetReport.breakdownId
    );
    if (!targetBreakdown) {
      return false;
    }

    const closedAt = formatNowTimestamp();
    const finalAdminRemarks =
      (adminRemarks || '').trim() ||
      'Root cause analysis and corrective/preventive actions verified. Formally closed by Admin.';

    setRcaReports((prev) =>
      prev.map((r) =>
        r.rcaId === rcaId
          ? {
              ...r,
              status: 'Closed',
              adminRemarks: finalAdminRemarks,
              closedBy: adminName,
              closedAt,
            }
          : r
      )
    );

    setBreakdowns((prev) =>
      prev.map((b) =>
        b.breakdownId === targetReport.breakdownId
          ? {
              ...b,
              status: 'Closed',
              adminRemarks: finalAdminRemarks,
              closedBy: adminName,
              closedAt,
            }
          : b
      )
    );

    return true;
  };

  // Helper: breakdowns eligible for RCA (downtime strictly > 30 minutes)
  const rcaEligibleBreakdowns = breakdowns.filter((b) => {
    const mins = calculateDowntimeMinutes(
      b.breakdownStartTime,
      b.actualRepairCompletionTime
    );
    return mins !== null && mins > 30;
  });

  const getRcaByBreakdownId = (breakdownId) =>
    rcaReports.find((r) => r.breakdownId === breakdownId) || null;

  const getNextBreakdownId = () =>
    `BD-2026-${String(getNextSequenceNumber(breakdowns, 'breakdownId', 44)).padStart(3, '0')}`;

  const getNextRcaId = () =>
    `RCA-2026-${String(getNextSequenceNumber(rcaReports, 'rcaId', 0)).padStart(3, '0')}`;

  return (
    <BreakdownContext.Provider
      value={{
        breakdowns,
        rcaReports,
        rcaEligibleBreakdowns,
        addBreakdown,
        updateBreakdown,
        deleteBreakdown,
        saveRcaReport,
        approveAndCloseRca,
        getRcaByBreakdownId,
        getNextBreakdownId,
        getNextRcaId,
      }}
    >
      {children}
    </BreakdownContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useBreakdowns = () => {
  const context = useContext(BreakdownContext);
  if (!context) {
    throw new Error('useBreakdowns must be used within a BreakdownProvider');
  }
  return context;
};
