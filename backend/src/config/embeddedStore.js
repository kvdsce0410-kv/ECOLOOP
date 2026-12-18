const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.resolve(__dirname, '../../.data');
const DB_FILE = path.join(DATA_DIR, 'ecoloop-db.json');

let embeddedActive = false;
const store = new Map();
const modelSchemas = new Map();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function toIdString(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object' && val._id) return String(val._id);
  return String(val);
}

function getNestedValue(obj, pathStr) {
  if (!obj || !pathStr) return undefined;
  const parts = pathStr.split('.');
  let curr = obj;
  for (const part of parts) {
    if (curr === null || curr === undefined) return undefined;
    curr = curr[part];
  }
  return curr;
}

function setNestedValue(obj, pathStr, value) {
  const parts = pathStr.split('.');
  let curr = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!curr[part] || typeof curr[part] !== 'object') {
      curr[part] = {};
    }
    curr = curr[part];
  }
  curr[parts[parts.length - 1]] = value;
}

function cloneValue(val) {
  if (val === null || val === undefined) return val;
  if (val instanceof Date) return new Date(val.getTime());
  if (Array.isArray(val)) return val.map(cloneValue);
  if (typeof val === 'object') {
    if (typeof val.toHexString === 'function') return val.toHexString();
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = cloneValue(v);
    }
    return out;
  }
  return val;
}

function normalizeForComparison(val) {
  if (val instanceof Date) return val.getTime();
  if (val && typeof val === 'object' && typeof val.toHexString === 'function') {
    return val.toHexString();
  }
  if (val && typeof val === 'object' && val._id) {
    return String(val._id);
  }
  return val;
}

function matchesCondition(actual, cond) {
  const normActual = normalizeForComparison(actual);

  if (cond instanceof RegExp) {
    return typeof normActual === 'string' && cond.test(normActual);
  }

  if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
    if (typeof cond.toHexString === 'function') {
      return String(normActual) === cond.toHexString();
    }

    const keys = Object.keys(cond);
    const hasOperators = keys.some((k) => k.startsWith('$'));
    if (hasOperators) {
      for (const [op, target] of Object.entries(cond)) {
        if (op === '$in') {
          const arr = Array.isArray(target) ? target.map(normalizeForComparison) : [];
          if (!arr.includes(normActual)) return false;
        } else if (op === '$nin') {
          const arr = Array.isArray(target) ? target.map(normalizeForComparison) : [];
          if (arr.includes(normActual)) return false;
        } else if (op === '$gte') {
          const t = normalizeForComparison(target);
          if (normActual === null || normActual === undefined || normActual < t) return false;
        } else if (op === '$lte') {
          const t = normalizeForComparison(target);
          if (normActual === null || normActual === undefined || normActual > t) return false;
        } else if (op === '$gt') {
          const t = normalizeForComparison(target);
          if (normActual === null || normActual === undefined || normActual <= t) return false;
        } else if (op === '$lt') {
          const t = normalizeForComparison(target);
          if (normActual === null || normActual === undefined || normActual >= t) return false;
        } else if (op === '$ne') {
          if (normActual === normalizeForComparison(target)) return false;
        } else if (op === '$type') {
          if (target === 'string' && typeof normActual !== 'string') return false;
          if (target === 'objectId' && typeof normActual !== 'string') return false;
        }
      }
      return true;
    }
  }

  const normCond = normalizeForComparison(cond);
  return normActual === normCond;
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$and' && Array.isArray(cond)) {
      if (!cond.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const actual = getNestedValue(doc, key);
    if (!matchesCondition(actual, cond)) return false;
  }
  return true;
}

function reviveDates(obj) {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(reviveDates);
  if (typeof obj === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(obj)) {
    return new Date(obj);
  }
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = reviveDates(v);
    }
    return out;
  }
  return obj;
}

function loadFromDisk() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      if (raw.trim()) {
        const parsed = JSON.parse(raw);
        for (const [colName, docs] of Object.entries(parsed)) {
          if (Array.isArray(docs)) {
            store.set(colName, docs.map(reviveDates));
          }
        }
      }
    }
  } catch (err) {
    console.warn('[EcoLoop Embedded DB] Failed to load persisted state:', err.message);
  }
}

