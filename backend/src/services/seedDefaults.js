const WasteCategory = require('../models/WasteCategory');
const Voucher = require('../models/Voucher');
const { DEFAULT_WASTE_CATEGORIES } = require('../config/constants');

const DEFAULT_VOUCHERS = [
  {
    title: 'GreenGrocer ₹150 Organic Credit',
    partner: 'GreenGrocer Market',
    description: 'Redeemable on fresh organic produce and zero-waste pantry refills.',
    pointsCost: 250,
    discountLabel: '₹150 OFF',
    category: 'Groceries',
    remainingStock: 100,
    active: true,
  },
  {
    title: 'Metro EcoPass Commute Credit',
    partner: 'City Metro Transit',
    description: 'Clean-transit travel credit added to your commuter smart card.',
    pointsCost: 300,
    discountLabel: '₹200 Credit',
    category: 'Transit',
    remainingStock: 75,
    active: true,
  },
  {
    title: 'RefillStation Zero-Waste Starter Kit',
    partner: 'RefillStation Co.',
    description: 'Bamboo toothbrush, stainless straw set, and reusable organic cotton tote.',
    pointsCost: 450,
    discountLabel: 'Free Kit',
    category: 'Lifestyle',
    remainingStock: 50,
    active: true,
  },
  {
    title: 'SolarCharge Power Bank Discount',
    partner: 'SunGrid Gear',
    description: '30% off certified solar-powered portable chargers.',
    pointsCost: 600,
    discountLabel: '30% OFF',
    category: 'Electronics',
    remainingStock: 40,
    active: true,
  },
];

async function ensureDefaultCategories() {
  for (const cat of DEFAULT_WASTE_CATEGORIES) {
    await WasteCategory.updateOne(
      { name: cat.name },
      { $setOnInsert: cat },
      { upsert: true }
    );
  }
}

async function ensureDefaultVouchers() {
  const count = await Voucher.countDocuments();
  if (count === 0) {
    await Voucher.insertMany(DEFAULT_VOUCHERS);
  }
}

module.exports = { ensureDefaultCategories, ensureDefaultVouchers, DEFAULT_VOUCHERS };
