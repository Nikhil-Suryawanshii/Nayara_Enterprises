import { BusinessSetting } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sendSuccess } from '../utils/apiResponse.js';

const SINGLETON_KEY = 'NAYARA_PRIMARY';

function buildSettingsUpdate(payload) {
  const $set = {};

  for (const field of ['businessName', 'mobile', 'email', 'pan', 'gstin', 'defaultDeclaration', 'defaultTerms']) {
    if (payload[field] !== undefined) {
      $set[field] = payload[field];
    }
  }

  // Flatten nested objects so partial sub-object updates preserve sibling fields
  for (const nestedKey of ['address', 'logo', 'bankDetails', 'invoiceSettings']) {
    const obj = payload[nestedKey];
    if (obj && typeof obj === 'object') {
      for (const [subKey, value] of Object.entries(obj)) {
        if (value !== undefined) {
          $set[`${nestedKey}.${subKey}`] = value;
        }
      }
    }
  }

  return $set;
}

export async function getSettings(_req, res) {
  const settings = await BusinessSetting.findOne({ singletonKey: SINGLETON_KEY }).lean();
  if (!settings) {
    throw new AppError(
      404,
      'SETTINGS_NOT_FOUND',
      'Business settings have not been initialized. Run "npm run seed:settings" first.'
    );
  }

  return sendSuccess(res, { data: settings });
}

export async function updateSettings(req, res) {
  const $set = buildSettingsUpdate(req.validated.body);

  if (Object.keys($set).length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'No valid settings fields provided for update');
  }

  const settings = await BusinessSetting.findOneAndUpdate(
    { singletonKey: SINGLETON_KEY },
    { $set },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!settings) {
    throw new AppError(
      404,
      'SETTINGS_NOT_FOUND',
      'Business settings have not been initialized. Run "npm run seed:settings" first.'
    );
  }

  return sendSuccess(res, {
    message: 'Business settings updated successfully',
    data: settings,
  });
}