function saveToDisk() {
  try {
    ensureDataDir();
    const snapshot = {};
    for (const [colName, docs] of store.entries()) {
      snapshot[colName] = docs;
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(snapshot, null, 2), 'utf8');
  } catch (err) {
    console.warn('[EcoLoop Embedded DB] Failed to persist state:', err.message);
  }
}

function getCollectionDocs(name) {
  if (!store.has(name)) {
    store.set(name, []);
  }
  return store.get(name);
}

function applyDefaults(modelName, input) {
  const now = new Date();
  const doc = cloneValue(input);
  if (!doc._id) {
    doc._id = generateObjectId();
  } else {
    doc._id = toIdString(doc._id);
  }
  if (!doc.createdAt) doc.createdAt = now;
  if (!doc.updatedAt) doc.updatedAt = now;

  if (modelName === 'User') {
    if (!doc.role) doc.role = 'citizen';
    if (!doc.accountStatus) doc.accountStatus = 'active';
    if (doc.ecoPointsBalance === undefined) doc.ecoPointsBalance = 0;
    if (doc.totalPointsEarned === undefined) doc.totalPointsEarned = 0;
    if (doc.totalWeightRecycled === undefined) doc.totalWeightRecycled = 0;
    if (doc.totalCo2Saved === undefined) doc.totalCo2Saved = 0;
    if (doc.email) doc.email = String(doc.email).toLowerCase().trim();
  } else if (modelName === 'Collector') {
    if (!doc.availability) doc.availability = 'available';
    if (!doc.serviceArea) doc.serviceArea = 'City Central';
    if (!Array.isArray(doc.assignedPickupIds)) doc.assignedPickupIds = [];
    if (doc.completedPickupCount === undefined) doc.completedPickupCount = 0;
    if (doc.totalVerifiedWeight === undefined) doc.totalVerifiedWeight = 0;
    if (!doc.performanceMetrics) {
      doc.performanceMetrics = { averageTurnaroundHours: 0, completionRate: 100, lastCompletedAt: null };
    }
  } else if (modelName === 'PickupRequest') {
    if (doc.assignedAgentId === undefined) doc.assignedAgentId = null;
    if (doc.verifiedCategory === undefined) doc.verifiedCategory = null;
    if (doc.verifiedWeight === undefined) doc.verifiedWeight = null;
    if (doc.additionalInstructions === undefined) doc.additionalInstructions = '';
    if (doc.aiScanId === undefined) doc.aiScanId = null;
    if (!doc.status) doc.status = 'Requested';
    if (!Array.isArray(doc.trackingHistory)) doc.trackingHistory = [];
    if (!doc.receipt) {
      doc.receipt = { receiptId: null, issuedAt: null, pointsAwarded: 0, co2Saved: 0, remarks: '' };
    }
    if (doc.completionVerifiedByAdmin === undefined) doc.completionVerifiedByAdmin = false;
    if (doc.completionVerifiedAt === undefined) doc.completionVerifiedAt = null;
    if (doc.completionVerifiedBy === undefined) doc.completionVerifiedBy = null;
  } else if (modelName === 'Voucher') {
    if (!doc.category) doc.category = 'Sustainability';
    if (doc.remainingStock === undefined) doc.remainingStock = 100;
    if (doc.active === undefined) doc.active = true;
    if (!doc.expiryDate) doc.expiryDate = new Date(Date.now() + 1000 * 60 * 60 * 24 * 180);
  } else if (modelName === 'WasteCategory') {
    if (doc.slug) doc.slug = String(doc.slug).toLowerCase();
    if (doc.recyclingInstructions === undefined) doc.recyclingInstructions = '';
    if (!Array.isArray(doc.preparationTips)) doc.preparationTips = [];
    if (doc.active === undefined) doc.active = true;
  } else if (modelName === 'WasteItem') {
    if (doc.pickupId === undefined) doc.pickupId = null;
    if (!doc.aiMode) doc.aiMode = 'manual';
    if (doc.verifiedWeight === undefined) doc.verifiedWeight = 0;
    if (doc.pointsAwarded === undefined) doc.pointsAwarded = 0;
    if (doc.co2Saved === undefined) doc.co2Saved = 0;
  } else if (modelName === 'Notification') {
    if (!doc.type) doc.type = 'system';
    if (doc.read === undefined) doc.read = false;
    if (doc.relatedPickupId === undefined) doc.relatedPickupId = null;
  } else if (modelName === 'RecyclingIntake') {
    if (doc.rejectedWeight === undefined) doc.rejectedWeight = 0;
    if (doc.notes === undefined) doc.notes = '';
    if (!doc.confirmedAt) doc.confirmedAt = new Date();
  } else if (modelName === 'RewardTransaction') {
    if (doc.pickupId === undefined) doc.pickupId = null;
    if (doc.voucherId === undefined) doc.voucherId = null;
    if (doc.couponCode === undefined) doc.couponCode = null;
    if (doc.idempotencyKey === undefined) doc.idempotencyKey = null;
    if (!doc.approvalStatus) doc.approvalStatus = 'approved';
    if (doc.approvedByAdminId === undefined) doc.approvedByAdminId = null;
    if (doc.approvedAt === undefined) doc.approvedAt = null;
    if (doc.rejectionReason === undefined) doc.rejectionReason = '';
  }

  return doc;
}

