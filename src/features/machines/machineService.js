import { loadFromStorage, saveToStorage } from '../../utils/storage';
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
export const initialMachines = [
  // ---- Injection Moulding Machines ----
  { id: 'IMM-01', name: 'Toshiba 180T Injection', equipmentType: 'Injection Moulding Machine', category: 'A', model: 'TS-180E', make: 'Toshiba', type: 'Electrical', serialNo: 'SN-24-10051', yearOfManufacture: '2019', installationDate: '14 Mar 2019', maxLoad: '120 A', line: 'Line A - Automotive', status: 'Running', load: '86%', uptime: '96.4%', runningHours: '1,420 hrs', lastMaintenance: '12 Nov 2026', lastUpdated: '03 Dec 2026, 02:20 PM' },
  { id: 'IMM-02', name: 'Sumitomo 220T High-Speed', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'SX-220H', make: 'Sumitomo', type: 'Servo', serialNo: 'SN-24-10118', yearOfManufacture: '2018', installationDate: '02 Aug 2018', maxLoad: '160 A', line: 'Line A - Automotive', status: 'Under Scheduled PM', load: '0%', uptime: '88.0%', runningHours: '1,185 hrs', lastMaintenance: '20 Oct 2026', lastUpdated: '03 Dec 2026, 09:30 AM' },
  { id: 'IMM-03', name: 'Fanuc Roboshot 150T', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'RS-150i', make: 'Fanuc', type: 'All Electrical', serialNo: 'SN-24-10234', yearOfManufacture: '2021', installationDate: '18 Jun 2021', maxLoad: '95 A', line: 'Line A - Automotive', status: 'Running', load: '91%', uptime: '97.8%', runningHours: '1,640 hrs', lastMaintenance: '15 Nov 2026', lastUpdated: '03 Dec 2026, 02:24 PM' },
  { id: 'IMM-04', name: 'Toshiba 250T Servo', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'TS-250S', make: 'Toshiba', type: 'Servo', serialNo: 'SN-24-10377', yearOfManufacture: '2017', installationDate: '21 Sep 2017', maxLoad: '210 A', line: 'Line B - Interior Trim', status: 'Under Breakdown', load: '0%', uptime: '79.5%', runningHours: '980 hrs', lastMaintenance: '05 Nov 2026', lastUpdated: '03 Dec 2026, 01:45 PM' },
  { id: 'IMM-05', name: 'Nissei 350T Precision', equipmentType: 'Injection Moulding Machine', category: 'C', model: 'NP-350P', make: 'Nissei', type: 'Servo', serialNo: 'SN-24-10452', yearOfManufacture: '2018', installationDate: '09 Nov 2018', maxLoad: '240 A', line: 'Line B - Interior Trim', status: 'Running', load: '78%', uptime: '95.1%', runningHours: '1,510 hrs', lastMaintenance: '10 Nov 2026', lastUpdated: '03 Dec 2026, 02:21 PM' },
  { id: 'IMM-06', name: 'JSW 450T Heavy Mold', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'JH-450M', make: 'JSW', type: 'Servo', serialNo: 'SN-24-10589', yearOfManufacture: '2018', installationDate: '27 Oct 2018', maxLoad: '310 A', line: 'Line C - Bumper Line', status: 'Running', load: '83%', uptime: '94.8%', runningHours: '1,890 hrs', lastMaintenance: '08 Nov 2026', lastUpdated: '03 Dec 2026, 02:23 PM' },
  { id: 'IMM-07', name: 'Engel 300T Duo', equipmentType: 'Injection Moulding Machine', category: 'C', model: 'ED-300D', make: 'Engel', type: 'Servo', serialNo: 'SN-24-10663', yearOfManufacture: '2019', installationDate: '11 Dec 2019', maxLoad: '180 A', line: 'Line C - Bumper Line', status: 'Idle', load: '12%', uptime: '84.2%', runningHours: '760 hrs', lastMaintenance: '18 Nov 2026', lastUpdated: '03 Dec 2026, 12:10 PM' },
  { id: 'IMM-08', name: 'Sumitomo 180T Electric', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'SX-180E', make: 'Sumitomo', type: 'Servo', serialNo: 'SN-24-10741', yearOfManufacture: '2018', installationDate: '05 Oct 2018', maxLoad: '110 A', line: 'Line D - Precision Gear', status: 'Running', load: '72%', uptime: '91.0%', runningHours: '1,120 hrs', lastMaintenance: '02 Nov 2026', lastUpdated: '03 Dec 2026, 02:22 PM' },
  { id: 'IMM-09', name: 'Fanuc Roboshot 100T', equipmentType: 'Injection Moulding Machine', category: 'A', model: 'RS-100i', make: 'Fanuc', type: 'All Electrical', serialNo: 'SN-24-10826', yearOfManufacture: '2020', installationDate: '16 Jan 2020', maxLoad: '70 A', line: 'Line D - Precision Gear', status: 'Under Scheduled PM', load: '0%', uptime: '90.3%', runningHours: '1,340 hrs', lastMaintenance: '22 Oct 2026', lastUpdated: '03 Dec 2026, 10:05 AM' },
  { id: 'IMM-10', name: 'Toshiba 350T Hydraulic', equipmentType: 'Injection Moulding Machine', category: 'C', model: 'TH-350H', make: 'Toshiba', type: 'Hydraulic', serialNo: 'SN-24-10914', yearOfManufacture: '2014', installationDate: '23 Feb 2016', maxLoad: '260 A', line: 'Line D - Precision Gear', status: 'Running', load: '88%', uptime: '93.6%', runningHours: '1,725 hrs', lastMaintenance: '14 Nov 2026', lastUpdated: '03 Dec 2026, 02:19 PM' },
  { id: 'IMM-11', name: 'Nissei 280T Hybrid', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'NP-280Y', make: 'Nissei', type: 'Hybrid', serialNo: 'SN-24-11003', yearOfManufacture: '2020', installationDate: '30 Mar 2020', maxLoad: '190 A', line: 'Line B - Interior Trim', status: 'Running', load: '80%', uptime: '92.7%', runningHours: '1,490 hrs', lastMaintenance: '11 Nov 2026', lastUpdated: '03 Dec 2026, 02:18 PM' },
  { id: 'IMM-12', name: 'Engel 500T Victory', equipmentType: 'Injection Moulding Machine', category: 'B', model: 'EV-500V', make: 'Engel', type: 'Servo', serialNo: 'SN-24-11087', yearOfManufacture: '2020', installationDate: '19 Jul 2020', maxLoad: '340 A', line: 'Line C - Bumper Line', status: 'Idle', load: '8%', uptime: '81.5%', runningHours: '640 hrs', lastMaintenance: '16 Nov 2026', lastUpdated: '03 Dec 2026, 11:40 AM' },
  // ---- Twin Loaders ----
  { id: 'TL-01', name: 'Twin Loader 01', equipmentType: 'Twin Loader', category: '', model: 'TLX-200', make: 'Veloce', type: 'Electrical', serialNo: 'TL-SN-4101', yearOfManufacture: '2019', installationDate: '08 Apr 2019', maxLoad: '2.4 KW', line: 'Line A - Automotive', status: 'Running', load: '64%', uptime: '97.2%', runningHours: '2,010 hrs', lastMaintenance: '10 Nov 2026', lastUpdated: '03 Dec 2026, 02:20 PM' },
  { id: 'TL-02', name: 'Twin Loader 02', equipmentType: 'Twin Loader', category: '', model: 'TLX-200', make: 'Veloce', type: 'Electrical', serialNo: 'TL-SN-4102', yearOfManufacture: '2019', installationDate: '08 Apr 2019', maxLoad: '2.4 KW', line: 'Line A - Automotive', status: 'Idle', load: '5%', uptime: '90.1%', runningHours: '1,880 hrs', lastMaintenance: '10 Nov 2026', lastUpdated: '03 Dec 2026, 12:30 PM' },
  { id: 'TL-03', name: 'Twin Loader 03', equipmentType: 'Twin Loader', category: '', model: 'TLM-150', make: 'Marutek', type: 'Electrical', serialNo: 'TL-SN-5207', yearOfManufacture: '2018', installationDate: '19 Jul 2018', maxLoad: '2.1 KW', line: 'Line B - Interior Trim', status: 'Running', load: '58%', uptime: '95.8%', runningHours: '2,240 hrs', lastMaintenance: '04 Nov 2026', lastUpdated: '03 Dec 2026, 02:21 PM' },
  { id: 'TL-04', name: 'Twin Loader 04', equipmentType: 'Twin Loader', category: '', model: 'TLM-150', make: 'Marutek', type: 'Electrical', serialNo: 'TL-SN-5208', yearOfManufacture: '2018', installationDate: '19 Jul 2018', maxLoad: '2.1 KW', line: 'Line B - Interior Trim', status: 'Under Breakdown', load: '0%', uptime: '82.4%', runningHours: '2,105 hrs', lastMaintenance: '28 Oct 2026', lastUpdated: '03 Dec 2026, 11:15 AM' },
  { id: 'TL-05', name: 'Twin Loader 05', equipmentType: 'Twin Loader', category: '', model: 'TLK-90', make: 'Kasai', type: 'Electrical', serialNo: 'TL-SN-6310', yearOfManufacture: '2017', installationDate: '13 Feb 2018', maxLoad: '1.4 KW', line: 'Line C - Bumper Line', status: 'Running', load: '61%', uptime: '96.0%', runningHours: '1,960 hrs', lastMaintenance: '12 Nov 2026', lastUpdated: '03 Dec 2026, 02:22 PM' },
  { id: 'TL-06', name: 'Twin Loader 06', equipmentType: 'Twin Loader', category: '', model: 'TLX-300', make: 'Veloce', type: 'Electrical', serialNo: 'TL-SN-7415', yearOfManufacture: '2022', installationDate: '26 Sep 2022', maxLoad: '2.8 KW', line: 'Line D - Precision Gear', status: 'Under Scheduled PM', load: '0%', uptime: '93.5%', runningHours: '1,120 hrs', lastMaintenance: '25 Oct 2026', lastUpdated: '03 Dec 2026, 09:50 AM' },
  // ---- Hot Air Dryers ----
  { id: 'HAD-01', name: 'Hopper Air Dryer 01', equipmentType: 'Hot Air Dryer', category: '', model: 'HD-300', make: 'Aeroheat', type: 'Electrical', serialNo: 'HD-SN-8801', yearOfManufacture: '2019', installationDate: '15 May 2019', maxLoad: '5.5 KW', line: 'Line A - Automotive', status: 'Running', load: '74%', uptime: '98.1%', runningHours: '3,420 hrs', lastMaintenance: '09 Nov 2026', lastUpdated: '03 Dec 2026, 02:20 PM' },
  { id: 'HAD-02', name: 'Hopper Air Dryer 02', equipmentType: 'Hot Air Dryer', category: '', model: 'HD-400', make: 'Aeroheat', type: 'Electrical', serialNo: 'HD-SN-8802', yearOfManufacture: '2019', installationDate: '15 May 2019', maxLoad: '6.6 KW', line: 'Line A - Automotive', status: 'Running', load: '69%', uptime: '97.4%', runningHours: '3,310 hrs', lastMaintenance: '09 Nov 2026', lastUpdated: '03 Dec 2026, 02:19 PM' },
  { id: 'HAD-03', name: 'Hopper Air Dryer 03', equipmentType: 'Hot Air Dryer', category: '', model: 'DL-600', make: 'Thermodry', type: 'Electrical', serialNo: 'HD-SN-9120', yearOfManufacture: '2018', installationDate: '03 Aug 2018', maxLoad: '5.8 KW', line: 'Line B - Interior Trim', status: 'Idle', load: '10%', uptime: '91.2%', runningHours: '3,050 hrs', lastMaintenance: '02 Nov 2026', lastUpdated: '03 Dec 2026, 12:45 PM' },
  { id: 'HAD-04', name: 'Hopper Air Dryer 04', equipmentType: 'Hot Air Dryer', category: '', model: 'DL-900', make: 'Thermodry', type: 'Electrical', serialNo: 'HD-SN-9121', yearOfManufacture: '2018', installationDate: '03 Aug 2018', maxLoad: '7.2 KW', line: 'Line B - Interior Trim', status: 'Under Scheduled PM', load: '0%', uptime: '92.9%', runningHours: '2,980 hrs', lastMaintenance: '27 Oct 2026', lastUpdated: '03 Dec 2026, 10:20 AM' },
  { id: 'HAD-05', name: 'Hopper Air Dryer 05', equipmentType: 'Hot Air Dryer', category: '', model: 'DH-450', make: 'Kasai', type: 'Electrical', serialNo: 'HD-SN-1033', yearOfManufacture: '2017', installationDate: '29 Nov 2017', maxLoad: '8.8 KW', line: 'Line C - Bumper Line', status: 'Running', load: '81%', uptime: '96.6%', runningHours: '3,160 hrs', lastMaintenance: '13 Nov 2026', lastUpdated: '03 Dec 2026, 02:23 PM' },
  { id: 'HAD-06', name: 'Hopper Air Dryer 06', equipmentType: 'Hot Air Dryer', category: '', model: 'DM-50', make: 'Kasai', type: 'Electrical', serialNo: 'HD-SN-1034', yearOfManufacture: '2021', installationDate: '07 Jun 2021', maxLoad: '9.5 KW', line: 'Line D - Precision Gear', status: 'Under Breakdown', load: '0%', uptime: '85.7%', runningHours: '2,870 hrs', lastMaintenance: '30 Oct 2026', lastUpdated: '03 Dec 2026, 01:10 PM' },
];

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

