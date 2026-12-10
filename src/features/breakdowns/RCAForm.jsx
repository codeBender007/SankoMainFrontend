import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Send,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBreakdowns } from '../../context/BreakdownContext';
import { useNotifications } from '../../context/NotificationContext';
import StatusBadge from '../../components/common/StatusBadge';
import {
  calculateDowntimeMinutes,
  formatDowntime,
} from './breakdownData';
import { RCA_STATUS_VARIANTS, createEmptyRcaDraft } from './rcaData';

const inputClass =
  'w-full px-3 py-2.5 bg-white border border-[#d6deeb] rounded-xl text-sm text-[#0f172a] placeholder-[#94a3b8] focus:outline-none focus:border-[#0b57d0] disabled:bg-[#f8fafc] disabled:text-[#475569]';

const textareaClass = `${inputClass} resize-y leading-relaxed`;

const SectionHeading = ({ title, description }) => (
  <div>
    <h3 className="text-sm font-extrabold text-[#0f172a]">{title}</h3>
    {description && (
      <p className="text-xs font-medium text-[#64748b] mt-0.5">{description}</p>
    )}
  </div>
);

const InfoItem = ({ label, value }) => (
  <div>
    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
      {label}
    </p>
    <p className="text-sm font-bold text-[#0f172a] mt-1 break-words">
      {value || '—'}
    </p>
  </div>
);

const RCAForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const breakdownIdParam = searchParams.get('breakdownId');

  const { user, hasPermission } = useAuth();
  const { notify } = useNotifications();
  const {
    breakdowns,
    rcaEligibleBreakdowns,
    getRcaByBreakdownId,
    getNextRcaId,
    saveRcaReport,
  } = useBreakdowns();

  const breakdown =
    breakdowns.find((b) => b.breakdownId === breakdownIdParam) ||
    rcaEligibleBreakdowns[0] ||
    null;

  const existingReport = breakdown ? getRcaByBreakdownId(breakdown.breakdownId) : null;

  const [formData, setFormData] = useState(() => {
    if (existingReport) return { ...existingReport };
    if (breakdown) {
      return createEmptyRcaDraft(
        breakdown,
        getNextRcaId(),
        user?.name || ''
      );
    }
    return null;
  });

  const [errorMsg, setErrorMsg] = useState('');

  if (!breakdown || !formData) {
    return (
      <div className="bg-white rounded-2xl border border-[#edf1f7] p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-[#64748b]">
          Breakdown record not found for RCA.
        </p>
        <button
          type="button"
          onClick={() => navigate('/breakdowns/rca')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0b57d0] text-white text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to RCA Management</span>
        </button>
      </div>
    );
  }

  const downtimeMins = calculateDowntimeMinutes(
    breakdown.breakdownStartTime,
    breakdown.actualRepairCompletionTime
  );
  const currentStatus = existingReport
    ? existingReport.status
    : formData.status || 'RCA Required';
  const isSubmittedOrClosed =
    currentStatus === 'Pending Admin Review' || currentStatus === 'Closed';
  const isAssignedToCurrentEngineer =
    hasPermission('breakdowns.submit_rca') &&
    Boolean(user?.name?.trim()) &&
    (breakdown.assignedEngineer || '').trim().toLowerCase() ===
      user.name.trim().toLowerCase();
  const isReadOnly = isSubmittedOrClosed || !isAssignedToCurrentEngineer;

  const handleSaveDraft = () => {
    setErrorMsg('');
    const saved = saveRcaReport(formData, 'Draft');
    setFormData(saved);
    notify({
      type: 'info',
      title: 'RCA Draft Saved',
      message: `Draft saved successfully (${saved.rcaId}). You can continue editing before submission.`,
      route: '/breakdowns/rca',
    });
  };

  const handleSubmitRca = (e) => {
    e.preventDefault();
    if (
      !formData.failureDetails.trim() ||
      !formData.why1.trim() ||
      !formData.finalRootCause.trim() ||
      !formData.permanentCountermeasure.trim() ||
      !formData.targetCompletionDate
    ) {
      setErrorMsg(
        'Please complete Failure Details, Why It Happened, Root Cause, Corrective Action, and Target Completion Date before submitting.'
      );
      return;
    }

    setErrorMsg('');
    const submitted = saveRcaReport(formData, 'Submit');
    setFormData(submitted);
    notify({
      type: 'success',
      title: 'RCA Report Submitted',
      message: `RCA Report ${submitted.rcaId} submitted for Admin review.`,
      roles: ['Engineer', 'Admin'],
      route: '/breakdowns/rca',
    });
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/breakdowns/rca')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b57d0] hover:text-[#0947ab] cursor-pointer w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to RCA Action Plans</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-[#eef4ff] text-[#0b57d0] text-xs font-extrabold">
            {formData.rcaId}
          </span>
          <StatusBadge
            status={currentStatus}
            variant={RCA_STATUS_VARIANTS[currentStatus] || 'blue'}
            showDot
          />
        </div>
      </div>

      {/* Error Banner */}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#feeceb] border border-[#fecaca] text-[#b91c1c] text-xs font-bold flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isReadOnly && (
        <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-[#334155] text-xs font-semibold flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#0b57d0] shrink-0" />
          <span>
            {isSubmittedOrClosed
              ? `This RCA report is ${currentStatus} and is locked in read-only mode.`
              : `Read-only mode: Only the assigned Engineer (${breakdown.assignedEngineer}) can edit or submit this RCA.`}
          </span>
        </div>
      )}

      <form
        onSubmit={handleSubmitRca}
        className="bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden"
      >
        {/* Form Header */}
        <div className="px-5 sm:px-6 py-5 border-b border-[#f1f5f9]">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#0f172a]">
            Root Cause Analysis
          </h2>
          <p className="text-xs font-medium text-[#64748b] mt-1">
            Explain the root cause and corrective action for this breakdown.
          </p>
        </div>

        {/* Linked Breakdown Information (auto-filled) */}
        <div className="px-5 sm:px-6 py-5 bg-[#f8fafc] border-b border-[#f1f5f9]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#64748b]" />
              <h3 className="text-sm font-extrabold text-[#0f172a]">
                Breakdown Information
              </h3>
              <span className="px-2 py-0.5 rounded-md bg-[#e2e8f0] text-[#475569] text-[10px] font-extrabold uppercase tracking-wider">
                Auto-filled
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[#64748b]">
              Read-only · pulled from the breakdown record
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <InfoItem label="Machine Name" value={breakdown.machineName} />
            <InfoItem label="Machine ID" value={breakdown.machineId} />
            <InfoItem label="Breakdown ID" value={breakdown.breakdownId} />
            <InfoItem label="Breakdown Date" value={breakdown.breakdownDate} />
            <InfoItem label="Category" value={breakdown.category} />
            <InfoItem label="Total Downtime" value={formatDowntime(downtimeMins)} />
          </div>

          {breakdown.problemDescription && (
            <div className="mt-4 pt-4 border-t border-[#e2e8f0]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                Problem Description
              </p>
              <p className="text-sm font-medium text-[#334155] leading-relaxed mt-1">
                {breakdown.problemDescription}
              </p>
            </div>
          )}
        </div>

        {/* Editable RCA Details */}
        <div className="px-5 sm:px-6 py-3 bg-white border-b border-[#f1f5f9] flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-2">
            <span className="w-1 h-3.5 rounded-full bg-[#0b57d0]" />
            <h3 className="text-sm font-extrabold text-[#0f172a]">
              RCA Details
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#64748b]">
            <span className="text-[#dc2626]">*</span> Required field
          </span>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-6">
          {/* Failure Details */}
          <section className="space-y-3">
            <SectionHeading
              title="Failure Details"
              description="Describe what failed and what was observed."
            />
            <div>
              <label
                htmlFor="failureDetails"
                className="block text-xs font-bold text-[#334155] mb-1.5"
              >
                Failure / Defect Details <span className="text-[#dc2626]">*</span>
              </label>
              <textarea
                id="failureDetails"
                rows={3}
                disabled={isReadOnly}
                value={formData.failureDetails}
                onChange={(e) =>
                  setFormData({ ...formData, failureDetails: e.target.value })
                }
                placeholder="Describe the failure symptoms, affected component, and operational impact..."
                className={textareaClass}
              />
            </div>
          </section>

          <div className="border-t border-[#f1f5f9]" />

          {/* Root Cause */}
          <section className="space-y-4">
            <SectionHeading
              title="Root Cause"
              description="Identify why the breakdown happened."
            />
            <div>
              <label
                htmlFor="why1"
                className="block text-xs font-bold text-[#334155] mb-1.5"
              >
                Why Did It Happen? <span className="text-[#dc2626]">*</span>
              </label>
              <textarea
                id="why1"
                rows={3}
                disabled={isReadOnly}
                value={formData.why1}
                onChange={(e) =>
                  setFormData({ ...formData, why1: e.target.value })
                }
                placeholder="Explain the direct reason for the failure..."
                className={textareaClass}
              />
            </div>
            <div>
              <label
                htmlFor="finalRootCause"
                className="block text-xs font-bold text-[#334155] mb-1.5"
              >
                Root Cause <span className="text-[#dc2626]">*</span>
              </label>
              <textarea
                id="finalRootCause"
                rows={3}
                disabled={isReadOnly}
                value={formData.finalRootCause}
                onChange={(e) =>
                  setFormData({ ...formData, finalRootCause: e.target.value })
                }
                placeholder="Summarize the verified fundamental root cause..."
                className={textareaClass}
              />
            </div>
          </section>

          <div className="border-t border-[#f1f5f9]" />

          {/* Corrective Action */}
          <section className="space-y-4">
            <SectionHeading
              title="Corrective Action"
              description="What was done to fix the issue and prevent recurrence?"
            />
            <div>
              <label
                htmlFor="permanentCountermeasure"
                className="block text-xs font-bold text-[#334155] mb-1.5"
              >
                Corrective Action <span className="text-[#dc2626]">*</span>
              </label>
              <textarea
                id="permanentCountermeasure"
                rows={3}
                disabled={isReadOnly}
                value={formData.permanentCountermeasure}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    permanentCountermeasure: e.target.value,
                  })
                }
                placeholder="Describe the permanent fix applied to eliminate recurrence..."
                className={textareaClass}
              />
            </div>
            <div>
              <label
                htmlFor="temporaryCountermeasure"
                className="block text-xs font-bold text-[#334155] mb-1.5"
              >
                Temporary Countermeasure{' '}
                <span className="font-medium text-[#64748b]">(Optional)</span>
              </label>
              <textarea
                id="temporaryCountermeasure"
                rows={2}
                disabled={isReadOnly}
                value={formData.temporaryCountermeasure}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    temporaryCountermeasure: e.target.value,
                  })
                }
                placeholder="Immediate containment action taken to resume production..."
                className={textareaClass}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="responsiblePerson"
                  className="block text-xs font-bold text-[#334155] mb-1.5"
                >
                  Responsible Person <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  id="responsiblePerson"
                  type="text"
                  disabled={isReadOnly}
                  value={formData.responsiblePerson}
                  onChange={(e) =>
                    setFormData({ ...formData, responsiblePerson: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="targetCompletionDate"
                  className="block text-xs font-bold text-[#334155] mb-1.5"
                >
                  Target Completion Date{' '}
                  <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  id="targetCompletionDate"
                  type="date"
                  disabled={isReadOnly}
                  value={formData.targetCompletionDate}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      targetCompletionDate: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <div className="border-t border-[#f1f5f9]" />

          {/* Optional Remarks */}
          <section>
            <label
              htmlFor="engineerRemarks"
              className="block text-xs font-bold text-[#334155] mb-1.5"
            >
              Additional Remarks{' '}
              <span className="font-medium text-[#64748b]">(Optional)</span>
            </label>
            <textarea
              id="engineerRemarks"
              rows={2}
              disabled={isReadOnly}
              value={formData.engineerRemarks}
              onChange={(e) =>
                setFormData({ ...formData, engineerRemarks: e.target.value })
              }
              placeholder="Add any additional observations or follow-up notes..."
              className={textareaClass}
            />
          </section>
        </div>

        {/* Form Footer Actions */}
        {!isReadOnly && (
          <div className="px-5 sm:px-6 py-4 bg-[#f8fafc] border-t border-[#f1f5f9] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-[11px] font-semibold text-[#64748b]">
              <span className="text-[#dc2626]">*</span> Required fields must be
              completed before submitting.
            </p>
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="flex-1 sm:flex-none h-10 px-5 rounded-xl border border-[#d6deeb] bg-white hover:bg-[#f1f5f9] text-[#334155] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Draft</span>
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-none h-10 px-6 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Submit RCA</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

export default RCAForm;
