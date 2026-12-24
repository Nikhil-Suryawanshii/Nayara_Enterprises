import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { BusinessSetting } from '../models/index.js';

const DEFAULT_SETTINGS = {
  singletonKey: 'NAYARA_PRIMARY',
  businessName: 'NAYARA Enterprises',
  address: {
    street: 'Ramkrushna Nagar',
    road: 'Makhamalabad Road',
    area: 'Panchavati',
    city: 'Nashik',
    state: 'Maharashtra',
    pincode: '422003',
  },
  mobile: '9764402273',
  email: '',
  pan: '',
  gstin: '',
  logo: {
    url: '',
    key: '',
  },
  bankDetails: {
    bankName: '',
    branch: '',
    accountHolderName: '',
    accountNumber: '',
    ifscCode: '',
  },
  invoiceSettings: {
    prefix: '',
    defaultTemplate: 'gst',
    currency: 'INR',
    showLogo: false,
  },
  defaultDeclaration: '',
  defaultTerms: '',
};

async function seedSettings() {
  await connectDB(env.mongoUri);
  await BusinessSetting.syncIndexes();

  const result = await BusinessSetting.updateOne(
    { singletonKey: 'NAYARA_PRIMARY' },
    { $setOnInsert: DEFAULT_SETTINGS },
    { upsert: true }
  );

  if (result.upsertedCount > 0) {
    console.log('[Seed] Created initial NAYARA Enterprises business settings document.');
  } else {
    console.log('[Seed] NAYARA Enterprises business settings already exist. No changes made.');
  }

  const count = await BusinessSetting.countDocuments();
  console.log(`[Seed] Total businesssettings documents: ${count}`);
}

seedSettings()
  .catch((err) => {
    console.error('[Seed Error]', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