function wrapDocument(modelName, rawDoc, options = {}) {
  if (!rawDoc) return null;
  const includePassword = Boolean(options.includePassword);
  const doc = cloneValue(rawDoc);

  if (modelName === 'User' && !includePassword) {
    delete doc.passwordHash;
  }

  Object.defineProperty(doc, 'toJSON', {
    enumerable: false,
    configurable: true,
    value() {
      const copy = cloneValue(this);
      if (modelName === 'User') {
        delete copy.passwordHash;
      }
      delete copy.__v;
      return copy;
    },
  });

  Object.defineProperty(doc, 'save', {
    enumerable: false,
    configurable: true,
    async value() {
      const docs = getCollectionDocs(modelName);
      const idx = docs.findIndex((d) => String(d._id) === String(this._id));
      const existing = idx >= 0 ? docs[idx] : {};
      const next = cloneValue(this);
      next.updatedAt = new Date();
      if (modelName === 'User' && !next.passwordHash && existing.passwordHash) {
        next.passwordHash = existing.passwordHash;
      }
      if (idx >= 0) {
        docs[idx] = next;
      } else {
        docs.push(next);
      }
      saveToDisk();
      return this;
    },
  });

  return doc;
}

const POPULATE_MAP = {
  PickupRequest: {
    citizenId: 'User',
    assignedAgentId: 'User',
    completionVerifiedBy: 'User',
  },
  Collector: {
    userId: 'User',
  },
  RewardTransaction: {
    citizenId: 'User',
    voucherId: 'Voucher',
    pickupId: 'PickupRequest',
    approvedByAdminId: 'User',
  },
  RecyclingIntake: {
    pickupId: 'PickupRequest',
    verifiedByAdminId: 'User',
  },
  Notification: {
    userId: 'User',
    relatedPickupId: 'PickupRequest',
  },
  WasteItem: {
    pickupId: 'PickupRequest',
    citizenId: 'User',
  },
};

function populateDoc(modelName, doc, populates) {
  if (!doc || !populates.length) return doc;
  const map = POPULATE_MAP[modelName] || {};
  for (const { field, select } of populates) {
    const targetModel = map[field];
    const refId = doc[field];
    if (!targetModel || !refId) continue;
    const targetDocs = getCollectionDocs(targetModel);
    const found = targetDocs.find((d) => String(d._id) === String(toIdString(refId)));
    if (!found) {
      doc[field] = null;
      continue;
    }
    if (select) {
      const fields = select.split(/\s+/).filter(Boolean);
      const picked = { _id: found._id };
      for (const f of fields) {
        if (!f.startsWith('-') && found[f] !== undefined) {
          picked[f] = cloneValue(found[f]);
        }
      }
      doc[field] = picked;
    } else {
      doc[field] = wrapDocument(targetModel, found).toJSON();
    }
  }
  return doc;
}

