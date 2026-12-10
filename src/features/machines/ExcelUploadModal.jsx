import { useRef, useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  UploadCloud,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
} from 'lucide-react';
import Modal from '../../components/common/Modal';
import {
  EQUIPMENT_TYPES,
  MACHINE_STATUSES,
  machineService,
} from './machineService';

const ACCEPTED = '.xlsx,.xls';
const isExcel = (file) => /\.(xlsx|xls)$/i.test(file.name);

const formatSize = (bytes) =>
  bytes > 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const normalizeHeader = (header) =>
  String(header || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const HEADER_ALIASES = {
  id: ['machineid', 'id', 'assetid', 'machineno'],
  sno: ['sno', 'sr'],
  name: ['machinename', 'equipmentname', 'name', 'description'],
  equipmentType: ['equipmenttype', 'masterlistsection', 'section', 'assettype'],
  category: ['category', 'cat'],
  machineSrNo: ['machinesrno', 'serialref', 'clientref'],
  model: ['model', 'modelno'],
  make: ['make', 'manufacturer', 'brand'],
  type: ['type', 'machinetype', 'drivetype'],
  serialNo: ['serialno', 'serialnumber', 'slno'],
  yearOfManufacture: ['yearofmanufacture', 'yearofmanu', 'yearofmfg', 'year', 'yom', 'mfgyear'],
  installationDate: ['installationdate', 'installdate', 'commissioneddate'],
  maxLoad: [
    'maximumconnectedload',
    'maxconnectedload',
    'connectedloadkw',
    'maxload',
    'connectedload',
    'load',
  ],
  approxCost: ['approxcost', 'approxcostinrincr', 'approximatecost', 'cost', 'price'],
  line: ['line', 'productionline'],
  status: ['status', 'operationalstatus', 'currentstatus'],
  remarks: ['remarks', 'remark', 'notes', 'comment'],
};

const resolveFieldFromHeader = (header) => {
  const norm = normalizeHeader(header);
  if (!norm) return null;
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(norm)) return field;
  }
  return null;
};

const SECTION_BANNER_PREFIXES = {
  'INJECTION MOULDING': { equipmentType: 'Injection Moulding Machine', prefix: 'IMM' },
  'TWIN LOADER': { equipmentType: 'Twin Loader', prefix: 'TL' },
  'HOT AIR DRYER': { equipmentType: 'Hot Air Dryer', prefix: 'HAD' },
  'MOLD TEMPERAURE': { equipmentType: 'Mold Temperature Controller', prefix: 'MTC' },
  'MOLD TEMPERATURE': { equipmentType: 'Mold Temperature Controller', prefix: 'MTC' },
  ROBOT: { equipmentType: 'Robot', prefix: 'RBT' },
  GRINDER: { equipmentType: 'Grinder', prefix: 'GRD' },
  UTILITIES: { equipmentType: 'Utilities', prefix: 'UTL' },
  UTILITY: { equipmentType: 'Utilities', prefix: 'UTL' },
  ASEEMBLY: { equipmentType: 'Assembly', prefix: 'ASM' },
  ASSEMBLY: { equipmentType: 'Assembly', prefix: 'ASM' },
};

const FOOTER_MARKERS = [
  'category define',
  'revision history',
  'prepared by',
  'checked by',
  'approved by',
  'total load',
  'maximum recorded load',
];

const isFooterRow = (rowArr) => {
  const joined = rowArr
    .map((c) => String(c ?? '').trim().toLowerCase())
    .filter(Boolean)
    .join(' ');
  return FOOTER_MARKERS.some((marker) => joined.includes(marker));
};

const detectSectionBanner = (rowArr) => {
  const nonEmpty = rowArr
    .map((c) => String(c ?? '').trim())
    .filter(Boolean);
  if (nonEmpty.length === 0) return null;
  const firstUpper = nonEmpty[0].toUpperCase();
  // Section banners only have text in the first cell (rest merged/empty)
  if (nonEmpty.length > 1) return null;
  for (const [key, meta] of Object.entries(SECTION_BANNER_PREFIXES)) {
    if (firstUpper.startsWith(key)) {
      return { label: nonEmpty[0], ...meta };
    }
  }
  return null;
};

