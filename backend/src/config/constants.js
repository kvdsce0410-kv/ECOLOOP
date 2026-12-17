const DEFAULT_WASTE_CATEGORIES = [
  {
    name: 'Plastic',
    slug: 'plastic',
    pointsPerKg: 40,
    carbonFactorPerKg: 1.5,
    recyclingInstructions:
      'Rinse bottles and containers to remove residue. Crush bottles and keep caps attached.',
    preparationTips: [
      'Check resin codes 1, 2, and 5',
      'Avoid greasy or food-soiled wrappers',
      'Dry thoroughly before bagging',
    ],
  },
  {
    name: 'Paper',
    slug: 'paper',
    pointsPerKg: 20,
    carbonFactorPerKg: 0.9,
    recyclingInstructions:
      'Flatten corrugated cardboard boxes and bundle dry paper separately from wet waste.',
    preparationTips: [
      'Remove plastic tape and staples when possible',
      'Keep paper completely dry',
      'Exclude wax-coated cups',
    ],
  },
  {
    name: 'Metal',
    slug: 'metal',
    pointsPerKg: 60,
    carbonFactorPerKg: 4.0,
    recyclingInstructions:
      'Rinse cans and flatten aluminum cans to save pickup volume. Handle sharp edges carefully.',
    preparationTips: [
      'Rinse food tins cleanly',
      'Separate aerosol cans only if empty',
      'Do not include pressurized cylinders',
    ],
  },
  {
    name: 'Glass',
    slug: 'glass',
    pointsPerKg: 25,
    carbonFactorPerKg: 0.3,
    recyclingInstructions:
      'Rinse jars and bottles, remove metal lids, and pack safely so glass does not shatter in transit.',
    preparationTips: [
      'Wrap cracked items in newspaper',
      'Exclude mirrors, ceramics, and lightbulbs',
      'Remove corks and metal caps',
    ],
  },
  {
    name: 'E-Waste',
    slug: 'e-waste',
    pointsPerKg: 100,
    carbonFactorPerKg: 2.5,
    recyclingInstructions:
      'Wipe personal data from storage devices and pack batteries safely with terminals taped.',
    preparationTips: [
      'Never crush lithium-ion batteries',
      'Bundle cables together',
      'Keep devices dry',
    ],
  },
  {
    name: 'Organic',
    slug: 'organic',
    pointsPerKg: 10,
    carbonFactorPerKg: 0.5,
    recyclingInstructions:
      'Store in a breathable or compostable liner without plastic, glass, or synthetic contaminants.',
    preparationTips: [
      'Drain excess liquids',
      'Exclude plastic tea bags or stickers',
      'Separate bulky garden twigs',
    ],
  },
];

const PICKUP_TIME_SLOTS = [
  '08:00-10:00',
  '10:00-12:00',
  '12:00-14:00',
  '14:00-16:00',
  '16:00-18:00',
];

const PICKUP_STATUS = {
  REQUESTED: 'Requested',
  ASSIGNED: 'Assigned',
  COLLECTED: 'Collected',
  RECYCLED: 'Recycled',
};

const VALID_STATUS_TRANSITIONS = {
  [PICKUP_STATUS.REQUESTED]: [PICKUP_STATUS.ASSIGNED],
  [PICKUP_STATUS.ASSIGNED]: [PICKUP_STATUS.COLLECTED],
  [PICKUP_STATUS.COLLECTED]: [PICKUP_STATUS.RECYCLED],
  [PICKUP_STATUS.RECYCLED]: [],
};

const CATEGORY_NAMES = DEFAULT_WASTE_CATEGORIES.map((c) => c.name);

module.exports = {
  DEFAULT_WASTE_CATEGORIES,
  PICKUP_TIME_SLOTS,
  PICKUP_STATUS,
  VALID_STATUS_TRANSITIONS,
  CATEGORY_NAMES,
};
