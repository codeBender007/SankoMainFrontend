import apiClient from '../../services/api';

export const MACHINES_STORAGE_KEY = 'sanko_gosei_machines_v5';

export const EQUIPMENT_TYPES = [
  'Injection Moulding Machine',
  'Twin Loader',
  'Hot Air Dryer',
  'Mold Temperature Controller',
  'Robot',
  'Grinder',
  'Utilities',
  'Assembly',
];
export const MACHINE_STATUSES = ['Running', 'Under Breakdown', 'Under Scheduled PM', 'Idle'];

// ---------------------------------------------------------------------------
// Master register column definitions (API-ready).
// Different equipment sections of the client workbook have different columns,
// so each category declares which register fields apply to it. To support a new
// category later, add its name to EQUIPMENT_TYPES and an entry to CATEGORY_FIELDS.
// ---------------------------------------------------------------------------
export const REGISTER_COLUMNS = [
  { key: 'name', label: 'Machine Name' },
  { key: 'category', label: 'Category' },
  { key: 'model', label: 'Model' },
  { key: 'make', label: 'Make' },
  { key: 'type', label: 'Type' },
  { key: 'serialNo', label: 'Serial No' },
  { key: 'yearOfManufacture', label: 'Year of Manufacture' },
  { key: 'installationDate', label: 'Installation Date' },
  { key: 'maxLoad', label: 'Max Connected Load' },
];

const ALL_REGISTER_KEYS = REGISTER_COLUMNS.map((c) => c.key);
const WITHOUT_CATEGORY = ALL_REGISTER_KEYS.filter((k) => k !== 'category');

export const CATEGORY_FIELDS = {
  'Injection Moulding Machine': ALL_REGISTER_KEYS,
  'Twin Loader': WITHOUT_CATEGORY,
  'Hot Air Dryer': WITHOUT_CATEGORY,
  'Mold Temperature Controller': WITHOUT_CATEGORY,
  Robot: WITHOUT_CATEGORY,
  Grinder: WITHOUT_CATEGORY,
  Utilities: WITHOUT_CATEGORY,
  Assembly: WITHOUT_CATEGORY,
};

// Register columns to show for a category tab ('All' = every column; N/A cells show a dash)
export const getRegisterColumns = (equipmentType = 'All') => {
  const keys = CATEGORY_FIELDS[equipmentType];
  return keys ? REGISTER_COLUMNS.filter((c) => keys.includes(c.key)) : REGISTER_COLUMNS;
};

// ---------------------------------------------------------------------------
// MOCK DATA ONLY. These are fictional placeholder values, not client records.
// Master register fields are kept separate from operational fields
// (status, load, uptime, runningHours, lastMaintenance, lastUpdated).
// IMM-01..IMM-12 keep their IDs/names because other modules reference them.
// ---------------------------------------------------------------------------
export const initialMachines = [];

export const normalizeMachine = (m) => {
  if (!m || typeof m !== 'object') return null;

  const id = m.MachineId ?? m.id ?? m.machineId ?? m.machine_id ?? m._id ?? '';
  return {
    ...m,
    id: String(id),
    sno: m.Sno ?? m.sno ?? null,
    name: m.MachineName ?? m.name ?? m.machineName ?? m.machine_name ?? '',
    equipmentType:
      m.MainMachine ??
      m.equipmentType ??
      m.equipment_type ??
      m.mainMachine ??
      m.main_machine ??
      m.mainMachineName ??
      m.main_machine_name ??
      '',
    category: m.Category ?? m.category ?? '',
    machineSrNo:
      m.MachineSrNo ??
      m.machineSrNo ??
      m.machine_sr_no ??
      m.srNo ??
      m.sr_no ??
      '',
    model: m.Model ?? m.model ?? '',
    make: m.Make ?? m.make ?? '',
    type: m.Type ?? m.type ?? '',
    serialNo: m.SerialNo ?? m.serialNo ?? m.serial_no ?? '',
    yearOfManufacture: String(
      m.YearOfManu ??
        m.yearOfManufacture ??
        m.year_of_manufacture ??
        m.year_of_manu ??
        m.yearOfManu ??
        ''
    ),
    installationDate:
      m.InstalLDate ?? m.installationDate ?? m.installation_date ?? '',
    maxLoad:
      m.MaxConnect ??
      m.maxLoad ??
      m.max_load ??
      m.maxConnectedLoad ??
      m.max_connected_load ??
      m.max_connect ??
      '',
    approxCost: m.ApproxCostInr ?? m.approxCost ?? m.approx_cost ?? '',
    line: m.line ?? '',
    status: m.status ?? 'Running',
    remarks: m.remarks ?? '',
    runningHours: m.runningHours ?? m.running_hours ?? '0 hrs',
    lastMaintenance: m.lastMaintenance ?? m.last_maintenance ?? '—',
    lastUpdated:
      m.UpdatedAt ??
      m.lastUpdated ??
      m.last_updated ??
      m.updatedAt ??
      m.updated_at ??
      '',
  };
};

