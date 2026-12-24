import { z } from 'zod';

const optionalTrimmedString = (max = 500) => z.string().trim().max(max).optional();

const optionalRegexField = (regex, message, transform = (v) => v) =>
  z
    .string()
    .trim()
    .transform(transform)
    .refine((val) => val === '' || regex.test(val), { message })
    .optional();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const pincodeRegex = /^[1-9][0-9]{5}$/;
const urlRegex = /^https?:\/\/.+/i;

const addressUpdateSchema = z
  .object({
    street: optionalTrimmedString(200),
    road: optionalTrimmedString(200),
    area: optionalTrimmedString(200),
    city: optionalTrimmedString(100),
    state: optionalTrimmedString(100),
    pincode: optionalRegexField(pincodeRegex, 'Pincode must be a valid 6-digit Indian pincode'),
  })
  .strict();

const logoUpdateSchema = z
  .object({
    url: optionalRegexField(urlRegex, 'Logo URL must start with http:// or https://'),
    key: optionalTrimmedString(300),
  })
  .strict();

const bankDetailsUpdateSchema = z
  .object({
    bankName: optionalTrimmedString(150),
    branch: optionalTrimmedString(150),
    accountHolderName: optionalTrimmedString(150),
    accountNumber: optionalTrimmedString(50),
    ifscCode: optionalRegexField(
      ifscRegex,
      'IFSC code must be 11 characters (e.g., SBIN0001234)',
      (v) => v.toUpperCase()
    ),
  })
  .strict();

const invoiceSettingsUpdateSchema = z
  .object({
    prefix: optionalRegexField(
      /^[A-Z0-9/-]{1,20}$/,
      'Prefix may contain only uppercase letters, digits, "/" or "-" (max 20 chars)',
      (v) => v.toUpperCase()
    ),
    defaultTemplate: z.enum(['simple', 'gst']).optional(),
    currency: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => /^[A-Z]{3}$/.test(v), 'Currency must be a 3-letter ISO code (e.g., INR)')
      .optional(),
    showLogo: z.boolean().optional(),
  })
  .strict();

export const updateSettingsBodySchema = z
  .object({
    businessName: z.string().trim().min(1, 'Business name cannot be empty').max(200).optional(),
    address: addressUpdateSchema.optional(),
    mobile: optionalTrimmedString(20),
    email: optionalRegexField(emailRegex, 'Invalid email address', (v) => v.toLowerCase()),
    pan: optionalRegexField(panRegex, 'PAN must follow format AAAAA9999A', (v) => v.toUpperCase()),
    gstin: optionalRegexField(
      gstinRegex,
      'GSTIN must be a valid 15-character GSTIN',
      (v) => v.toUpperCase()
    ),
    logo: logoUpdateSchema.optional(),
    bankDetails: bankDetailsUpdateSchema.optional(),
    invoiceSettings: invoiceSettingsUpdateSchema.optional(),
    defaultDeclaration: optionalTrimmedString(2000),
    defaultTerms: optionalTrimmedString(2000),
  })
  .strict();