const isHeaderRow = (rowArr) => {
  const mapped = rowArr.map((c) => resolveFieldFromHeader(c)).filter(Boolean);
  // A valid machine header row has Machine Name plus at least 2 other known columns
  return mapped.includes('name') && mapped.length >= 3;
};

const cleanCellString = (val) =>
  String(val ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();

const formatExcelCellDate = (val) => {
  if (val === undefined || val === null || String(val).trim() === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = cleanCellString(val).replace(/\*+$/g, '').trim();
  // Handle DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;
    const candidate = new Date(Date.UTC(year, month - 1, day));
    if (
      candidate.getUTCFullYear() === year &&
      candidate.getUTCMonth() === month - 1 &&
      candidate.getUTCDate() === day
    ) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    return `INVALID_DATE:${str}`;
  }

  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return `INVALID_DATE:${str}`;
  return d.toISOString().slice(0, 10);
};

const normalizeYearValue = (val) => {
  if (val === undefined || val === null || String(val).trim() === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return String(val.getFullYear());
  }
  const str = cleanCellString(val).replace(/\*+$/g, '').trim();
  if (!str) return '';
  if (/^\d{4}$/.test(str)) return str;
  // Handle "2017-18" -> "2017"
  const rangeMatch = str.match(/^(\d{4})\s*[-/]\s*\d{2,4}$/);
  if (rangeMatch) return rangeMatch[1];
  // Handle "Jun-17" -> "2017"
  const mmmYyMatch = str.match(/^[A-Za-z]{3}[-/ ](\d{2})$/);
  if (mmmYyMatch) return `20${mmmYyMatch[1]}`;
  return str;
};

const getPrefixForEquipmentType = (equipmentType) => {
  if (equipmentType === 'Twin Loader') return 'TL';
  if (equipmentType === 'Hot Air Dryer') return 'HAD';
  if (equipmentType === 'Mold Temperature Controller') return 'MTC';
  if (equipmentType === 'Robot') return 'RBT';
  if (equipmentType === 'Grinder') return 'GRD';
  if (equipmentType === 'Utilities') return 'UTL';
  if (equipmentType === 'Assembly') return 'ASM';
  return 'IMM';
};

const parseSheetRows = (
  workbook,
  sheetName,
  defaultEquipmentType,
  idStrategy,
  existingMachines
) => {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return { rows: [], recognizedHeaders: [], unresolvedHeaders: [] };

  const sheetRange = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : null;
  const startRowIndex = sheetRange ? sheetRange.s.r : 0;

  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
  });
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { rows: [], recognizedHeaders: [], unresolvedHeaders: [] };
  }

  let activeColumnMap = null;
  let activeSection = {
    label: defaultEquipmentType,
    equipmentType: defaultEquipmentType,
    prefix: getPrefixForEquipmentType(defaultEquipmentType),
  };

  const recognizedSet = new Set();
  const unresolvedSet = new Set();

  // Track next sequence numbers per prefix, avoiding existing IDs in DB
  const existingIds = new Set(
    existingMachines.map((m) => String(m.id || '').trim().toUpperCase())
  );
  const seqByPrefix = {};

  const allocateNextId = (prefix) => {
    let seq = seqByPrefix[prefix] || 1;
    let candidate = `${prefix}-${String(seq).padStart(2, '0')}`;
    while (existingIds.has(candidate)) {
      seq += 1;
      candidate = `${prefix}-${String(seq).padStart(2, '0')}`;
    }
    seqByPrefix[prefix] = seq + 1;
    existingIds.add(candidate);
    return candidate;
  };

  const parsedRows = [];

  for (let i = 0; i < matrix.length; i += 1) {
    const excelRowNumber = startRowIndex + i + 1;
    const rowArr = matrix[i];
    const hasAnyValue = rowArr.some((cell) => cleanCellString(cell) !== '');
    if (!hasAnyValue) continue;

    if (isFooterRow(rowArr)) {
      // Stop parsing when legend / revision history / signature footer starts
      break;
    }

    const banner = detectSectionBanner(rowArr);
    if (banner) {
      activeSection = banner;
      continue;
    }

    if (isHeaderRow(rowArr)) {
      activeColumnMap = rowArr.map((h) => {
        const rawH = cleanCellString(h);
        const mapped = resolveFieldFromHeader(rawH);
        if (rawH) {
          if (mapped) recognizedSet.add(rawH);
          else unresolvedSet.add(rawH);
        }
        return mapped;
      });
      continue;
    }

    // Skip title/metadata rows before the first detected header row
    if (!activeColumnMap) continue;

    const record = {
      importSourceRow: excelRowNumber,
      id: '',
      name: '',
      sectionLabel: activeSection.label,
      equipmentType: activeSection.equipmentType || defaultEquipmentType,
      category: '',
      machineSrNo: '',
      model: '',
      make: '',
      type: '',
      serialNo: '',
      yearOfManufacture: '',
      installationDate: '',
      maxLoad: '',
      approxCost: '',
      line: '',
      status: 'Running',
      remarks: '',
    };

    activeColumnMap.forEach((field, colIdx) => {
      if (!field || field === 'sno') return;
      const rawVal = rowArr[colIdx];
      if (rawVal === undefined || rawVal === null || cleanCellString(rawVal) === '') return;

      if (field === 'installationDate') {
        record.installationDate = formatExcelCellDate(rawVal);
      } else if (field === 'yearOfManufacture') {
        record.yearOfManufacture = normalizeYearValue(rawVal);
      } else {
        record[field] = cleanCellString(rawVal);
      }
    });

    // Skip rows that have neither a Machine Name nor an ID (e.g., stray sub-notes)
    if (!record.name && !record.id) continue;

    if (record.id) {
      record.id = record.id.toUpperCase();
    } else if (idStrategy === 'auto') {
      record.id = allocateNextId(activeSection.prefix);
    }

    parsedRows.push(record);
  }

  return {
    rows: parsedRows,
    recognizedHeaders: Array.from(recognizedSet),
    unresolvedHeaders: Array.from(unresolvedSet),
  };
};