export const machineProfiles = {
  'IMM-01': {
    id: 'IMM-01',
    name: 'Toshiba 180T Injection',
    line: 'Line A - Automotive',
    status: 'Running',
    runningHours: '1,420 hrs',
    cycleCounter: '148,920 shots',
    clampingForce: '180 Ton',
    screwDiameter: '45 mm',
    maxShotWeight: '310 g',
    motorRating: '37 kW Servo',
    cycleTime: '28.4 sec',
    oilTemp: '42.5 °C',
    availability: '96.4%',
    oee: '91.2%',
  },
  'IMM-02': {
    id: 'IMM-02',
    name: 'Sumitomo 220T High-Speed',
    line: 'Line A - Automotive',
    status: 'Under Scheduled PM',
    runningHours: '1,185 hrs',
    cycleCounter: '124,600 shots',
    clampingForce: '220 Ton',
    screwDiameter: '50 mm',
    maxShotWeight: '410 g',
    motorRating: '45 kW Electric',
    cycleTime: '24.0 sec',
    oilTemp: '38.0 °C',
    availability: '88.0%',
    oee: '85.5%',
  },
  'IMM-03': {
    id: 'IMM-03',
    name: 'Fanuc Roboshot 150T',
    line: 'Line A - Automotive',
    status: 'Running',
    runningHours: '1,640 hrs',
    cycleCounter: '192,400 shots',
    clampingForce: '150 Ton',
    screwDiameter: '40 mm',
    maxShotWeight: '240 g',
    motorRating: '30 kW All-Electric',
    cycleTime: '21.5 sec',
    oilTemp: '39.2 °C',
    availability: '97.8%',
    oee: '93.4%',
  },
  'IMM-04': {
    id: 'IMM-04',
    name: 'Toshiba 250T Servo',
    line: 'Line B - Interior Trim',
    status: 'Under Breakdown',
    runningHours: '980 hrs',
    cycleCounter: '94,110 shots',
    clampingForce: '250 Ton',
    screwDiameter: '55 mm',
    maxShotWeight: '540 g',
    motorRating: '48 kW Servo-Hydraulic',
    cycleTime: '32.0 sec',
    oilTemp: '46.8 °C',
    availability: '79.5%',
    oee: '76.8%',
  },
  'IMM-05': {
    id: 'IMM-05',
    name: 'Nissei 350T Precision',
    line: 'Line B - Interior Trim',
    status: 'Running',
    runningHours: '1,510 hrs',
    cycleCounter: '138,750 shots',
    clampingForce: '350 Ton',
    screwDiameter: '65 mm',
    maxShotWeight: '820 g',
    motorRating: '55 kW Hybrid',
    cycleTime: '35.2 sec',
    oilTemp: '41.0 °C',
    availability: '95.1%',
    oee: '90.0%',
  },
  'IMM-06': {
    id: 'IMM-06',
    name: 'JSW 450T Heavy Mold',
    line: 'Line C - Bumper Line',
    status: 'Running',
    runningHours: '1,890 hrs',
    cycleCounter: '165,300 shots',
    clampingForce: '450 Ton',
    screwDiameter: '75 mm',
    maxShotWeight: '1,250 g',
    motorRating: '75 kW Servo',
    cycleTime: '44.0 sec',
    oilTemp: '43.1 °C',
    availability: '94.8%',
    oee: '89.7%',
  },
  'IMM-07': {
    id: 'IMM-07',
    name: 'Engel 300T Duo',
    line: 'Line C - Bumper Line',
    status: 'Idle',
    runningHours: '760 hrs',
    cycleCounter: '72,400 shots',
    clampingForce: '300 Ton',
    screwDiameter: '60 mm',
    maxShotWeight: '700 g',
    motorRating: '52 kW Servo',
    cycleTime: '36.0 sec',
    oilTemp: '35.0 °C',
    availability: '84.2%',
    oee: '82.0%',
  },
  'IMM-08': {
    id: 'IMM-08',
    name: 'Sumitomo 180T Electric',
    line: 'Line D - Precision Gear',
    status: 'Under Breakdown',
    runningHours: '1,120 hrs',
    cycleCounter: '115,800 shots',
    clampingForce: '180 Ton',
    screwDiameter: '45 mm',
    maxShotWeight: '300 g',
    motorRating: '37 kW Electric',
    cycleTime: '23.0 sec',
    oilTemp: '44.0 °C',
    availability: '81.0%',
    oee: '78.4%',
  },
  'IMM-09': {
    id: 'IMM-09',
    cycleCounter: '98,300 shots',
    clampingForce: '100 Ton',
    screwDiameter: '32 mm',
    maxShotWeight: '150 g',
    motorRating: '22 kW All-Electric',
    cycleTime: '18.5 sec',
    oilTemp: '37.5 °C',
    availability: '90.3%',
    oee: '86.1%',
  },
  'IMM-10': {
    id: 'IMM-10',
    cycleCounter: '176,900 shots',
    clampingForce: '350 Ton',
    screwDiameter: '65 mm',
    maxShotWeight: '800 g',
    motorRating: '55 kW Hydraulic',
    cycleTime: '38.0 sec',
    oilTemp: '45.2 °C',
    availability: '93.6%',
    oee: '88.3%',
  },
  'IMM-11': {
    id: 'IMM-11',
    cycleCounter: '121,500 shots',
    clampingForce: '280 Ton',
    screwDiameter: '58 mm',
    maxShotWeight: '620 g',
    motorRating: '50 kW Hybrid',
    cycleTime: '31.0 sec',
    oilTemp: '40.4 °C',
    availability: '92.7%',
    oee: '88.0%',
  },
  'IMM-12': {
    id: 'IMM-12',
    cycleCounter: '66,200 shots',
    clampingForce: '500 Ton',
    screwDiameter: '80 mm',
    maxShotWeight: '1,500 g',
    motorRating: '90 kW Servo',
    cycleTime: '48.0 sec',
    oilTemp: '34.8 °C',
    availability: '81.5%',
    oee: '79.0%',
  },
};

