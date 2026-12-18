const DEFAULT_WASTE_CATEGORIES = [
  {
    name: 'Plastic',
    slug: 'plastic',
    isRecyclable: true,
    pointsPerKg: 40,
    carbonFactorPerKg: 1.5,
    acknowledgement:
      'Great! We detected Plastic Waste in your image. Clean the container and place it in the designated dry waste segregation bin.',
    recyclingInstructions:
      'Clean the plastic container, remove unnecessary contents, and place sorted plastics in the designated dry waste bin.',
    disposalRecommendations:
      'Keep rigid bottles, jugs, and clean containers dry and loose in your sorted waste stream. Avoid mixing greasy bags or multi-layer pouches.',
    preparationTips: [
      'Check resin codes 1, 2, and 5',
      'Avoid greasy or food-soiled wrappers',
      'Dry thoroughly before bagging',
    ],
  },
  {
    name: 'Paper',
    slug: 'paper',
    isRecyclable: true,
    pointsPerKg: 20,
    carbonFactorPerKg: 0.9,
    acknowledgement:
      'Successfully identified Paper Waste! Keep it dry and separate it from wet waste before collection.',
    recyclingInstructions:
      'Flatten corrugated cardboard boxes and bundle clean, dry paper separately from wet or food-soiled waste.',
    disposalRecommendations:
      'Keep paper and cardboard away from liquids and food oil so fibers remain suitable for sorted waste processing.',
    preparationTips: [
      'Remove plastic tape and staples when possible',
      'Keep paper completely dry',
      'Exclude wax-coated cups',
    ],
  },
  {
    name: 'Metal',
    slug: 'metal',
    isRecyclable: true,
    pointsPerKg: 60,
    carbonFactorPerKg: 4.0,
    acknowledgement:
      'Metal Waste Detected! Separate metal containers cleanly and prepare them according to local waste segregation guidelines.',
    recyclingInstructions:
      'Rinse metal cans and flatten aluminum cans to save pickup volume. Handle any sharp lid edges carefully.',
    disposalRecommendations:
      'Place clean aluminum and steel cans with sorted dry waste. Keep pressurized cylinders or paint tins separate.',
    preparationTips: [
      'Rinse food tins cleanly',
      'Separate aerosol cans only if empty',
      'Do not include pressurized cylinders',
    ],
  },
  {
    name: 'Glass',
    slug: 'glass',
    isRecyclable: true,
    pointsPerKg: 25,
    carbonFactorPerKg: 0.3,
    acknowledgement:
      'Glass Waste Detected! Separate glass items carefully and follow your local glass waste disposal guidelines.',
    recyclingInstructions:
      'Rinse glass jars and bottles, remove metal or plastic lids, and pack safely so glass does not shatter in transit.',
    disposalRecommendations:
      'Keep food and beverage glass separate from ceramics, mirrors, or broken lightbulbs which melt at different temperatures.',
    preparationTips: [
      'Wrap cracked items in newspaper',
      'Exclude mirrors, ceramics, and lightbulbs',
      'Remove corks and metal caps',
    ],
  },
  {
    name: 'Organic',
    slug: 'organic',
    isRecyclable: true,
    pointsPerKg: 10,
    carbonFactorPerKg: 0.5,
    acknowledgement:
      'Organic Waste Detected! This waste can be used for composting. Keep it separate from non-biodegradable waste.',
    recyclingInstructions:
      'Store compostable food scraps and yard waste in a breathable or compostable liner without plastic, glass, or synthetic contaminants.',
    disposalRecommendations:
      'Route clean organic peelings, coffee grounds, and yard trimmings to composting or municipal wet-waste collection.',
    preparationTips: [
      'Drain excess liquids',
      'Exclude plastic tea bags or stickers',
      'Separate bulky garden twigs',
    ],
  },
  {
    name: 'Other',
    slug: 'other',
    isRecyclable: false,
    pointsPerKg: 5,
    carbonFactorPerKg: 0.2,
    acknowledgement:
      'We detected Other Waste. Please follow the appropriate local disposal guidelines.',
    recyclingInstructions:
      'Inspect the item for composite plastics, batteries, textiles, or special components before scheduling collection or municipal drop-off.',
    disposalRecommendations:
      'Do not place mixed, contaminated, electronic, or non-curbside materials into standard dry waste segregation bins without checking local facility rules.',
    preparationTips: [
      'Separate any clean sorted plastic, paper, glass, or metal parts if possible',
      'Keep batteries or small electronics out of general household bins',
      'Follow local municipal special-waste or drop-off guidelines',
    ],
  },
  {
    name: 'E-Waste',
    slug: 'e-waste',
    isRecyclable: true,
    pointsPerKg: 100,
    carbonFactorPerKg: 2.5,
    acknowledgement:
      'Electronic Waste Detected! Keep batteries and circuit boards dry and hand them over through certified e-waste collection.',
    recyclingInstructions:
      'Wipe personal data from storage devices and pack batteries safely with terminals taped before certified handover.',
    disposalRecommendations:
      'Route electronics and batteries strictly through authorized e-waste disposal centers — never place them in general trash.',
    preparationTips: [
      'Never crush lithium-ion batteries',
      'Bundle cables together',
      'Keep devices dry',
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
  ACCEPTED: 'Accepted',
  ASSIGNED: 'Assigned',
  ON_THE_WAY: 'On the Way',
  COLLECTED: 'Collected',
  COMPLETED: 'Completed',
  RECYCLED: 'Recycled',
  REJECTED: 'Rejected',
};

const VALID_STATUS_TRANSITIONS = {
  [PICKUP_STATUS.REQUESTED]: [
    PICKUP_STATUS.ACCEPTED,
    PICKUP_STATUS.ASSIGNED,
    PICKUP_STATUS.REJECTED,
  ],
  [PICKUP_STATUS.ACCEPTED]: [
    PICKUP_STATUS.ASSIGNED,
    PICKUP_STATUS.ON_THE_WAY,
    PICKUP_STATUS.COLLECTED,
    PICKUP_STATUS.COMPLETED,
    PICKUP_STATUS.REJECTED,
  ],
  [PICKUP_STATUS.ASSIGNED]: [
    PICKUP_STATUS.ACCEPTED,
    PICKUP_STATUS.ON_THE_WAY,
    PICKUP_STATUS.COLLECTED,
    PICKUP_STATUS.COMPLETED,
    PICKUP_STATUS.REJECTED,
  ],
  [PICKUP_STATUS.ON_THE_WAY]: [
    PICKUP_STATUS.COLLECTED,
    PICKUP_STATUS.COMPLETED,
    PICKUP_STATUS.REJECTED,
  ],
  [PICKUP_STATUS.COLLECTED]: [PICKUP_STATUS.COMPLETED, PICKUP_STATUS.RECYCLED],
  [PICKUP_STATUS.COMPLETED]: [PICKUP_STATUS.RECYCLED],
  [PICKUP_STATUS.RECYCLED]: [],
  [PICKUP_STATUS.REJECTED]: [],
};

const CATEGORY_NAMES = DEFAULT_WASTE_CATEGORIES.map((c) => c.name);
const SCANNER_CATEGORY_NAMES = ['Plastic', 'Paper', 'Glass', 'Metal', 'Organic', 'Other'];

module.exports = {
  DEFAULT_WASTE_CATEGORIES,
  PICKUP_TIME_SLOTS,
  PICKUP_STATUS,
  VALID_STATUS_TRANSITIONS,
  CATEGORY_NAMES,
  SCANNER_CATEGORY_NAMES,
};
