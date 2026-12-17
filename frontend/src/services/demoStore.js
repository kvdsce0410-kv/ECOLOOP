import { WASTE_CATEGORIES } from '../utils/constants';

export const DEMO_USERS = [
  {
    _id: 'demo-citizen-1',
    name: 'Aarav Sharma',
    email: 'citizen@ecoloop.demo',
    phone: '+91 98765 43210',
    role: 'citizen',
    address: '42 Green Park Avenue, Indiranagar, Bengaluru',
    accountStatus: 'active',
    ecoPointsBalance: 640,
    totalPointsEarned: 940,
    totalWeightRecycled: 22.5,
    totalCo2Saved: 36.2,
  },
  {
    _id: 'demo-agent-1',
    name: 'Rohan Verma',
    email: 'agent@ecoloop.demo',
    phone: '+91 98111 22334',
    role: 'agent',
    address: 'EcoHub Dispatch Zone East, Bengaluru',
    accountStatus: 'active',
    availability: 'available',
    completedPickupCount: 18,
    totalVerifiedWeight: 194.5,
  },
  {
    _id: 'demo-admin-1',
    name: 'Priya Nair',
    email: 'admin@ecoloop.demo',
    phone: '+91 98000 11223',
    role: 'admin',
    address: 'EcoLoop Operations HQ, Bengaluru',
    accountStatus: 'active',
  },
];

export const DEMO_PUBLIC_STATS = {
  totalWeightRecycled: 14820,
  totalCo2Saved: 26410,
  activeCitizens: 1240,
  completedPickups: 3480,
  isDemo: true,
};

export const DEMO_VOUCHERS = [
  {
    _id: 'v-1',
    title: 'GreenGrocer ₹150 Organic Credit',
    partner: 'GreenGrocer Market',
    description: 'Redeemable on fresh organic produce and zero-waste groceries.',
    pointsCost: 250,
    discountLabel: '₹150 OFF',
    category: 'Groceries',
    remainingStock: 42,
    active: true,
  },
  {
    _id: 'v-2',
    title: 'Metro EcoPass Commute Credit',
    partner: 'Namma Metro Transit',
    description: 'Clean-transit travel credit added to your commuter smart card.',
    pointsCost: 300,
    discountLabel: '₹200 Credit',
    category: 'Transit',
    remainingStock: 30,
    active: true,
  },
  {
    _id: 'v-3',
    title: 'RefillStation Zero-Waste Kit',
    partner: 'RefillStation Co.',
    description: 'Bamboo toothbrush + stainless straw + reusable tote bundle.',
    pointsCost: 450,
    discountLabel: 'Free Kit',
    category: 'Lifestyle',
    remainingStock: 19,
    active: true,
  },
];

const STORAGE_KEY = 'ecoloop_demo_state_v1';