function applyUpdateOperators(doc, update) {
  if (!update || typeof update !== 'object') return doc;
  const keys = Object.keys(update);
  const hasOperators = keys.some((k) => k.startsWith('$'));

  if (!hasOperators) {
    for (const [k, v] of Object.entries(update)) {
      setNestedValue(doc, k, cloneValue(v));
    }
  } else {
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) {
        setNestedValue(doc, k, cloneValue(v));
      }
    }
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) {
        const curr = Number(getNestedValue(doc, k) || 0);
        setNestedValue(doc, k, curr + Number(v));
      }
    }
    if (update.$push) {
      for (const [k, v] of Object.entries(update.$push)) {
        const arr = getNestedValue(doc, k);
        if (Array.isArray(arr)) arr.push(cloneValue(v));
        else setNestedValue(doc, k, [cloneValue(v)]);
      }
    }
    if (update.$addToSet) {
      for (const [k, v] of Object.entries(update.$addToSet)) {
        let arr = getNestedValue(doc, k);
        if (!Array.isArray(arr)) {
          arr = [];
          setNestedValue(doc, k, arr);
        }
        const normV = toIdString(v);
        if (!arr.some((item) => toIdString(item) === normV)) {
          arr.push(cloneValue(v));
        }
      }
    }
    if (update.$pull) {
      for (const [k, v] of Object.entries(update.$pull)) {
        const arr = getNestedValue(doc, k);
        if (Array.isArray(arr)) {
          const normV = toIdString(v);
          setNestedValue(
            doc,
            k,
            arr.filter((item) => toIdString(item) !== normV)
          );
        }
      }
    }
  }

  doc.updatedAt = new Date();
  return doc;
}

function evalExpression(doc, expr) {
  if (expr === null || expr === undefined) return expr;
  if (typeof expr === 'string') {
    if (expr.startsWith('$')) {
      return getNestedValue(doc, expr.slice(1));
    }
    return expr;
  }
  if (typeof expr === 'number' || typeof expr === 'boolean') return expr;
  if (typeof expr === 'object') {
    if (expr.$ifNull) {
      const [first, fallback] = expr.$ifNull;
      const val = evalExpression(doc, first);
      return val !== null && val !== undefined ? val : evalExpression(doc, fallback);
    }
    if (expr.$abs) {
      return Math.abs(Number(evalExpression(doc, expr.$abs) || 0));
    }
    if (expr.$dateToString) {
      const { format, date } = expr.$dateToString;
      const rawDate = evalExpression(doc, date);
      if (!rawDate) return null;
      const d = rawDate instanceof Date ? rawDate : new Date(rawDate);
      if (Number.isNaN(d.getTime())) return null;
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      if (format === '%Y-%m') return `${yyyy}-${mm}`;
      return `${yyyy}-${mm}-${dd}`;
    }
  }
  return expr;
}

function sortDocs(docs, sortSpec) {
  if (!sortSpec || Object.keys(sortSpec).length === 0) return docs;
  const entries = Object.entries(sortSpec);
  return [...docs].sort((a, b) => {
    for (const [field, dir] of entries) {
      const va = normalizeForComparison(getNestedValue(a, field));
      const vb = normalizeForComparison(getNestedValue(b, field));
      if (va === vb) continue;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (va < vb) return dir >= 0 ? -1 : 1;
      if (va > vb) return dir >= 0 ? 1 : -1;
    }
    return 0;
  });
}

class EmbeddedQuery {
  constructor(modelName, executor) {
    this.modelName = modelName;
    this.executor = executor;
    this.populates = [];
    this.sortSpec = null;
    this.skipCount = 0;
    this.limitCount = null;
    this.selectSpec = '';
  }

  populate(field, select = '') {
    this.populates.push({ field, select });
    return this;
  }

  sort(spec) {
    this.sortSpec = spec;
    return this;
  }

  skip(n) {
    this.skipCount = Number(n || 0);
    return this;
  }

  limit(n) {
    this.limitCount = Number(n);
    return this;
  }

  select(spec) {
    this.selectSpec = spec || '';
    return this;
  }

  lean() {
    return this;
  }

  async exec() {
    const includePassword = this.selectSpec.includes('+passwordHash');
    const result = await this.executor({
      populates: this.populates,
      sortSpec: this.sortSpec,
      skipCount: this.skipCount,
      limitCount: this.limitCount,
      includePassword,
    });
    return result;
  }

  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }

  catch(reject) {
    return this.exec().catch(reject);
  }
}

