import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Paperclip,
  ImageOff,
  ZoomIn,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useBreakdowns } from '../../context/BreakdownContext';
import { useNotifications } from '../../context/NotificationContext';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import { calculateDowntimeMinutes, formatDowntime } from './breakdownData';
import { RCA_STATUS_VARIANTS } from './rcaData';

const isSupportedImageUrl = (url) =>
  typeof url === 'string' &&
  /^(data:image\/|blob:|https?:\/\/|\/)/i.test(url.trim());

const ACCENT_CLASS = {
  primary: 'bg-[#0b57d0]',
  success: 'bg-[#15803d]',
  warning: 'bg-[#d97706]',
  default: 'bg-[#94a3b8]',
};

const Section = ({ title, accent = 'default', children }) => (
  <section className="border-b border-[#f1f5f9] last:border-b-0">
    <div className="flex items-center gap-2 px-5 sm:px-6 py-3 bg-[#f8fafc] border-b border-[#f1f5f9]">
      <span
        className={`w-1 h-3.5 rounded-full ${ACCENT_CLASS[accent] || ACCENT_CLASS.default}`}
      />
      <h3 className="text-[13px] font-extrabold text-[#0f172a] tracking-tight">
        {title}
      </h3>
    </div>
    <div className="px-5 sm:px-6 py-4">{children}</div>
  </section>
);

const DetailItem = ({ label, value, tone = 'default', children }) => {
  const toneClass =
    tone === 'primary'
      ? 'text-[#0b57d0]'
      : tone === 'danger'
        ? 'text-[#b91c1c]'
        : 'text-[#0f172a]';

  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
        {label}
      </p>
      {children || (
        <p className={`text-sm font-bold mt-1 break-words ${toneClass}`}>
          {value || '—'}
        </p>
      )}
    </div>
  );
};

const TextBlock = ({ label, value, highlight = false }) => {
  if (!value) return null;

  return (
    <div
      className={
        highlight
          ? 'p-3.5 rounded-xl bg-[#eef4ff]/60 border border-[#dce7ff]'
          : ''
      }
    >
      <p
        className={`text-[11px] font-bold uppercase tracking-wider ${
          highlight ? 'text-[#0b57d0]' : 'text-[#64748b]'
        }`}
      >
        {label}
      </p>
      <p
        className={`text-sm leading-relaxed mt-1 ${
          highlight ? 'font-semibold text-[#0f172a]' : 'text-[#334155]'
        }`}
      >
        {value}
      </p>
    </div>
  );
};

const EvidenceChip = ({ label, name, url }) => {
  const baseClass =
    'inline-flex items-center gap-1.5 max-w-full px-2.5 py-1.5 rounded-lg border text-xs font-semibold';
  const content = (
    <>
      <span className="text-[#64748b] shrink-0">{label}:</span>
      <Paperclip className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate max-w-[140px] sm:max-w-[200px]">
        {name || 'Attached'}
      </span>
      {url && <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />}
    </>
  );

  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={name || label}
        className={`${baseClass} bg-[#f8fafc] border-[#edf1f7] text-[#0b57d0] hover:bg-[#eef4ff] hover:border-[#0b57d0] transition-colors`}
      >
        {content}
      </a>
    );
  }

  return (
    <span className={`${baseClass} bg-[#f8fafc] border-[#edf1f7] text-[#475569]`}>
      {content}
    </span>
  );
};