// Type-specific specification fields shown on Machine Details for non-injection equipment
export const auxiliarySpecs = {
  'Twin Loader': [
    ['Loader Type', 'Twin hopper vacuum loader'],
    ['Conveying Capacity', '350 kg/hr'],
    ['Motor Rating', 'Vacuum blower motor'],
    ['Hopper Capacity', '7 L x 2'],
    ['Control', 'Microprocessor timer'],
  ],
  'Hot Air Dryer': [
    ['Dryer Type', 'Hopper hot air dryer'],
    ['Hopper Capacity', '50 – 600 kg'],
    ['Drying Temp Range', '60 – 180 °C'],
    ['Heater / Blower', 'Electric heater + centrifugal blower'],
    ['Control', 'PID temperature controller'],
  ],
};

export const machineMaintenanceHistory = [
  {
    id: 'MH-101',
    date: '12 Nov 2026',
    type: 'Monthly PM',
    description: 'Replaced hydraulic return line filter element & calibrated clamping pressure.',
    technician: 'Karan Mehta',
    status: 'Completed',
  },
  {
    id: 'MH-102',
    date: '04 Nov 2026',
    type: 'Weekly PM',
    description: 'Inspected toggle pins, automatic grease lubrication check & safety door interlocks.',
    technician: 'Deepak Patel',
    status: 'Completed',
  },
  {
    id: 'MH-103',
    date: '25 Oct 2026',
    type: 'Cycle-based PM',
    description: 'Completed 100,000-shot barrel heater band resistance & thermocouple verification.',
    technician: 'Rohan Sharma',
    status: 'Completed',
  },
  {
    id: 'MH-104',
    date: '14 Oct 2026',
    type: 'Corrective Repair',
    description: 'Replaced worn nozzle heater band and cleaned mold platen cooling channels.',
    technician: 'Suresh Nair',
    status: 'Completed',
  },
];

export const machineRecentBreakdowns = [
  {
    id: 'BD-2026-041',
    date: '20 Nov 2026, 10:15 AM',
    category: 'Hydraulic Pressure Drop',
    downtime: '2h 20m',
    technician: 'Suresh Nair',
    status: 'Under Repair',
  },
  {
    id: 'BD-2026-033',
    date: '08 Nov 2026, 02:15 PM',
    category: 'Heater Zone-2 Sensor Alarm',
    downtime: '1h 10m',
    technician: 'Vikram Singh',
    status: 'Resolved',
  },
  {
    id: 'BD-2026-024',
    date: '29 Oct 2026, 11:05 AM',
    category: 'Ejector Limit Switch Fault',
    downtime: '45m',
    technician: 'Amit Verma',
    status: 'Resolved',
  },
];

const toNullIfBlank = (val) => {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed === '' ? null : trimmed;
};

const toIntOrNull = (val) => {
  const cleaned = toNullIfBlank(val);
  if (cleaned === null) return null;
  const num = Number(cleaned);
  return Number.isInteger(num) ? num : null;
};

const toFloatOrNull = (val) => {
  const cleaned = toNullIfBlank(val);
  if (cleaned === null) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
};

