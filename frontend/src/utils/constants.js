export const WASTE_CATEGORIES = [
  {
    name: 'Plastic',
    pointsPerKg: 40,
    carbonFactorPerKg: 1.5,
    color: '#10b981',
    bgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'PET bottles, HDPE containers, clean packaging films, and rigid household plastics.',
    instructions: 'Rinse bottles and containers to remove food residue. Crush bottles and keep caps attached.',
    tips: ['Check resin codes 1, 2, and 5', 'Avoid greasy or food-soiled wrappers', 'Dry thoroughly before bagging'],
  },
  {
    name: 'Paper',
    pointsPerKg: 20,
    carbonFactorPerKg: 0.9,
    color: '#0ea5e9',
    bgClass: 'bg-sky-50 text-sky-700 border-sky-200',
    description: 'Cardboard boxes, office paper, newspapers, magazines, and clean paperboard.',
    instructions: 'Flatten corrugated cardboard boxes and bundle dry paper separately from wet waste.',
    tips: ['Remove plastic tape and staples when possible', 'Keep paper completely dry', 'Exclude wax-coated cups'],
  },
  {
    name: 'Metal',
    pointsPerKg: 60,
    carbonFactorPerKg: 4.0,
    color: '#6366f1',
    bgClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    description: 'Aluminum beverage cans, tin food cans, clean foil, and household metal scrap.',
    instructions: 'Rinse cans and flatten aluminum cans to save pickup volume. Handle sharp edges carefully.',
    tips: ['Separate aerosol cans only if completely empty', 'Rinse food tins cleanly', 'Do not mix pressurized cylinders'],
  },
  {
    name: 'Glass',
    pointsPerKg: 25,
    carbonFactorPerKg: 0.3,
    color: '#14b8a6',
    bgClass: 'bg-teal-50 text-teal-700 border-teal-200',
    description: 'Clear, green, and amber glass bottles and jars.',
    instructions: 'Rinse jars and bottles, remove metal lids, and pack safely so glass does not shatter in transit.',
    tips: ['Wrap cracked items in newspaper', 'Exclude mirrors, ceramics, and lightbulbs', 'Remove corks and metal caps'],
  },
  {
    name: 'E-Waste',
    pointsPerKg: 100,
    carbonFactorPerKg: 2.5,
    color: '#f59e0b',
    bgClass: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Old smartphones, chargers, circuit boards, cables, keyboards, and small appliances.',
    instructions: 'Wipe personal data from storage devices and pack batteries safely with terminals taped.',
    tips: ['Never crush lithium-ion batteries', 'Bundle cables together', 'Keep devices dry'],
  },
  {
    name: 'Organic',
    pointsPerKg: 10,
    carbonFactorPerKg: 0.5,
    color: '#84cc16',
    bgClass: 'bg-lime-50 text-lime-700 border-lime-200',
    description: 'Fruit and vegetable scraps, coffee grounds, garden trimmings, and yard compostables.',
    instructions: 'Store in a breathable or compostable liner without plastic, glass, or synthetic contaminants.',
    tips: ['Drain excess liquids', 'Exclude plastic tea bags or stickers', 'Separate garden twigs if bulky'],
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

export const PICKUP_STATUSES = ['Requested', 'Assigned', 'Collected', 'Recycled'];

export const STATUS_STYLES = {
  Requested: 'bg-amber-50 text-amber-700 border-amber-200',
  Assigned: 'bg-sky-50 text-sky-700 border-sky-200',
  Collected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Recycled: 'bg-forest-100 text-forest-800 border-forest-300',
};

export const DEFAULT_MAP_CENTER = [12.9716, 77.5946]; // Bengaluru default coordinates
