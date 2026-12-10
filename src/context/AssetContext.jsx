import { createContext, useContext, useEffect, useState } from 'react';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { useMachines } from './MachineContext';
import {
  initialMachineAssignments,
  initialMachineDowntimeLogs,
  initialMachineServiceLogs,
  initialMachineSpecsExtras,
  initialMouldAssignments,
  initialMouldBreakdowns,
  initialMouldRCAs,
  initialMouldServiceLogs,
  initialMoulds,
} from '../features/assets/assetData';

const AssetContext = createContext(null);

const ASSET_STORAGE_KEY = 'sanko_gosei_asset_mgmt_v6';

const loadAssetState = () =>
  loadFromStorage(ASSET_STORAGE_KEY, {
    machineSpecsExtras: initialMachineSpecsExtras,
    machineServiceLogs: initialMachineServiceLogs,
    machineDowntimeLogs: initialMachineDowntimeLogs,
    machineAssignments: initialMachineAssignments,
    moulds: initialMoulds,
    mouldServiceLogs: initialMouldServiceLogs,
    mouldAssignments: initialMouldAssignments,
    mouldBreakdowns: initialMouldBreakdowns,
    mouldRCAs: initialMouldRCAs,
  });

export const AssetProvider = ({ children }) => {
  const { machines, addMachine, updateMachine } = useMachines();
  const [assetState, setAssetState] = useState(loadAssetState);

  useEffect(() => {
    saveToStorage(ASSET_STORAGE_KEY, assetState);
  }, [assetState]);

  // --- Machine Management Actions ---
  const registerMachine = (machinePayload, specsPayload = {}, assignmentPayload = null) => {
    addMachine(machinePayload);

    setAssetState((prev) => {
      const nextSpecs = {
        ...prev.machineSpecsExtras,
        [machinePayload.id]: {
          tonnage: specsPayload.tonnage || '—',
          zone: specsPayload.zone || 'Zone A1',
          clampingForce: specsPayload.clampingForce || specsPayload.tonnage || '—',
          screwDiameter: specsPayload.screwDiameter || '—',
          maxShotWeight: specsPayload.maxShotWeight || '—',
          motorRating: specsPayload.motorRating || '—',
          cycleTime: specsPayload.cycleTime || '—',
          oilTemp: specsPayload.oilTemp || '40.0 °C',
          oee: specsPayload.oee || '92.0%',
        },
      };

      const nextAssignments = assignmentPayload
        ? [
          {
            id: `ASG-M${String(prev.machineAssignments.length + 1).padStart(2, '0')}`,
            machineId: machinePayload.id,
            machineName: machinePayload.name,
            line: machinePayload.line,
            workCenter: assignmentPayload.workCenter || 'WC-101 Press Bay North',
            operator: assignmentPayload.operator || 'Unassigned',
            shift: assignmentPayload.shift || 'Shift A (06:00–14:00)',
            mountedMould: 'None',
            status: assignmentPayload.operator && assignmentPayload.operator !== 'Unassigned' ? 'Assigned' : 'Standby',
            assignedSince: new Date().toISOString().slice(0, 10),
          },
          ...prev.machineAssignments,
        ]
        : prev.machineAssignments;

      return {
        ...prev,
        machineSpecsExtras: nextSpecs,
        machineAssignments: nextAssignments,
      };
    });
  };

  const updateMachineSpecs = (machineId, updatedSpecs, updatedCoreFields = {}) => {
    if (Object.keys(updatedCoreFields).length > 0) {
      updateMachine(machineId, updatedCoreFields);
    }
    setAssetState((prev) => ({
      ...prev,
      machineSpecsExtras: {
        ...prev.machineSpecsExtras,
        [machineId]: {
          ...(prev.machineSpecsExtras[machineId] || {}),
          ...updatedSpecs,
        },
      },
    }));
  };

  const addMachineServiceLog = (logPayload) => {
    setAssetState((prev) => ({
      ...prev,
      machineServiceLogs: [
        {
          id: `MSV-${100 + prev.machineServiceLogs.length + 1}`,
          ...logPayload,
        },
        ...prev.machineServiceLogs,
      ],
    }));
  };

  const updateMachineServiceStatus = (logId, nextStatus) => {
    setAssetState((prev) => ({
      ...prev,
      machineServiceLogs: prev.machineServiceLogs.map((log) =>
        log.id === logId ? { ...log, status: nextStatus } : log
      ),
    }));
  };

  const addMachineDowntimeLog = (downtimePayload) => {
    setAssetState((prev) => ({
      ...prev,
      machineDowntimeLogs: [
        {
          id: `DT-${300 + prev.machineDowntimeLogs.length + 1}`,
          ...downtimePayload,
        },
        ...prev.machineDowntimeLogs,
      ],
    }));
  };

  const upsertMachineAssignment = (assignmentPayload) => {
    setAssetState((prev) => {
      const existingIdx = prev.machineAssignments.findIndex(
        (a) => a.machineId === assignmentPayload.machineId
      );
      if (existingIdx >= 0) {
        const updated = prev.machineAssignments.map((a, idx) =>
          idx === existingIdx ? { ...a, ...assignmentPayload } : a
        );
        return { ...prev, machineAssignments: updated };
      }
      return {
        ...prev,
        machineAssignments: [
          {
            id: `ASG-M${String(prev.machineAssignments.length + 1).padStart(2, '0')}`,
            ...assignmentPayload,
          },
          ...prev.machineAssignments,
        ],
      };
    });
  };

  // --- Moulds Management Actions ---
  const registerMould = (mouldPayload) => {
    setAssetState((prev) => ({
      ...prev,
      moulds: [mouldPayload, ...prev.moulds],
    }));
  };

  const updateMould = (mouldId, updatedFields) => {
    setAssetState((prev) => ({
      ...prev,
      moulds: prev.moulds.map((m) =>
        m.id === mouldId ? { ...m, ...updatedFields, id: m.id } : m
      ),
    }));
  };

  const deleteMould = (mouldId) => {
    setAssetState((prev) => ({
      ...prev,
      moulds: prev.moulds.filter((m) => m.id !== mouldId),
    }));
  };

  const addMouldServiceLog = (logPayload) => {
    setAssetState((prev) => ({
      ...prev,
      mouldServiceLogs: [
        {
          id: `MLV-${200 + prev.mouldServiceLogs.length + 1}`,
          ...logPayload,
        },
        ...prev.mouldServiceLogs,
      ],
    }));
  };

  const updateMouldServiceStatus = (logId, nextStatus) => {
    setAssetState((prev) => ({
      ...prev,
      mouldServiceLogs: prev.mouldServiceLogs.map((log) =>
        log.id === logId ? { ...log, status: nextStatus } : log
      ),
    }));
  };

  const logMouldShots = (mouldId, addedShots) => {
    const qty = Number(addedShots) || 0;
    if (qty <= 0) return;
    setAssetState((prev) => ({
      ...prev,
      moulds: prev.moulds.map((m) =>
        m.id === mouldId
          ? {
            ...m,
            totalShots: (m.totalShots || 0) + qty,
            shotsSinceRefurb: (m.shotsSinceRefurb || 0) + qty,
          }
          : m
      ),
    }));
  };

  const assignMouldToMachine = ({
    mouldId,
    mouldName,
    machineId,
    machineName,
    line,
    setupBy,
    setupTimeMins,
    notes,
  }) => {
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setAssetState((prev) => ({
      ...prev,
      moulds: prev.moulds.map((m) =>
        m.id === mouldId
          ? {
            ...m,
            assignedMachineId: machineId,
            currentLocation: machineId ? `${line.split(' - ')[0]} - ${machineId}` : 'Tool Room',
            status: machineId ? 'In Press' : 'In Tool Room',
          }
          : m
      ),
      mouldAssignments: [
        {
          id: `ASG-L${String(prev.mouldAssignments.length + 1).padStart(2, '0')}`,
          mouldId,
          mouldName,
          machineId: machineId || '—',
          machineName: machineName || 'Tool Room',
          line: line || 'Tool Room',
          setupBy: setupBy || 'Technician',
          setupTimeMins: Number(setupTimeMins) || 35,
          mountedAt: nowStr,
          status: machineId ? 'Mounted' : 'Unmounted',
          notes: notes || '',
        },
        ...prev.mouldAssignments,
      ],
    }));
  };

  const getNextMouldBreakdownId = () => {
    const list = assetState.mouldBreakdowns || [];
    let maxNum = 14;
    for (const item of list) {
      const match = String(item?.breakdownId || '').match(/(\d+)$/);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
      }
    }
    return `MBD-2026-${String(maxNum + 1).padStart(3, '0')}`;
  };

  const addMouldBreakdown = (newBreakdown) => {
    setAssetState((prev) => ({
      ...prev,
      mouldBreakdowns: [newBreakdown, ...(prev.mouldBreakdowns || [])],
    }));
  };

  const updateMouldBreakdown = (breakdownId, updates) => {
    setAssetState((prev) => ({
      ...prev,
      mouldBreakdowns: (prev.mouldBreakdowns || []).map((b) =>
        b.breakdownId === breakdownId ? { ...b, ...updates, breakdownId: b.breakdownId } : b
      ),
    }));
  };

  const getNextMouldRcaId = () => {
    const list = assetState.mouldRCAs || [];
    let maxNum = 8;
    for (const item of list) {
      const match = String(item?.rcaId || '').match(/(\d+)$/);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
      }
    }
    return `MRCA-2026-${String(maxNum + 1).padStart(3, '0')}`;
  };

  const saveMouldRCA = (rcaPayload, mode = 'Draft', actor = null) => {
    const isSubmit = mode === 'Submit';
    const nowTs = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const today = nowTs.slice(0, 10);
    const nextStatus = isSubmit ? 'Submitted' : 'Draft';

    let savedRecord = null;
    setAssetState((prev) => {
      const existingList = prev.mouldRCAs || [];
      const existingIdx = existingList.findIndex(
        (r) => r.rcaId === rcaPayload.rcaId || r.breakdownId === rcaPayload.breakdownId
      );
      const prevHistory = existingIdx >= 0 ? existingList[existingIdx].approvalHistory || [] : [];
      const historyEntry = {
        action: isSubmit ? 'Submitted' : 'Saved Draft',
        actor: actor?.name || rcaPayload.submittedBy || 'Engineer',
        timestamp: nowTs,
        comments: isSubmit ? 'Submitted for Admin review.' : 'Draft updated.',
      };

      savedRecord = {
        ...rcaPayload,
        status: nextStatus,
        submittedBy: isSubmit ? actor?.name || rcaPayload.submittedBy : rcaPayload.submittedBy || '',
        submittedById: isSubmit
          ? actor?.employeeCode || actor?.id || rcaPayload.submittedById
          : rcaPayload.submittedById || '',
        submittedDate: isSubmit ? today : rcaPayload.submittedDate || '',
        approvalHistory: [historyEntry, ...prevHistory],
      };

      const nextRCAs =
        existingIdx >= 0
          ? existingList.map((r, i) => (i === existingIdx ? savedRecord : r))
          : [savedRecord, ...existingList];

      const nextBreakdowns = (prev.mouldBreakdowns || []).map((b) =>
        b.breakdownId === savedRecord.breakdownId
          ? {
              ...b,
              rcaId: savedRecord.rcaId,
              status: isSubmit ? 'Pending Admin Approval' : 'RCA Required',
            }
          : b
      );

      return { ...prev, mouldRCAs: nextRCAs, mouldBreakdowns: nextBreakdowns };
    });

    return savedRecord;
  };

  const reviewMouldRCA = (rcaId, decision, reviewComments, actor) => {
    const nowTs = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const today = nowTs.slice(0, 10);
    const nextStatus =
      decision === 'Approve'
        ? 'Approved'
        : decision === 'Return'
        ? 'Returned for Correction'
        : 'Under Review';

    setAssetState((prev) => {
      const existingList = prev.mouldRCAs || [];
      const target = existingList.find((r) => r.rcaId === rcaId);
      if (!target) return prev;

      const historyEntry = {
        action: nextStatus,
        actor: actor?.name || 'Admin',
        timestamp: nowTs,
        comments: (reviewComments || '').trim(),
      };

      const nextRCAs = existingList.map((r) =>
        r.rcaId === rcaId
          ? {
              ...r,
              status: nextStatus,
              reviewedBy: actor?.name || 'Admin',
              reviewerId: actor?.employeeCode || actor?.id || 'ADMIN',
              reviewDate: today,
              reviewComments: (reviewComments || '').trim(),
              approvalHistory: [historyEntry, ...(r.approvalHistory || [])],
            }
          : r
      );

      const nextBreakdowns = (prev.mouldBreakdowns || []).map((b) =>
        b.breakdownId === target.breakdownId
          ? {
              ...b,
              status:
                nextStatus === 'Returned for Correction'
                  ? 'RCA Required'
                  : nextStatus === 'Approved'
                  ? 'Pending Admin Approval'
                  : b.status,
            }
          : b
      );

      return { ...prev, mouldRCAs: nextRCAs, mouldBreakdowns: nextBreakdowns };
    });
  };

  return (
    <AssetContext.Provider
      value={{
        machines,
        machineSpecsExtras: assetState.machineSpecsExtras,
        machineServiceLogs: assetState.machineServiceLogs,
        machineDowntimeLogs: assetState.machineDowntimeLogs,
        machineAssignments: assetState.machineAssignments,
        moulds: assetState.moulds,
        mouldServiceLogs: assetState.mouldServiceLogs,
        mouldAssignments: assetState.mouldAssignments,
        mouldBreakdowns: assetState.mouldBreakdowns || initialMouldBreakdowns,
        mouldRCAs: assetState.mouldRCAs || initialMouldRCAs,
        registerMachine,
        updateMachineSpecs,
        addMachineServiceLog,
        updateMachineServiceStatus,
        addMachineDowntimeLog,
        upsertMachineAssignment,
        registerMould,
        updateMould,
        deleteMould,
        addMouldServiceLog,
        updateMouldServiceStatus,
        logMouldShots,
        assignMouldToMachine,
        getNextMouldBreakdownId,
        addMouldBreakdown,
        updateMouldBreakdown,
        getNextMouldRcaId,
        saveMouldRCA,
        reviewMouldRCA,
      }}
    >
      {children}
    </AssetContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAssets = () => {
  const ctx = useContext(AssetContext);
  if (!ctx) {
    throw new Error('useAssets must be used within an AssetProvider');
  }
  return ctx;
};