const validatePreviewRows = (rows, existingMachines = []) => {
  const existingIds = new Set(
    existingMachines.map((m) => String(m.id || '').trim().toUpperCase())
  );
  const seenIds = new Set();

  return rows.map((row) => {
    const rowErrors = [];

    if (!row.id) rowErrors.push('Missing Machine ID');
    if (!row.name) rowErrors.push('Missing Machine Name');

    if (row.id) {
      if (seenIds.has(row.id)) {
        rowErrors.push(`Duplicate Machine ID '${row.id}' in sheet`);
      } else if (existingIds.has(row.id)) {
        rowErrors.push(`Machine ID '${row.id}' already exists in database`);
      }
      seenIds.add(row.id);
    }

    if (row.equipmentType && !EQUIPMENT_TYPES.includes(row.equipmentType)) {
      rowErrors.push(`Invalid equipment type '${row.equipmentType}'`);
    }
    if (row.status && !MACHINE_STATUSES.includes(row.status)) {
      rowErrors.push(`Invalid status '${row.status}'`);
    }
    if (row.yearOfManufacture) {
      const yr = Number(row.yearOfManufacture);
      if (!Number.isInteger(yr) || yr < 1950 || yr > 2100) {
        rowErrors.push(`Invalid year '${row.yearOfManufacture}'`);
      }
    }
    if (row.installationDate) {
      if (String(row.installationDate).startsWith('INVALID_DATE:')) {
        rowErrors.push(
          `Invalid date '${row.installationDate.replace('INVALID_DATE:', '')}'`
        );
      } else {
        const d = new Date(row.installationDate);
        if (Number.isNaN(d.getTime())) {
          rowErrors.push('Invalid installation date');
        }
      }
    }
    if (row.maxLoad) {
      const cleaned = String(row.maxLoad).replace(/[^0-9.-]/g, '');
      const num = Number(cleaned);
      if (!Number.isFinite(num) || num < 0) {
        rowErrors.push('Invalid numeric max connected load');
      }
    }
    if (row.approxCost) {
      const cleaned = String(row.approxCost).replace(/[^0-9.-]/g, '');
      const num = Number(cleaned);
      if (!Number.isFinite(num) || num < 0) {
        rowErrors.push('Invalid numeric approx cost');
      }
    }

    return {
      ...row,
      errors: rowErrors,
      isValid: rowErrors.length === 0,
    };
  });
};

