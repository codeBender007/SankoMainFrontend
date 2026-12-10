export const CHECKSHEET_META = {
  title: 'DAILY CHECK SHEET',
  docNo: 'STD/MNT/F04-01',
  revNo: '00',
  revDate: '18.11.2018',
  machineType: 'Injection Moulding Machine',
};

export const DAILY_CHECKSHEET_ITEMS = [
  {
    sNo: 1,
    checkpoint: 'Clean the machine and surrounding area',
    specification: 'Machine end',
    howToCheck: 'Visual',
    reactionPlan: 'any abnormality, inform to dept Heads',
  },
  {
    sNo: 2,
    checkpoint:
      'Check the emergency button, front gate, rear guard , purge shield, gate valve interlock condition',
    specification: 'Near machine HMI',
    howToCheck: 'Manual and Visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report.',
  },
  {
    sNo: 3,
    checkpoint: 'Check and ensure that hydraulic gate valve safety',
    specification: 'On machine HMI, During clamp close condition',
    howToCheck: 'Perform Clamp close operation, It should not be closed',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 4,
    checkpoint: 'Check and ensure the oil level in oil tank',
    specification: 'On oil level indicator on oil tank / More then 3/4 of the tank',
    howToCheck: 'Visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 5,
    checkpoint: 'Check the oil temperature of the tank it should be 20°c to 50°c.',
    specification: 'On the HMI of the machine/ Temp should be 45±5°C',
    howToCheck: 'Visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 6,
    checkpoint:
      'Checked the feed throat temperature of the machine it should be less than 60°C',
    specification: 'On the HMI of the machine/ Temp should be less then 60°C',
    howToCheck: 'Visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 7,
    checkpoint: 'Check no material accumulation on nozzle/ Barrel heater',
    specification: 'Injection unit',
    howToCheck: 'Visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 8,
    checkpoint: 'Check grease level and function of grease pump',
    specification: 'Lubrication tank/ More than 3/4 of the tank',
    howToCheck: 'Observe and visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 9,
    checkpoint: 'Check gear oil level and color also',
    specification: 'On the injection unit/ Colour should not be dark',
    howToCheck: 'Observe and visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 10,
    checkpoint: 'Check and ensure voltage between earthing and Neutral',
    specification: 'In Electrical panel/ Should be less than 1Vac',
    howToCheck: 'Check with multimeter',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 11,
    checkpoint: 'Check the visualizer indicator on the machine',
    specification:
      'On the oil tank unit/ All three lights red, Green, Yellow should be blink',
    howToCheck: 'Visual',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 12,
    checkpoint: 'Check and ensure the main input supply',
    specification: 'In Electrical panel/ Should be between 380 to 450 vac',
    howToCheck: 'Check with multimeter',
    reactionPlan: 'any abnormality, inform to maintenance dept, provide B/D report',
  },
  {
    sNo: 13,
    checkpoint:
      'Check the blower fan working condition, Clean the air filter of electrical cabinet',
    specification: 'In Electrical cabinet/ It should be free from dust',
    howToCheck: 'Visual / With Mild air pressure using electrical air blower',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 14,
    checkpoint: 'Check and clean air breather filter',
    specification: 'On the top of oil tank/ It should be free from dust',
    howToCheck: 'Visual / Manual',
    reactionPlan: 'Found blockage then replace with spare',
  },
  {
    sNo: 15,
    checkpoint:
      'Check for tightness of drive terminal, connector, contactor and relay and lose wiring of limit switch',
    specification: 'In the electrical cabinet / It should not be loose',
    howToCheck: 'Manual pull with hand loose then tight with screw drive',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 16,
    checkpoint: 'Check thermocouple and holder condition',
    specification: 'Injection unit / breakage and loosening not allowed',
    howToCheck: 'Visual',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 17,
    checkpoint: 'Check and tight injection piston nut',
    specification: 'Injection unit / it should not be loose',
    howToCheck: 'Visual / Manual',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 18,
    checkpoint: 'Check Nozzel tip radius',
    specification: 'Nozzel tip radius should be R20',
    howToCheck: 'With Radius gauge',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 19,
    checkpoint: 'Check the strain rods condition',
    specification: 'Clamp unit side/ scoring not allowed',
    howToCheck: 'Visual',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 20,
    checkpoint: 'Check the fuse block condition',
    specification: 'In the electrical cabinet/ It should be clean',
    howToCheck: 'Visual / Manual',
    reactionPlan: 'any abnormality, inform to maintenance dept/provide B/D report',
  },
  {
    sNo: 21,
    checkpoint: 'Check the heater band',
    specification: 'Injection unit /It should not be loose',
    howToCheck: 'Manually pull the wire of heater band',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 22,
    checkpoint: 'Clean Y type strainer of the machine',
    specification: 'Near heat exchanger',
    howToCheck: 'Manual',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 23,
    checkpoint: 'Check HRS Card condition',
    specification:
      'Check on HRS System check the current in each zone should not be more then 50Amp',
    howToCheck: 'With Multimeter',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 24,
    checkpoint: 'Check cable insulation condition',
    specification: 'In Injection unit/ Cable insulation should not be damaged',
    howToCheck: 'Visual / Manual',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 25,
    checkpoint: 'Check the Drive cooling fan working condition',
    specification: 'Check the on the machine drive',
    howToCheck:
      'If air are blow out from the drive then fan is in working condition(Visual/ Manual)',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 26,
    checkpoint: 'Check the nozzle centering of the machine',
    specification:
      'In the injection unit/ Centering should not be more than 1mm for all direction',
    howToCheck: 'With Vernier Callippus',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
  },
  {
    sNo: 27,
    checkpoint: 'Check the temperature inside the panel',
    specification:
      'In the electrical panel of the machine/ Temp is should not be more then 40°C',
    howToCheck: 'With the tempearture gun',
    reactionPlan: 'Any abnormality, inform to maintenance dept.',
    highlightRow: true,
  },
];