function buildInitialDemoState() {
  return {
    users: DEMO_USERS,
    categories: WASTE_CATEGORIES.map((c, idx) => ({ _id: `cat-${idx + 1}`, ...c, active: true })),
    vouchers: DEMO_VOUCHERS,
    pickups: [
      {
        _id: 'pkp-demo-1',
        requestCode: 'PKP-DEMO-1001',
        citizenId: { _id: 'demo-citizen-1', name: 'Aarav Sharma', email: 'citizen@ecoloop.demo', phone: '+91 98765 43210' },
        assignedAgentId: { _id: 'demo-agent-1', name: 'Rohan Verma', phone: '+91 98111 22334' },
        wasteCategory: 'Plastic',
        verifiedCategory: 'Plastic',
        estimatedWeight: 4.5,
        verifiedWeight: 5.0,
        pickupDate: new Date(Date.now() - 86400000 * 3).toISOString(),
        timeSlot: '10:00-12:00',
        address: '42 Green Park Avenue, Indiranagar, Bengaluru',
        lat: 12.9784,
        lng: 77.6408,
        status: 'Recycled',
        trackingHistory: [
          { previousStatus: null, newStatus: 'Requested', timestamp: new Date(Date.now() - 86400000 * 5).toISOString(), updatedByRole: 'citizen', remarks: 'Pickup scheduled by citizen' },
          { previousStatus: 'Requested', newStatus: 'Assigned', timestamp: new Date(Date.now() - 86400000 * 4).toISOString(), updatedByRole: 'admin', remarks: 'Assigned to Rohan Verma' },
          { previousStatus: 'Assigned', newStatus: 'Collected', timestamp: new Date(Date.now() - 86400000 * 3).toISOString(), updatedByRole: 'agent', remarks: 'Verified 5.0 kg clean PET & HDPE bottles' },
          { previousStatus: 'Collected', newStatus: 'Recycled', timestamp: new Date(Date.now() - 86400000 * 2).toISOString(), updatedByRole: 'admin', remarks: 'Accepted at Indiranagar Material Recovery Facility' },
        ],
        receipt: {
          receiptId: 'RCP-DEMO-1001',
          issuedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
          pointsAwarded: 200,
          co2Saved: 7.5,
          remarks: 'Clean sorted PET bottles',
        },
        createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
      {
        _id: 'pkp-demo-2',
        requestCode: 'PKP-DEMO-1002',
        citizenId: { _id: 'demo-citizen-1', name: 'Aarav Sharma', email: 'citizen@ecoloop.demo', phone: '+91 98765 43210' },
        assignedAgentId: { _id: 'demo-agent-1', name: 'Rohan Verma', phone: '+91 98111 22334' },
        wasteCategory: 'E-Waste',
        verifiedCategory: null,
        estimatedWeight: 2.0,
        verifiedWeight: null,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        timeSlot: '14:00-16:00',
        address: '42 Green Park Avenue, Indiranagar, Bengaluru',
        lat: 12.9784,
        lng: 77.6408,
        status: 'Assigned',
        trackingHistory: [
          { previousStatus: null, newStatus: 'Requested', timestamp: new Date(Date.now() - 86400000).toISOString(), updatedByRole: 'citizen', remarks: 'Old router & power adapters' },
          { previousStatus: 'Requested', newStatus: 'Assigned', timestamp: new Date(Date.now() - 43200000).toISOString(), updatedByRole: 'admin', remarks: 'Assigned to Rohan Verma' },
        ],
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        _id: 'pkp-demo-3',
        requestCode: 'PKP-DEMO-1003',
        citizenId: { _id: 'demo-citizen-1', name: 'Aarav Sharma', email: 'citizen@ecoloop.demo', phone: '+91 98765 43210' },
        assignedAgentId: null,
        wasteCategory: 'Paper',
        verifiedCategory: null,
        estimatedWeight: 8.0,
        verifiedWeight: null,
        pickupDate: new Date(Date.now() + 86400000 * 2).toISOString(),
        timeSlot: '08:00-10:00',
        address: '42 Green Park Avenue, Indiranagar, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
        status: 'Requested',
        trackingHistory: [
          { previousStatus: null, newStatus: 'Requested', timestamp: new Date(Date.now() - 7200000).toISOString(), updatedByRole: 'citizen', remarks: 'Bundled cardboard boxes' },
        ],
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    transactions: [
      {
        _id: 'tx-demo-1',
        citizenId: 'demo-citizen-1',
        pickupId: 'pkp-demo-1',
        transactionType: 'earn',
        points: 200,
        balanceAfter: 940,
        description: 'Verified 5.00 kg Plastic (PKP-DEMO-1001)',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        _id: 'tx-demo-2',
        citizenId: 'demo-citizen-1',
        voucherId: 'v-2',
        transactionType: 'redeem',
        points: -300,
        balanceAfter: 640,
        description: 'Redeemed Metro EcoPass Commute Credit',
        couponCode: 'ECO-DEMO-8421',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
    ],
    intakes: [
      {
        _id: 'int-demo-1',
        intakeCode: 'INT-DEMO-001',
        pickupId: 'pkp-demo-1',
        facilityName: 'Indiranagar MRF Center',
        batchNumber: 'BATCH-2026-PL04',
        acceptedCategory: 'Plastic',
        acceptedWeight: 5.0,
        rejectedWeight: 0,
        notes: 'Clean sorted PET intake confirmed',
        confirmedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
    ],
    notifications: [
      {
        _id: 'notif-1',
        userId: 'demo-citizen-1',
        title: 'Pickup Assigned (DEMO)',
        message: 'Agent Rohan Verma has been assigned to your E-Waste pickup PKP-DEMO-1002.',
        type: 'pickup',
        read: false,
        createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
      },
      {
        _id: 'notif-2',
        userId: 'demo-citizen-1',
        title: 'Eco-Points Credited (DEMO)',
        message: '+200 Eco-Points earned for 5.00 kg Plastic verified in PKP-DEMO-1001.',
        type: 'reward',
        read: true,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
    ],
  };
}

export function getDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = buildInitialDemoState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw);
  } catch {
    return buildInitialDemoState();
  }
}

export function saveDemoState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDemoState() {
  const fresh = buildInitialDemoState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}