const ExcelUploadModal = ({
  isOpen,
  onClose,
  existingMachines = [],
  onImportSuccess,
}) => {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [workbook, setWorkbook] = useState(null);
  const [sheetMeta, setSheetMeta] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [defaultEquipmentType, setDefaultEquipmentType] = useState(EQUIPMENT_TYPES[0]);
  const [idStrategy, setIdStrategy] = useState('auto');
  const [idOverrides, setIdOverrides] = useState({});
  const [yearOverrides, setYearOverrides] = useState({});

  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const reset = () => {
    setFile(null);
    setWorkbook(null);
    setSheetMeta([]);
    setSelectedSheet('');
    setIdOverrides({});
    setYearOverrides({});
    setError('');
    setDragging(false);
    setIsImporting(false);
    setImportResult(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const pickFile = async (picked) => {
    setError('');
    setImportResult(null);
    setIdOverrides({});
    setYearOverrides({});
    if (!picked) return;
    if (!isExcel(picked)) {
      setFile(null);
      setWorkbook(null);
      setSheetMeta([]);
      setError('Please select a valid Excel file (.xlsx or .xls).');
      return;
    }

    try {
      const buffer = await picked.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      if (!wb.SheetNames || wb.SheetNames.length === 0) {
        setError('The selected workbook contains no sheets.');
        return;
      }
      const metaList = wb.SheetNames.map((name, idx) => {
        const hiddenState = wb.Workbook?.Sheets?.[idx]?.Hidden;
        return {
          name,
          isHidden: hiddenState === 1 || hiddenState === 2,
        };
      });
      const firstVisible = metaList.find((s) => !s.isHidden);
      setFile(picked);
      setWorkbook(wb);
      setSheetMeta(metaList);
      setSelectedSheet(firstVisible ? firstVisible.name : wb.SheetNames[0]);
    } catch {
      setError('Unable to read the Excel workbook. Please check the file format.');
    }
  };

  const parsedSheet = useMemo(() => {
    if (!workbook || !selectedSheet) {
      return { rows: [], recognizedHeaders: [], unresolvedHeaders: [] };
    }
    return parseSheetRows(
      workbook,
      selectedSheet,
      defaultEquipmentType,
      idStrategy,
      existingMachines
    );
  }, [workbook, selectedSheet, defaultEquipmentType, idStrategy, existingMachines]);

  const previewRows = useMemo(() => {
    const withOverrides = parsedSheet.rows.map((r) => {
      const next = { ...r };
      if (idOverrides[r.importSourceRow] !== undefined) {
        next.id = idOverrides[r.importSourceRow].toUpperCase();
      }
      if (yearOverrides[r.importSourceRow] !== undefined) {
        next.yearOfManufacture = yearOverrides[r.importSourceRow].trim();
      }
      return next;
    });
    return validatePreviewRows(withOverrides, existingMachines);
  }, [parsedSheet.rows, idOverrides, yearOverrides, existingMachines]);

  const invalidRows = previewRows.filter((r) => !r.isValid);
  const invalidCount = invalidRows.length;
  const selectedSheetMeta = sheetMeta.find((s) => s.name === selectedSheet);
  const canConfirmImport =
    previewRows.length > 0 && invalidCount === 0 && !isImporting && !importResult;

  const handleConfirmImport = async () => {
    if (!canConfirmImport) return;
    setError('');
    setIsImporting(true);
    setImportResult(null);

    try {
      const payloadRows = previewRows.map((r) => ({
        importSourceRow: r.importSourceRow,
        id: r.id,
        name: r.name,
        equipmentType: r.equipmentType,
        category: r.category,
        machineSrNo: r.machineSrNo,
        model: r.model,
        make: r.make,
        type: r.type,
        serialNo: r.serialNo,
        yearOfManufacture: r.yearOfManufacture,
        installationDate: r.installationDate,
        maxLoad: r.maxLoad,
        approxCost: r.approxCost,
        line: r.line,
        status: r.status,
        remarks: r.remarks,
      }));

      const res = await machineService.importMachines({
        sheetName: selectedSheet,
        rows: payloadRows,
      });

      setImportResult({
        success: true,
        summary: res?.summary || {
          totalRows: payloadRows.length,
          importedCount: payloadRows.length,
          failedCount: 0,
          duplicateCount: 0,
          errors: [],
        },
      });

      if (typeof onImportSuccess === 'function') {
        await onImportSuccess();
      }
    } catch (err) {
      const summary = err?.data?.summary || {
        totalRows: previewRows.length,
        importedCount: 0,
        failedCount: previewRows.length,
        duplicateCount: 0,
        errors: [
          {
            row: '—',
            machineId: '—',
            reason: err?.message || 'Bulk import failed.',
          },
        ],
      };
      setImportResult({ success: false, summary });
      setError(err?.message || 'Bulk import failed.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Upload Equipment Register (Excel Import)"
      subtitle="Select a workbook sheet, review mapped rows & Machine IDs, then confirm transactional import"
      maxWidth="max-w-6xl"
      scrollable
    >
      <div className="p-6 space-y-4 text-xs overflow-y-auto">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex flex-col items-center justify-center gap-2 text-center px-6 py-5 rounded-2xl border-2 border-dashed cursor-pointer transition-colors ${
            dragging
              ? 'border-[#0b57d0] bg-[#eef4ff]'
              : 'border-[#d6deeb] bg-[#f8fafc] hover:border-[#0b57d0] hover:bg-[#f3f7ff]'
          }`}
        >
          <UploadCloud className="w-7 h-7 text-[#0b57d0]" />
          <p className="font-bold text-[#0f172a] text-sm">
            Drag &amp; drop your Excel file here
          </p>
          <p className="text-[#64748b]">
            or <span className="font-bold text-[#0b57d0]">browse</span> to choose a file (.xlsx, .xls)
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED}
            className="hidden"
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#feeceb] border border-red-200 text-[#b91c1c] font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Selected File + Sheet & ID Strategy Selectors */}
        {file && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center p-3.5 rounded-xl border border-[#edf1f7] bg-[#f8fafc]">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-[#16a34a] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-[#0f172a] truncate">{file.name}</p>
                <p className="text-[#64748b]">{formatSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={reset}
                className="p-1.5 rounded-lg text-[#64748b] hover:text-[#0f172a] hover:bg-[#e2e8f0] cursor-pointer"
                aria-label="Remove file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Select Sheet ({sheetMeta.length} available)
              </label>
              <select
                value={selectedSheet}
                onChange={(e) => {
                  setSelectedSheet(e.target.value);
                  setIdOverrides({});
                  setYearOverrides({});
                  setImportResult(null);
                  setError('');
                }}
                className="w-full h-9 px-3 bg-white border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              >
                {sheetMeta.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.isHidden ? `${s.name} (Hidden)` : s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Missing Machine ID Strategy
              </label>
              <select
                value={idStrategy}
                onChange={(e) => {
                  setIdStrategy(e.target.value);
                  setIdOverrides({});
                }}
                className="w-full h-9 px-3 bg-white border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              >
                <option value="auto">Auto-generate Section IDs (IMM-01, TL-01...)</option>
                <option value="manual">Leave blank (manual entry required)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                Default Equipment Type
              </label>
              <select
                value={defaultEquipmentType}
                onChange={(e) => setDefaultEquipmentType(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-[#d6deeb] rounded-xl font-bold text-[#0f172a] focus:outline-none focus:border-[#0b57d0]"
              >
                {EQUIPMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Hidden Sheet Notice */}
        {workbook && selectedSheetMeta?.isHidden && (
          <div className="px-3.5 py-2 rounded-xl bg-[#fff4e5] border border-amber-200 text-[#b45309] text-[11px] font-semibold flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              &ldquo;{selectedSheet}&rdquo; is a hidden sheet in this workbook (hidden by default in Excel).
            </span>
          </div>
        )}

        {/* Header Mapping Info */}
        {workbook && (parsedSheet.recognizedHeaders.length > 0 || parsedSheet.unresolvedHeaders.length > 0) && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#f4f7fb] border border-[#edf1f7] text-[11px] space-y-1">
            <p className="font-bold text-[#334155] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#0b57d0]" />
              <span>
                Recognized Columns ({parsedSheet.recognizedHeaders.length}):{' '}
                <span className="font-medium text-[#475569]">
                  {parsedSheet.recognizedHeaders.join(', ')}
                </span>
              </span>
            </p>
            {parsedSheet.unresolvedHeaders.length > 0 && (
              <p className="text-[#c2410c] font-semibold">
                Unresolved Columns: {parsedSheet.unresolvedHeaders.join(', ')}
              </p>
            )}
          </div>
        )}

        {/* Import Result Summary */}
        {importResult && (
          <div
            className={`p-4 rounded-xl border space-y-2 ${
              importResult.success
                ? 'bg-[#e8f8ef] border-emerald-200 text-[#15803d]'
                : 'bg-[#feeceb] border-red-200 text-[#b91c1c]'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold text-sm">
              {importResult.success ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>
                {importResult.success
                  ? 'Excel Import Completed Successfully'
                  : 'Import Rolled Back — Validation / Duplicate Errors'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="bg-white/80 rounded-lg p-2">
                <span className="text-[#64748b] block">Total Rows</span>
                <strong className="text-[#0f172a]">{importResult.summary.totalRows}</strong>
              </div>
              <div className="bg-white/80 rounded-lg p-2">
                <span className="text-[#64748b] block">Imported</span>
                <strong className="text-[#15803d]">{importResult.summary.importedCount}</strong>
              </div>
              <div className="bg-white/80 rounded-lg p-2">
                <span className="text-[#64748b] block">Failed Rows</span>
                <strong className="text-[#b91c1c]">{importResult.summary.failedCount}</strong>
              </div>
              <div className="bg-white/80 rounded-lg p-2">
                <span className="text-[#64748b] block">Duplicates</span>
                <strong className="text-[#c2410c]">{importResult.summary.duplicateCount}</strong>
              </div>
            </div>

            {Array.isArray(importResult.summary.errors) &&
              importResult.summary.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto bg-white/90 rounded-lg p-2.5 space-y-1 text-[11px]">
                  {importResult.summary.errors.map((errItem, idx) => (
                    <div key={idx}>
                      <strong>Row {errItem.row}</strong> ({errItem.machineId}):{' '}
                      {errItem.reason}
                    </div>
                  ))}
                </div>
              )}
          </div>
        )}

        {/* Preview Table */}
        {workbook && previewRows.length > 0 && (
          <div className="border border-[#edf1f7] rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[#f8fafc] border-b border-[#edf1f7] flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-[#0f172a]">
                Sheet Preview: {selectedSheet} ({previewRows.length} machine rows detected)
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                  invalidCount > 0
                    ? 'bg-[#feeceb] text-[#b91c1c]'
                    : 'bg-[#e8f8ef] text-[#15803d]'
                }`}
              >
                {invalidCount > 0
                  ? `${invalidCount} row(s) have validation errors`
                  : 'All rows valid for INSERT'}
              </span>
            </div>

            {invalidCount > 0 && (
              <div className="px-4 py-2.5 bg-[#fff5f5] border-b border-red-100 text-[11px] text-[#b91c1c] space-y-1">
                <p className="font-bold">Validation Issues:</p>
                <div className="max-h-24 overflow-y-auto space-y-0.5">
                  {invalidRows.map((r) => (
                    <div key={r.importSourceRow}>
                      <strong>Excel Row {r.importSourceRow}</strong> ({r.name || 'Unnamed'}):{' '}
                      {r.errors.join('; ')}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] sticky top-0 border-b border-[#edf1f7] text-[#64748b] uppercase">
                  <tr>
                    <th className="py-2 px-3 whitespace-nowrap">Excel Row</th>
                    <th className="py-2 px-3">Machine ID</th>
                    <th className="py-2 px-3">Machine Name</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">SR No</th>
                    <th className="py-2 px-3">Model</th>
                    <th className="py-2 px-3">Make</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Serial No</th>
                    <th className="py-2 px-3">Year</th>
                    <th className="py-2 px-3">Install Date</th>
                    <th className="py-2 px-3">Max Load</th>
                    <th className="py-2 px-3">Approx Cost</th>
                    <th className="py-2 px-3">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {previewRows.map((r) => (
                    <tr
                      key={r.importSourceRow}
                      className={r.isValid ? 'bg-white' : 'bg-[#fff5f5]'}
                    >
                      <td className="py-2 px-3 font-bold text-[#64748b]">
                        {r.importSourceRow}
                      </td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        <input
                          type="text"
                          value={r.id}
                          onChange={(e) =>
                            setIdOverrides((prev) => ({
                              ...prev,
                              [r.importSourceRow]: e.target.value,
                            }))
                          }
                          placeholder="Enter ID"
                          className="w-24 h-7 px-2 bg-[#f8fafc] border border-[#d6deeb] rounded-lg font-bold text-[#0b57d0] focus:outline-none focus:border-[#0b57d0]"
                        />
                      </td>
                      <td className="py-2 px-3 font-semibold text-[#0f172a] whitespace-nowrap">
                        {r.name || '—'}
                      </td>
                      <td className="py-2 px-3">{r.category || '—'}</td>
                      <td className="py-2 px-3">{r.machineSrNo || '—'}</td>
                      <td className="py-2 px-3">{r.model || '—'}</td>
                      <td className="py-2 px-3">{r.make || '—'}</td>
                      <td className="py-2 px-3">{r.type || '—'}</td>
                      <td className="py-2 px-3">{r.serialNo || '—'}</td>
                      <td className="py-1.5 px-2 whitespace-nowrap">
                        {yearOverrides[r.importSourceRow] !== undefined ||
                        r.errors.some((e) => e.startsWith('Invalid year')) ? (
                          <input
                            type="text"
                            value={
                              yearOverrides[r.importSourceRow] !== undefined
                                ? yearOverrides[r.importSourceRow]
                                : r.yearOfManufacture
                            }
                            onChange={(e) =>
                              setYearOverrides((prev) => ({
                                ...prev,
                                [r.importSourceRow]: e.target.value,
                              }))
                            }
                            placeholder="YYYY"
                            title="Enter a valid 4-digit year (1950-2100) or clear to leave blank"
                            aria-label={`Year of manufacture for Excel Row ${r.importSourceRow}`}
                            className={`w-16 h-7 px-2 rounded-lg font-bold focus:outline-none border ${
                              r.errors.some((e) => e.startsWith('Invalid year'))
                                ? 'bg-[#fff5f5] border-red-300 text-[#b91c1c] focus:border-red-500'
                                : 'bg-[#f8fafc] border-[#d6deeb] text-[#0b57d0] focus:border-[#0b57d0]'
                            }`}
                          />
                        ) : (
                          <span className="px-1">{r.yearOfManufacture || '—'}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {r.installationDate || '—'}
                      </td>
                      <td className="py-2 px-3">{r.maxLoad || '—'}</td>
                      <td className="py-2 px-3">{r.approxCost || '—'}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {r.isValid ? (
                          <span className="text-[#15803d] font-bold">Valid</span>
                        ) : (
                          <span className="text-[#b91c1c] font-bold">
                            {r.errors.join('; ')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {workbook && previewRows.length === 0 && (
          <div className="p-4 rounded-xl bg-[#fff4e5] text-[#c2410c] font-semibold">
            No machine data rows detected in sheet &ldquo;{selectedSheet}&rdquo;.
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#f1f5f9]">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl border border-[#d6deeb] font-bold text-[#475569] hover:bg-[#f8fafc] transition-colors cursor-pointer"
          >
            {importResult?.success ? 'Close' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={!canConfirmImport}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0b57d0] hover:bg-[#0947ab] text-white font-bold shadow-[0_6px_16px_rgba(11,87,208,0.22)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {isImporting
                ? 'Importing...'
                : `Confirm Import (${previewRows.length - invalidCount} rows)`}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ExcelUploadModal;