// Backend API methods for Machine Master (/api/machines)
export const machineService = {
  async fetchMachines(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        query.set(key, String(val).trim());
      }
    });
    const qs = query.toString();
    const res = await apiClient.get(`/api/machines${qs ? `?${qs}` : ''}`);
    return {
      machines: Array.isArray(res?.machines) ? res.machines : [],
      pagination: res?.pagination || null,
    };
  },

  async fetchMachineById(id) {
    const res = await apiClient.get(`/api/machines/${encodeURIComponent(id)}`);
    return res?.machine || null;
  },

  async createMachine(payload) {
    const res = await apiClient.post('/api/machines', payload);
    return res?.machine || null;
  },

  async updateMachine(id, payload) {
    const res = await apiClient.put(`/api/machines/${encodeURIComponent(id)}`, payload);
    return res?.machine || null;
  },

  async updateMachineStatus(id, status) {
    const res = await apiClient.patch(
      `/api/machines/${encodeURIComponent(id)}/status`,
      { status }
    );
    return res?.machine || null;
  },

  async deactivateMachine(id) {
    const res = await apiClient.delete(`/api/machines/${encodeURIComponent(id)}`);
    return res?.machine || null;
  },

  async importMachines({ sheetName, rows }) {
    const res = await apiClient.post('/api/machines/import', { sheetName, rows });
    return res;
  },

  // Legacy helper kept for non-API fallback references
  getAll() {
    return loadFromStorage(MACHINES_STORAGE_KEY, initialMachines);
  },

  saveAll(machines) {
    saveToStorage(MACHINES_STORAGE_KEY, machines);
  },

  getProfileById(id) {
    return machineProfiles[id] || machineProfiles['IMM-01'];
  },

  getAllProfiles() {
    return machineProfiles;
  },
};