// Exact rows 1-27 for the Daily/Weekly/Monthly tracking grid (matching the uploaded screenshots)
export const CHECKSHEET_TRACKING_GROUPS = [
  {
    frequency: 'Daily',
    rows: [
      { sNo: 1, checkpoint: 'Clean the machine and surrounding area' },
      {
        sNo: 2,
        checkpoint:
          'Check the emergency button, front gate, rear guard , purge shield, gate valve interlock condition',
      },
      { sNo: 3, checkpoint: 'Check and ensure that hydraulic gate valve safety' },
      { sNo: 4, checkpoint: 'Check and ensure the oil level in oil tank' },
      {
        sNo: 5,
        checkpoint: 'Check the oil temperature of the tank it should be 20°c to 50°c.',
      },
      {
        sNo: 6,
        checkpoint:
          'Checked the feed throat temperature of the machine it should be less than 60°C',
      },
      { sNo: 7, checkpoint: 'Check no material accumulation on nozzle/ Barrel heater' },
      { sNo: 8, checkpoint: 'Check grease level and function of grease pump' },
      { sNo: 9, checkpoint: 'Check gear oil level and color also' },
      { sNo: 10, checkpoint: 'Check and ensure voltage between earthing and Neutral' },
      { sNo: 11, checkpoint: 'Check the visualizer indicator on the machine' },
      { sNo: 12, checkpoint: 'Check the visualizer indicator on the machine' },
      { sNo: 13, checkpoint: 'Check and ensure the main input supply' },
    ],
  },
  {
    frequency: 'Weekly',
    rows: [
      {
        sNo: 14,
        checkpoint:
          'Check the blower fan working condition, Clean the air filter of electrical cabinet',
      },
      { sNo: 15, checkpoint: 'Check and clean air breather filter' },
      {
        sNo: 16,
        checkpoint:
          'Check for tightness of drive terminal, connector, contactor and relay and lose wiring of limit switch',
      },
      { sNo: 17, checkpoint: 'Check thermocouple and holder condition' },
      { sNo: 18, checkpoint: 'Check and tight injection piston nut' },
      { sNo: 19, checkpoint: 'Check Nozzel tip radius' },
    ],
  },
  {
    frequency: 'Monthly',
    rows: [
      { sNo: 20, checkpoint: 'Check the strain rods condition' },
      { sNo: 21, checkpoint: 'Check the fuse block condition' },
      { sNo: 22, checkpoint: 'Check the heater band' },
      { sNo: 23, checkpoint: 'Clean Y type strainer of the machine' },
      { sNo: 24, checkpoint: 'Check HRS Card condition' },
      { sNo: 25, checkpoint: 'Check cable insulation condition' },
      { sNo: 26, checkpoint: 'Check the Drive cooling fan working condition' },
      { sNo: 27, checkpoint: 'Check the nozzle centering of the machine' },
    ],
  },
];

export const REVISION_HISTORY_ROWS = [
  {
    sNo: '01',
    description: 'Panel temp point added on the monthely basis',
    revisionNo: '01',
    revisionDate: '01.09.2026',
  },
  { sNo: '', description: '', revisionNo: '', revisionDate: '' },
  { sNo: '', description: '', revisionNo: '', revisionDate: '' },
  { sNo: '', description: '', revisionNo: '', revisionDate: '' },
];

export const OBSERVATION_ROW_NUMBERS = Array.from({ length: 10 }, (_, i) => i + 1);

export const CHECKSHEET_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export const getChecksheetDataForFrequency = (frequency) => {
  if (!frequency) {
    return {
      items: DAILY_CHECKSHEET_ITEMS,
      trackingGroups: CHECKSHEET_TRACKING_GROUPS,
    };
  }

  const normalizedFreq = String(frequency).trim().toLowerCase();
  const matchingGroups = CHECKSHEET_TRACKING_GROUPS.filter(
    (group) => group.frequency.toLowerCase() === normalizedFreq
  );
  const allowedSNos = new Set(
    matchingGroups.flatMap((group) => group.rows.map((row) => row.sNo))
  );

  return {
    items: DAILY_CHECKSHEET_ITEMS.filter((item) => allowedSNos.has(item.sNo)),
    trackingGroups: matchingGroups,
  };
};

export const getChecksheetTitleForFrequency = (frequency) => {
  if (frequency === 'Daily') return 'DAILY CHECK SHEET';
  if (frequency === 'Weekly') return 'WEEKLY CHECK SHEET';
  if (frequency === 'Monthly') return 'MONTHLY CHECK SHEET';
  return CHECKSHEET_META.title;
};