const RCAReportView = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rcaIdParam = searchParams.get('rcaId');

  const { user, hasPermission } = useAuth();
  const { breakdowns, rcaReports, approveAndCloseRca } = useBreakdowns();
  const { notify } = useNotifications();

  const report =
    rcaReports.find((r) => r.rcaId === rcaIdParam) || rcaReports[0] || null;
  const breakdown = report
    ? breakdowns.find((b) => b.breakdownId === report.breakdownId) || null
    : null;

  const [adminRemarks, setAdminRemarks] = useState(report?.adminRemarks || '');
  const [justApproved, setJustApproved] = useState(false);
  const [isAttachmentModalOpen, setIsAttachmentModalOpen] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState(null);

  if (!report) {
    return (
      <div className="bg-white rounded-2xl border border-[#edf1f7] p-8 text-center space-y-4">
        <p className="text-sm font-semibold text-[#64748b]">RCA Report not found.</p>
        <button
          type="button"
          onClick={() => navigate('/breakdowns/rca')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0b57d0] text-white text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to RCA Register</span>
        </button>
      </div>
    );
  }

  const downtimeMins = breakdown
    ? calculateDowntimeMinutes(
        breakdown.breakdownStartTime,
        breakdown.actualRepairCompletionTime
      )
    : null;

  const isClosed = report.status === 'Closed';
  const canAdminApprove =
    hasPermission('breakdowns.close') && report.status === 'Pending Admin Review';

  const whyAnswers = [
    { label: 'Why 1', value: report.why1 },
    { label: 'Why 2', value: report.why2 },
    { label: 'Why 3', value: report.why3 },
    { label: 'Why 4', value: report.why4 },
  ].filter((item) => item.value);

  const evidence = [
    {
      label: 'Defect Image',
      name: report.defectImageName,
      url: report.defectImageUrl,
    },
    {
      label: 'Before Improvement',
      name: report.beforeImageName,
      url: report.beforeImageUrl,
    },
    {
      label: 'After Improvement',
      name: report.afterImageName,
      url: report.afterImageUrl,
    },
    {
      label: 'Prevention Evidence',
      name: report.preventionImageName,
      url: report.preventionImageUrl,
    },
  ].filter((item) => item.url || item.name);

  const hasPreventiveActions =
    report.inspectionControlPlan ||
    report.processControlPlan ||
    report.preventionPlan;

  const breakdownImageUrl =
    typeof breakdown?.imageUrl === 'string' ? breakdown.imageUrl.trim() : '';
  const breakdownImageName =
    typeof breakdown?.imageName === 'string' ? breakdown.imageName.trim() : '';
  const hasValidBreakdownImageUrl =
    Boolean(breakdownImageUrl) &&
    isSupportedImageUrl(breakdownImageUrl) &&
    failedImageUrl !== breakdownImageUrl;
  const hasBrokenBreakdownImageUrl =
    Boolean(breakdownImageUrl) && !hasValidBreakdownImageUrl;

  const handleApproveClose = () => {
    if (!canAdminApprove) return;
    const approved = approveAndCloseRca(
      report.rcaId,
      adminRemarks,
      `${user?.name || 'Admin'} (Admin)`
    );
    if (approved) {
      setJustApproved(true);
      notify({
        type: 'success',
        title: 'RCA Approved & Closed',
        message: `RCA Report ${report.rcaId} for ${report.breakdownId} approved and closed.`,
        roles: ['Admin', 'Engineer', 'Production Engineer'],
        route: '/breakdowns/rca',
      });
    }
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Top Bar */}
      <div className="bg-white rounded-2xl border border-[#edf1f7] p-4 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/breakdowns/rca')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b57d0] hover:text-[#0947ab] mb-2 cursor-pointer print:hidden"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to RCA Register</span>
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0f172a]">
              RCA Report
            </h2>
            <StatusBadge
              status={report.status}
              variant={RCA_STATUS_VARIANTS[report.status] || 'blue'}
              showDot
            />
          </div>
          <p className="text-xs font-medium text-[#64748b] mt-1">
            RCA ID: <strong className="text-[#0b57d0]">{report.rcaId}</strong> •{' '}
            Breakdown ID:{' '}
            <strong className="text-[#0f172a]">{report.breakdownId}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="h-10 px-4 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer self-start md:self-center print:hidden"
        >
          <Download className="w-4 h-4" />
          <span>Download Report (PDF)</span>
        </button>
      </div>

      {justApproved && (
        <div className="p-4 rounded-xl bg-[#e8f8ef] border border-[#bbf7d0] text-[#15803d] text-xs font-bold flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            RCA Report {report.rcaId} and linked Breakdown {report.breakdownId} have been approved and formally Closed.
          </span>
        </div>
      )}

      {/* Report Content */}
      <div className="bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* 1. Machine & Breakdown Information */}
        <Section title="Machine & Breakdown Information" accent="primary">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <DetailItem
              label="Machine Name"
              value={breakdown?.machineName || report.productName}
            />
            <DetailItem
              label="Machine ID"
              value={breakdown?.machineId}
              tone="primary"
            />
            <DetailItem label="Breakdown ID" value={report.breakdownId} />
            <DetailItem label="Breakdown Date" value={breakdown?.breakdownDate} />
            <DetailItem
              label="Total Downtime"
              value={formatDowntime(downtimeMins)}
              tone="danger"
            />
          </div>
        </Section>

        {/* 2. Problem Description */}
        <Section title="Problem Description">
          <div className="space-y-4">
            <TextBlock
              label="Problem Description"
              value={report.problemDescription}
            />
            <TextBlock
              label="Failure / Defect Details"
              value={report.failureDetails}
            />
            <DetailItem
              label="Breakdown Category"
              value={report.breakdownCategory}
            />
          </div>
        </Section>

        {/* 2b. Breakdown Attachment (from linked Breakdown record) */}
        <Section title="Breakdown Attachment" accent="primary">
          {hasValidBreakdownImageUrl ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={() => setIsAttachmentModalOpen(true)}
                className="group relative w-full sm:w-56 h-40 rounded-xl overflow-hidden border border-[#dce7ff] bg-[#f8fafc] focus:outline-none focus:ring-2 focus:ring-[#0b57d0] cursor-pointer shrink-0"
                title="Click to view larger image"
              >
                <img
                  src={breakdownImageUrl}
                  alt={breakdownImageName || 'Breakdown attachment'}
                  onError={() => {
                    setFailedImageUrl(breakdownImageUrl);
                    setIsAttachmentModalOpen(false);
                  }}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f172a]/75 text-white text-[11px] font-bold">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>Enlarge</span>
                </span>
              </button>

              <div className="space-y-2 min-w-0">
                <p className="text-xs font-bold text-[#0f172a] break-all">
                  {breakdownImageName || 'Uploaded Breakdown Image'}
                </p>
                <p className="text-xs font-medium text-[#64748b]">
                  Uploaded with linked breakdown{' '}
                  <strong className="text-[#0f172a]">
                    {report.breakdownId}
                  </strong>
                  . Click the image to open a larger preview.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAttachmentModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eef4ff] hover:bg-[#0b57d0] text-[#0b57d0] hover:text-white text-xs font-bold transition-colors cursor-pointer print:hidden"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>View Full Image</span>
                </button>
              </div>
            </div>
          ) : hasBrokenBreakdownImageUrl ? (
            <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#edf1f7] flex items-center gap-3 text-xs text-[#64748b]">
              <ImageOff className="w-4 h-4 text-[#94a3b8] shrink-0" />
              <div className="min-w-0">
                {breakdownImageName && (
                  <p className="font-bold text-[#334155] truncate">
                    {breakdownImageName}
                  </p>
                )}
                <p className="font-medium">
                  Uploaded image could not be loaded or is no longer available.
                </p>
              </div>
            </div>
          ) : breakdownImageName ? (
            <div className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#edf1f7] flex items-center gap-3 text-xs text-[#64748b]">
              <Paperclip className="w-4 h-4 text-[#94a3b8] shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-[#334155] truncate">
                  {breakdownImageName}
                </p>
                <p className="font-medium">
                  Attachment filename recorded, but image file preview is unavailable.
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs font-medium text-[#64748b]">
              No attachment uploaded
            </p>
          )}
        </Section>

        {/* 3. Root Cause */}
        <Section title="Root Cause" accent="primary">
          <div className="space-y-4">
            {whyAnswers.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  Why Analysis
                </p>
                <ol className="mt-2 space-y-1.5">
                  {whyAnswers.map((item, index) => (
                    <li
                      key={item.label}
                      className="flex items-start gap-2.5 text-sm leading-relaxed"
                    >
                      <span className="mt-0.5 w-5 h-5 rounded-full bg-[#eef4ff] text-[#0b57d0] text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <span className="font-bold text-[#475569]">
                          {item.label}:{' '}
                        </span>
                        <span className="text-[#334155]">{item.value}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <TextBlock
              label="Final Root Cause"
              value={report.finalRootCause}
              highlight
            />
          </div>
        </Section>

        {/* 4. Corrective Action */}
        <Section title="Corrective Action" accent="success">
          <div className="space-y-4">
            <TextBlock
              label="Corrective Action"
              value={report.permanentCountermeasure}
            />
            <TextBlock
              label="Temporary Countermeasure"
              value={report.temporaryCountermeasure}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DetailItem
                label="Responsible Person"
                value={report.responsiblePerson}
              />
              <DetailItem
                label="Target Completion Date"
                value={report.targetCompletionDate || report.targetDate}
                tone="primary"
              />
            </div>

            {hasPreventiveActions && (
              <div className="pt-4 border-t border-[#f1f5f9] space-y-3">
                <div className="flex items-center gap-2">
                  <span className="w-1 h-3.5 rounded-full bg-[#d97706]" />
                  <p className="text-xs font-extrabold text-[#0f172a]">
                    Preventive Action
                  </p>
                </div>
                <TextBlock
                  label="Inspection Control Plan"
                  value={report.inspectionControlPlan}
                />
                <TextBlock
                  label="Process Control Plan"
                  value={report.processControlPlan}
                />
                <TextBlock
                  label="Prevention Plan"
                  value={report.preventionPlan}
                />
              </div>
            )}
          </div>
        </Section>

        {/* 5. Engineer & RCA Status */}
        <Section title="Engineer & RCA Status">
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <DetailItem
                label="Engineer"
                value={report.submittedBy || breakdown?.assignedEngineer}
              />
              <DetailItem label="Submission Date" value={report.submissionDate} />
              <DetailItem label="RCA Status">
                <div className="mt-1">
                  <StatusBadge
                    status={report.status}
                    variant={RCA_STATUS_VARIANTS[report.status] || 'blue'}
                    showDot
                  />
                </div>
              </DetailItem>
            </div>

            <TextBlock label="Engineer Remarks" value={report.engineerRemarks} />

            {evidence.length > 0 && (
              <div className="pt-4 border-t border-[#f1f5f9]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  Supporting Evidence
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {evidence.map((item) => (
                    <EvidenceChip
                      key={item.label}
                      label={item.label}
                      name={item.name}
                      url={item.url}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>
      </div>

      {/* Admin Review & Approval */}
      <section className="bg-white rounded-2xl border border-[#edf1f7] shadow-[0_2px_12px_rgba(15,23,42,0.03)] p-5 sm:p-6 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#f1f5f9] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0b57d0]" />
            <h3 className="text-base font-extrabold text-[#0f172a]">
              Admin Review &amp; Approval
            </h3>
          </div>
          <StatusBadge
            status={report.status}
            variant={RCA_STATUS_VARIANTS[report.status] || 'blue'}
            showDot
          />
        </div>

        {isClosed ? (
          <div className="space-y-3">
            <div className="p-4 rounded-xl bg-[#e8f8ef] border border-[#bbf7d0] grid grid-cols-1 sm:grid-cols-3 gap-3">
              <DetailItem label="Approval Status">
                <div className="mt-1">
                  <StatusBadge
                    status="Closed"
                    variant={RCA_STATUS_VARIANTS.Closed || 'green'}
                    showDot
                  />
                </div>
              </DetailItem>
              <DetailItem
                label="Approved & Closed By"
                value={report.closedBy}
              />
              <DetailItem
                label="Closure Date & Time"
                value={report.closedAt}
              />
            </div>
            <div>
              <p className="font-bold text-[#334155] mb-1">Admin Review Remarks</p>
              <p className="p-3.5 rounded-xl bg-[#f8fafc] border border-[#edf1f7] text-[#334155] leading-relaxed">
                {report.adminRemarks || 'No admin remarks provided.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="adminRemarks"
                className="block font-bold text-[#334155] mb-1.5"
              >
                Admin Review Remarks
              </label>
              <textarea
                id="adminRemarks"
                rows={3}
                disabled={!canAdminApprove}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                placeholder="Enter verification comments, CAPA audit notes, or closure remarks..."
                className="w-full p-3 bg-[#f8fafc] border border-[#d6deeb] rounded-xl text-[#0f172a] disabled:opacity-60 focus:outline-none focus:border-[#0b57d0]"
              />
            </div>

            {canAdminApprove ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleApproveClose}
                  className="h-10 px-6 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold shadow-[0_6px_16px_rgba(21,128,61,0.22)] inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve &amp; Close RCA</span>
                </button>
              </div>
            ) : (
              <p className="text-xs font-semibold text-[#64748b]">
                Only an Administrator can approve and close submitted RCA reports.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Enlarged Breakdown Attachment Preview Modal */}
      <Modal
        isOpen={isAttachmentModalOpen && hasValidBreakdownImageUrl}
        onClose={() => setIsAttachmentModalOpen(false)}
        title="Breakdown Attachment"
        subtitle={
          breakdownImageName
            ? `${report.breakdownId} • ${breakdownImageName}`
            : report.breakdownId
        }
        maxWidth="max-w-4xl"
        footer={
          <button
            type="button"
            onClick={() => setIsAttachmentModalOpen(false)}
            className="px-5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        }
      >
        <div className="p-4 sm:p-6 bg-[#f8fafc] flex items-center justify-center">
          <img
            src={breakdownImageUrl}
            alt={breakdownImageName || 'Breakdown attachment full preview'}
            onError={() => {
              setFailedImageUrl(breakdownImageUrl);
              setIsAttachmentModalOpen(false);
            }}
            className="max-w-full max-h-[75vh] object-contain rounded-xl border border-[#edf1f7] bg-white"
          />
        </div>
      </Modal>
    </div>
  );
};

export default RCAReportView;
