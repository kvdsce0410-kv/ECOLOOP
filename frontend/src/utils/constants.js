export const WASTE_CATEGORIES = [
  {
    name: 'Plastic',
    pointsPerKg: 40,
    carbonFactorPerKg: 1.5,
    isRecyclable: true,
    color: '#10b981',
    bgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'PET bottles, HDPE containers, clean packaging films, and rigid household plastics.',
    acknowledgement:
      'Great! We detected Plastic Waste in your image. Keep the container clean and place it in the designated dry waste segregation bin.',
    instructions:
      'Clean the plastic container, remove unnecessary contents, and place sorted plastics in the designated dry waste bin.',
    disposalRecommendations:
      'Keep rigid bottles, jugs, and clean containers dry and loose in your sorted waste stream. Avoid mixing greasy bags or multi-layer pouches.',
    tips: ['Check resin codes 1, 2, and 5', 'Avoid greasy or food-soiled wrappers', 'Dry thoroughly before bagging'],
  },
  {
    name: 'Paper',
    pointsPerKg: 20,
    carbonFactorPerKg: 0.9,
    isRecyclable: true,
    color: '#0ea5e9',
    bgClass: 'bg-sky-50 text-sky-700 border-sky-200',
    description: 'Cardboard boxes, office paper, newspapers, magazines, and clean paperboard.',
    acknowledgement:
      'Successfully identified Paper Waste! Keep it dry and separate it from wet waste before collection.',
    instructions:
      'Flatten corrugated cardboard boxes and bundle clean, dry paper separately from wet or food-soiled waste.',
    disposalRecommendations:
      'Keep paper and cardboard away from liquids and food oil so fibers remain suitable for sorted waste processing.',
    tips: ['Remove plastic tape and staples when possible', 'Keep paper completely dry', 'Exclude wax-coated cups'],
  },
  {
    name: 'Metal',
    pointsPerKg: 60,
    carbonFactorPerKg: 4.0,
    isRecyclable: true,
    color: '#6366f1',
    bgClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    description: 'Aluminum beverage cans, tin food cans, clean foil, and household metal scrap.',
    acknowledgement:
      'Metal Waste Detected! Separate metal containers cleanly and prepare them according to local waste segregation guidelines.',
    instructions:
      'Rinse metal cans and flatten aluminum cans to save pickup volume. Handle any sharp lid edges carefully.',
    disposalRecommendations:
      'Place clean aluminum and steel cans with sorted dry waste. Keep pressurized cylinders or paint tins separate.',
    tips: ['Separate aerosol cans only if completely empty', 'Rinse food tins cleanly', 'Do not mix pressurized cylinders'],
  },
  {
    name: 'Glass',
    pointsPerKg: 25,
    carbonFactorPerKg: 0.3,
    isRecyclable: true,
    color: '#14b8a6',
    bgClass: 'bg-teal-50 text-teal-700 border-teal-200',
    description: 'Clear, green, and amber glass bottles and jars.',
    acknowledgement:
      'Glass Waste Detected! Separate glass items carefully and follow your local glass waste disposal guidelines.',
    instructions:
      'Rinse glass jars and bottles, remove metal or plastic lids, and pack safely so glass does not shatter in transit.',
    disposalRecommendations:
      'Keep food and beverage glass separate from ceramics, mirrors, or broken lightbulbs which melt at different temperatures.',
    tips: ['Wrap cracked items in newspaper', 'Exclude mirrors, ceramics, and lightbulbs', 'Remove corks and metal caps'],
  },
  {
    name: 'Organic',
    pointsPerKg: 10,
    carbonFactorPerKg: 0.5,
    isRecyclable: true,
    color: '#84cc16',
    bgClass: 'bg-lime-50 text-lime-700 border-lime-200',
    description: 'Fruit and vegetable scraps, coffee grounds, garden trimmings, and yard compostables.',
    acknowledgement:
      'Organic Waste Detected! This waste can be used for composting. Keep it separate from non-biodegradable waste.',
    instructions:
      'Store compostable food scraps and yard waste in a breathable or compostable liner without plastic, glass, or synthetic contaminants.',
    disposalRecommendations:
      'Route clean organic peelings, coffee grounds, and yard trimmings to composting or municipal wet-waste collection.',
    tips: ['Drain excess liquids', 'Exclude plastic tea bags or stickers', 'Separate garden twigs if bulky'],
  },
  {
    name: 'Other',
    pointsPerKg: 5,
    carbonFactorPerKg: 0.2,
    isRecyclable: false,
    color: '#64748b',
    bgClass: 'bg-slate-100 text-slate-700 border-slate-300',
    description: 'Mixed composites, textiles, ceramics, footwear, or specialty household items.',
    acknowledgement:
      'We detected Other Waste. Please follow the appropriate local disposal guidelines.',
    instructions:
      'Inspect the item for composite plastics, batteries, textiles, or special components before scheduling collection or municipal drop-off.',
    disposalRecommendations:
      'Do not place mixed, contaminated, electronic, or non-curbside materials into standard dry waste segregation bins without checking local facility rules.',
    tips: [
      'Separate clean plastic, paper, glass, or metal parts if possible',
      'Keep batteries or small electronics out of general trash',
      'Follow local municipal special-waste drop-off guidelines',
    ],
  },
  {
    name: 'E-Waste',
    pointsPerKg: 100,
    carbonFactorPerKg: 2.5,
    isRecyclable: true,
    color: '#f59e0b',
    bgClass: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Old smartphones, chargers, circuit boards, cables, keyboards, and small appliances.',
    acknowledgement:
      'Electronic Waste Detected! Keep batteries and circuit boards dry and hand them over through certified e-waste collection.',
    instructions:
      'Wipe personal data from storage devices and pack batteries safely with terminals taped before certified handover.',
    disposalRecommendations:
      'Route electronics and batteries strictly through authorized e-waste disposal centers — never place them in general trash.',
    tips: ['Never crush lithium-ion batteries', 'Bundle cables together', 'Keep devices dry'],
  },
];

export const CATEGORY_MAP = Object.fromEntries(WASTE_CATEGORIES.map((c) => [c.name, c]));

export const PICKUP_TIME_SLOTS = [
  '08:00-10:00',
  '10:00-12:00',
  '12:00-14:00',
  '14:00-16:00',
  '16:00-18:00',
];

export const PICKUP_STATUSES = [
  'Requested',
  'Accepted',
  'Assigned',
  'On the Way',
  'Collected',
  'Completed',
  'Recycled',
  'Rejected',
];

export const STATUS_STYLES = {
  Requested: 'bg-amber-50 text-amber-700 border-amber-200',
  Accepted: 'bg-teal-50 text-teal-700 border-teal-200',
  Assigned: 'bg-sky-50 text-sky-700 border-sky-200',
  'On the Way': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Collected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Completed: 'bg-teal-50 text-teal-800 border-teal-300',
  Recycled: 'bg-forest-100 text-forest-800 border-forest-300',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const DEFAULT_MAP_CENTER = [12.9716, 77.5946]; // Bengaluru default coordinates