function createEmbeddedModel(modelName) {
  return {
    find(filter = {}) {
      return new EmbeddedQuery(modelName, ({ populates, sortSpec, skipCount, limitCount, includePassword }) => {
        const docs = getCollectionDocs(modelName).filter((d) => matchesFilter(d, filter));
        const sorted = sortDocs(docs, sortSpec);
        const sliced = limitCount !== null ? sorted.slice(skipCount, skipCount + limitCount) : sorted.slice(skipCount);
        return sliced.map((d) => {
          const wrapped = wrapDocument(modelName, d, { includePassword });
          return populateDoc(modelName, wrapped, populates);
        });
      });
    },

    findOne(filter = {}) {
      return new EmbeddedQuery(modelName, ({ populates, sortSpec, includePassword }) => {
        const docs = getCollectionDocs(modelName).filter((d) => matchesFilter(d, filter));
        const sorted = sortDocs(docs, sortSpec);
        const found = sorted[0];
        if (!found) return null;
        const wrapped = wrapDocument(modelName, found, { includePassword });
        return populateDoc(modelName, wrapped, populates);
      });
    },

    findById(id) {
      return new EmbeddedQuery(modelName, ({ populates, includePassword }) => {
        if (!id) return null;
        const targetId = toIdString(id);
        const found = getCollectionDocs(modelName).find((d) => String(d._id) === targetId);
        if (!found) return null;
        const wrapped = wrapDocument(modelName, found, { includePassword });
        return populateDoc(modelName, wrapped, populates);
      });
    },

    async create(input) {
      const isArray = Array.isArray(input);
      const items = isArray ? input : [input];
      const docs = getCollectionDocs(modelName);
      const created = [];

      for (const item of items) {
        const doc = applyDefaults(modelName, item);
        const dupErr = (field) => {
          const err = new Error(`Duplicate value for ${field}`);
          err.code = 11000;
          err.keyPattern = { [field]: 1 };
          return err;
        };

        if (modelName === 'User' && docs.some((d) => d.email === doc.email)) {
          throw dupErr('email');
        }
        if (modelName === 'WasteCategory' && docs.some((d) => d.name === doc.name)) {
          throw dupErr('name');
        }
        if (modelName === 'Collector' && docs.some((d) => toIdString(d.userId) === toIdString(doc.userId))) {
          throw dupErr('userId');
        }
        if (modelName === 'PickupRequest') {
          if (docs.some((d) => d.requestCode === doc.requestCode)) {
            throw dupErr('requestCode');
          }
          if (
            typeof doc.idempotencyKey === 'string' &&
            docs.some(
              (d) =>
                toIdString(d.citizenId) === toIdString(doc.citizenId) &&
                d.idempotencyKey === doc.idempotencyKey
            )
          ) {
            throw dupErr('idempotencyKey');
          }
        }
        if (modelName === 'RecyclingIntake') {
          if (docs.some((d) => toIdString(d.pickupId) === toIdString(doc.pickupId))) {
            throw dupErr('pickupId');
          }
          if (docs.some((d) => d.intakeCode === doc.intakeCode)) {
            throw dupErr('intakeCode');
          }
        }
        if (modelName === 'RewardTransaction') {
          if (
            doc.pickupId &&
            doc.transactionType === 'earn' &&
            docs.some(
              (d) =>
                d.transactionType === 'earn' &&
                toIdString(d.pickupId) === toIdString(doc.pickupId)
            )
          ) {
            throw dupErr('pickupId');
          }
          if (typeof doc.couponCode === 'string' && docs.some((d) => d.couponCode === doc.couponCode)) {
            throw dupErr('couponCode');
          }
          if (typeof doc.idempotencyKey === 'string' && docs.some((d) => d.idempotencyKey === doc.idempotencyKey)) {
            throw dupErr('idempotencyKey');
          }
        }

        docs.push(doc);
        created.push(wrapDocument(modelName, doc));
      }

      saveToDisk();
      return isArray ? created : created[0];
    },

    async insertMany(items) {
      return this.create(items);
    },

    async findByIdAndUpdate(id, update, options = {}) {
      return this.findOneAndUpdate({ _id: id }, update, options);
    },

    async findOneAndUpdate(filter, update, options = {}) {
      const docs = getCollectionDocs(modelName);
      let idx = docs.findIndex((d) => matchesFilter(d, filter));

      if (idx === -1) {
        if (!options.upsert) return null;
        const seed = {};
        for (const [k, v] of Object.entries(filter)) {
          if (!k.startsWith('$') && (typeof v !== 'object' || v === null || typeof v.toHexString === 'function')) {
            setNestedValue(seed, k, cloneValue(v));
          }
        }
        if (update.$setOnInsert) {
          for (const [k, v] of Object.entries(update.$setOnInsert)) {
            setNestedValue(seed, k, cloneValue(v));
          }
        }
        const newDoc = applyDefaults(modelName, seed);
        applyUpdateOperators(newDoc, { ...update, $setOnInsert: undefined });
        docs.push(newDoc);
        saveToDisk();
        return wrapDocument(modelName, newDoc);
      }

      const before = cloneValue(docs[idx]);
      const updated = applyUpdateOperators(docs[idx], update);
      saveToDisk();
      return wrapDocument(modelName, options.new === false ? before : updated);
    },

    async updateOne(filter, update, options = {}) {
      const res = await this.findOneAndUpdate(filter, update, { ...options, new: true });
      return { matchedCount: res ? 1 : 0, modifiedCount: res ? 1 : 0 };
    },

    async updateMany(filter, update) {
      const docs = getCollectionDocs(modelName);
      let count = 0;
      for (const d of docs) {
        if (matchesFilter(d, filter)) {
          applyUpdateOperators(d, update);
          count++;
        }
      }
      if (count > 0) saveToDisk();
      return { matchedCount: count, modifiedCount: count };
    },

    async countDocuments(filter = {}) {
      return getCollectionDocs(modelName).filter((d) => matchesFilter(d, filter)).length;
    },

    async deleteMany(filter = {}) {
      const docs = getCollectionDocs(modelName);
      const remaining = docs.filter((d) => !matchesFilter(d, filter));
      const deletedCount = docs.length - remaining.length;
      store.set(modelName, remaining);
      if (deletedCount > 0) saveToDisk();
      return { deletedCount };
    },

    async aggregate(pipeline = []) {
      let rows = getCollectionDocs(modelName).map(cloneValue);

      for (const stage of pipeline) {
        if (stage.$match) {
          rows = rows.filter((d) => matchesFilter(d, stage.$match));
        } else if (stage.$group) {
          const { _id: groupIdExpr, ...accums } = stage.$group;
          const groups = new Map();

          for (const row of rows) {
            const keyVal = groupIdExpr === null ? null : evalExpression(row, groupIdExpr);
            const mapKey = JSON.stringify(keyVal);
            if (!groups.has(mapKey)) {
              const init = { _id: keyVal };
              for (const accKey of Object.keys(accums)) {
                init[accKey] = 0;
              }
              groups.set(mapKey, init);
            }
            const bucket = groups.get(mapKey);
            for (const [accKey, accSpec] of Object.entries(accums)) {
              if (accSpec.$sum !== undefined) {
                const incVal = typeof accSpec.$sum === 'number'
                  ? accSpec.$sum
                  : Number(evalExpression(row, accSpec.$sum) || 0);
                bucket[accKey] += incVal;
              }
            }
          }

          rows = Array.from(groups.values());
        } else if (stage.$sort) {
          rows = sortDocs(rows, stage.$sort);
        } else if (stage.$limit) {
          rows = rows.slice(0, Number(stage.$limit));
        }
      }

      return rows;
    },
  };
}

function enableEmbeddedStore() {
  if (!embeddedActive) {
    loadFromDisk();
    embeddedActive = true;
  }
}

function isEmbeddedStoreActive() {
  return embeddedActive;
}

function createHybridModel(name, mongooseModel) {
  const embeddedModel = createEmbeddedModel(name);
  modelSchemas.set(name, mongooseModel);

  return new Proxy(mongooseModel, {
    get(target, prop) {
      if (embeddedActive && prop in embeddedModel) {
        const val = embeddedModel[prop];
        return typeof val === 'function' ? val.bind(embeddedModel) : val;
      }
      const val = target[prop];
      return typeof val === 'function' ? val.bind(target) : val;
    },
  });
}

function getOrCreateJwtSecret() {
  const envSecret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  if (envSecret.length >= 16 && envSecret !== '50') return envSecret;
  const secretFile = path.join(DATA_DIR, 'jwt.secret');
  try {
    ensureDataDir();
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, 'utf8');
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

module.exports = {
  enableEmbeddedStore,
  isEmbeddedStoreActive,
  createHybridModel,
  getOrCreateJwtSecret,
};
