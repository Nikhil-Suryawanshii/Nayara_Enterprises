import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import {
  BusinessSetting,
  CreditLedger,
  CreditPackage,
  CreditPaymentRequest,
  InvoiceCreditBalance,
} from '../models/index.js';

const INITIAL_CREDITS = 10;
const INITIAL_GRANT_KEY = 'GRANT:NAYARA:INITIAL_10';

const DEFAULT_PACKAGE = {
  packageCode: 'PACK_10',
  packageName: 'Next 10 Invoice Credits',
  description: 'Request 10 additional invoice credits after completing UPI payment.',
  credits: 10,
  displayOrder: 1,
  isActive: true,
};

async function seedCredits() {
  await connectDB(env.mongoUri);

  for (const Model of [
    InvoiceCreditBalance,
    CreditPackage,
    CreditPaymentRequest,
    CreditLedger,
  ]) {
    await Model.createCollection().catch(() => {});
    await Model.syncIndexes();
  }

  const business = await BusinessSetting.findOne({ singletonKey: 'NAYARA_PRIMARY' }).lean();
  if (!business) {
    throw new Error(
      'NAYARA BusinessSetting not found. Run "npm run seed:settings" first.'
    );
  }

  // 1. Seed default credit pack (credit points only — no fixed price/amount)
  const pkgResult = await CreditPackage.updateOne(
    { packageCode: DEFAULT_PACKAGE.packageCode },
    { $setOnInsert: DEFAULT_PACKAGE },
    { upsert: true }
  );
  console.log(
    pkgResult.upsertedCount > 0
      ? '[Seed] Created credit package PACK_10 (Next 10 Invoice Credits).'
      : '[Seed] Credit package PACK_10 already exists. No changes made.'
  );

  // 2. Seed initial 10 invoice credits exactly once (idempotent via unique idempotencyKey)
  const existingGrant = await CreditLedger.findOne({ idempotencyKey: INITIAL_GRANT_KEY }).lean();
  if (!existingGrant) {
    await InvoiceCreditBalance.updateOne(
      { businessId: business._id },
      {
        $setOnInsert: {
          businessId: business._id,
          totalGrantedCredits: INITIAL_CREDITS,
          totalPurchasedCredits: 0,
          totalUsedCredits: 0,
          availableCredits: INITIAL_CREDITS,
          lowCreditThreshold: 2,
          lastPurchaseAt: null,
        },
      },
      { upsert: true }
    );

    await CreditLedger.updateOne(
      { idempotencyKey: INITIAL_GRANT_KEY },
      {
        $setOnInsert: {
          businessId: business._id,
          entryType: 'INITIAL_GRANT',
          direction: 'credit',
          credits: INITIAL_CREDITS,
          balanceBefore: 0,
          balanceAfter: INITIAL_CREDITS,
          referenceType: 'grant',
          referenceId: 'INITIAL_PACKAGE',
          invoiceNumber: '',
          idempotencyKey: INITIAL_GRANT_KEY,
          description: 'Initial starter package of 10 invoice credits',
        },
      },
      { upsert: true }
    );
    console.log('[Seed] Granted initial 10 invoice credits to NAYARA Enterprises.');
  } else {
    console.log('[Seed] Initial 10 invoice credits already granted. No changes made.');
  }

  const balance = await InvoiceCreditBalance.findOne({ businessId: business._id }).lean();
  console.log(
    `[Seed] Balance => granted=${balance.totalGrantedCredits}, purchased=${balance.totalPurchasedCredits}, used=${balance.totalUsedCredits}, available=${balance.availableCredits}`
  );
}

seedCredits()
  .catch((err) => {
    console.error('[Seed Credits Error]', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