const buildMachinePayload = (payload = {}) => ({
  MainMachine: toNullIfBlank(payload.MainMachine ?? payload.equipmentType),
  Sno: toIntOrNull(payload.Sno ?? payload.sno),
  MachineName: toNullIfBlank(payload.MachineName ?? payload.name) || '',
  Category: toNullIfBlank(payload.Category ?? payload.category),
  MachineSrNo: toNullIfBlank(payload.MachineSrNo ?? payload.machineSrNo),
  Model: toNullIfBlank(payload.Model ?? payload.model),
  Make: toNullIfBlank(payload.Make ?? payload.make),
  Type: toNullIfBlank(payload.Type ?? payload.type),
  SerialNo: toNullIfBlank(payload.SerialNo ?? payload.serialNo),
  YearOfManu: toIntOrNull(payload.YearOfManu ?? payload.yearOfManufacture),
  InstalLDate: toNullIfBlank(payload.InstalLDate ?? payload.installationDate),
  MaxConnect: toNullIfBlank(payload.MaxConnect ?? payload.maxLoad),
  ApproxCostInr: toFloatOrNull(payload.ApproxCostInr ?? payload.approxCost),
});

// Backend API methods for Machine Master (/api/machines)
export const machineService = {
  async fetchMachines(params = {}) {
    const query = new URLSearchParams();
    const normalizedParams = { ...params };
    if (
      normalizedParams.limit !== undefined &&
      normalizedParams.page_size === undefined
    ) {
      normalizedParams.page_size = normalizedParams.limit;
      delete normalizedParams.limit;
    }

    Object.entries(normalizedParams).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        query.set(key, String(val).trim());
      }
    });

    const qs = query.toString();
    const res = await apiClient.get(`/api/machines${qs ? `?${qs}` : ''}`);
    const rawMachines = Array.isArray(res)
      ? res
      : Array.isArray(res?.machines)
        ? res.machines
        : Array.isArray(res?.items)
          ? res.items
          : Array.isArray(res?.data)
            ? res.data
            : [];

    return {
      machines: rawMachines.map(normalizeMachine).filter(Boolean),
      pagination: res?.pagination || {
        total: res?.total ?? rawMachines.length,
        page: res?.page ?? 1,
        page_size: res?.page_size ?? rawMachines.length,
        total_pages: res?.total_pages ?? 1,
      },
      filters: {
        main_machines: Array.isArray(res?.filters?.main_machines)
          ? res.filters.main_machines
          : [],
        categories: Array.isArray(res?.filters?.categories)
          ? res.filters.categories
          : [],
        makes: Array.isArray(res?.filters?.makes) ? res.filters.makes : [],
      },
    };
  },

  async fetchMachineById(id) {
    const res = await apiClient.get(`/api/machines/${encodeURIComponent(id)}`);
    const raw = res?.machine ?? res?.data ?? res;
    return normalizeMachine(raw);
  },

  async createMachine(payload) {
    const res = await apiClient.post('/api/machines', buildMachinePayload(payload));
    const raw = res?.machine ?? res?.data ?? res;
    return normalizeMachine(raw);
  },

  async updateMachine(id, payload) {
    const res = await apiClient.put(
      `/api/machines/${encodeURIComponent(id)}`,
      buildMachinePayload(payload)
    );
    const raw = res?.machine ?? res?.data ?? res;
    return normalizeMachine(raw);
  },

  async updateMachineStatus(id, status) {
    const res = await apiClient.patch(
      `/api/machines/${encodeURIComponent(id)}/status`,
      { status }
    );
    const raw = res?.machine ?? res?.data ?? res;
    return normalizeMachine(raw);
  },

  async deactivateMachine(id) {
    const res = await apiClient.delete(`/api/machines/${encodeURIComponent(id)}`);
    const raw = res?.machine ?? res?.data ?? null;
    return raw ? normalizeMachine(raw) : { id };
  },

  async uploadMachinesExcel(file, { sheetName, duplicateMode } = {}) {
    const query = new URLSearchParams();
    if (sheetName && String(sheetName).trim()) {
      query.set('sheet_name', String(sheetName).trim());
    }
    if (duplicateMode && String(duplicateMode).trim()) {
      query.set('duplicate_mode', String(duplicateMode).trim());
    }
    const qs = query.toString();
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post(
      `/api/machines/upload-excel${qs ? `?${qs}` : ''}`,
      formData
    );
  },

  async bulkDeleteMachines(machineIds = []) {
    return apiClient.post('/api/machines/bulk-delete', {
      machine_ids: machineIds.map((id) => Number(id) || id),
    });
  },

  async importMachines({ sheetName, rows }) {
    return apiClient.post('/api/machines/import', { sheetName, rows });
  },

  getAll() {
    return [];
  },

  saveAll() {},

  getProfileById(id) {
    return machineProfiles[id] || machineProfiles['IMM-01'];
  },

  getAllProfiles() {
    return machineProfiles;
  },
};

