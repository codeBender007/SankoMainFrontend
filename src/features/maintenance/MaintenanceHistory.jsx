import { useSearchParams } from 'react-router-dom';
import { History, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import MachineInspectionHistory from '../machines/MachineInspectionHistory';
import PMHistory from './PMHistory';

const MaintenanceHistory = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuth();

  const canViewInspectionHistory = hasPermission('inspections.view');
  const canViewPmHistory = hasPermission('pm.view_history');

  const rawTab = searchParams.get('tab');
  const activeTab =
    rawTab === 'pm' && canViewPmHistory
      ? 'pm'
      : rawTab === 'inspection' && canViewInspectionHistory
        ? 'inspection'
        : canViewInspectionHistory
          ? 'inspection'
          : 'pm';

  const handleTabChange = (tabId) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    if (tabId !== 'inspection') {
      next.delete('machineId');
    }
    setSearchParams(next, { replace: true });
  };

  const tabs = [
    canViewInspectionHistory && {
      id: 'inspection',
      label: 'Machine Inspection History',
      icon: ClipboardCheck,
    },
    canViewPmHistory && {
      id: 'pm',
      label: 'Preventive Maintenance History',
      icon: ShieldCheck,
    },
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      {/* Unified Maintenance History Header & Module Tabs */}
      <section className="bg-white rounded-2xl border border-[#edf1f7] p-4 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#eef4ff] text-[#0b57d0] flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0f172a]">
                Maintenance History
              </h2>
              <p className="text-xs font-medium text-[#64748b] mt-0.5">
                {activeTab === 'inspection'
                  ? 'Submitted, Engineer Approved, and Closed Machine Inspection checksheet records'
                  : 'Completed, Failed / Pending Admin Review, and Closed Preventive Maintenance records'}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold shrink-0 self-start sm:self-auto ${
              activeTab === 'inspection'
                ? 'bg-[#eef4ff] text-[#0b57d0]'
                : 'bg-[#e8f8ef] text-[#15803d]'
            }`}
          >
            {activeTab === 'inspection'
              ? 'Machine Inspection Records'
              : 'Preventive Maintenance Records'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#f1f5f9]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0b57d0] text-white shadow-[0_4px_12px_rgba(11,87,208,0.22)]'
                    : 'bg-[#f3f6fb] text-[#475569] hover:bg-[#e8effa] hover:text-[#0b57d0]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {activeTab === 'inspection' && canViewInspectionHistory && (
        <MachineInspectionHistory embedded />
      )}

      {activeTab === 'pm' && canViewPmHistory && <PMHistory embedded />}
    </div>
  );
};

export default MaintenanceHistory;
