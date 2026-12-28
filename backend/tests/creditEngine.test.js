import assert from 'node:assert/strict';
import test from 'node:test';

const shouldRunDbTests = process.env.RUN_DB_TESTS === 'true';

test(
  'credit engine: atomic debit, 402 block at 0, concurrency safety, and rollback on failure',
  { skip: !shouldRunDbTests },
  async () => {
    const { env } = await import('../src/config/env.js');
    const { connectDB, disconnectDB } = await import('../src/config/db.js');
    const {
      BusinessSetting,
      CreditLedger,
      Invoice,
      InvoiceCreditBalance,
      InvoiceSequence,
    } = await import('../src/models/index.js');
    const { createDraftInvoice, issueInvoice } = await import(
      '../src/services/invoice.service.js'
    );

    const testPrefix = '__M2__';
    const createdInvoiceIds = [];
    let businessId = null;
    let originalPrefix = '';
    let originalBalance = null;

    const makeDraft = async (name) => {
      const res = await createDraftInvoice({
        invoiceDate: new Date('2026-12-28'),
        dueDate: null,
        referenceNumber: '',
        invoiceType: 'simple',
        pricingMode: 'exclusive',
        supplyType: null,
        placeOfSupply: '',
        reverseCharge: false,
        sameAsBillTo: true,
        billTo: { customerName: name },
        items: [{ description: 'Credit Test Item', quantity: 1, unitPricePaise: 10000, discountPaise: 0 }],
        invoiceDiscountPaise: 0,
        applyRoundOff: false,
      });
      createdInvoiceIds.push(res.invoice._id);
      return res.invoice._id.toString();
    };

    await connectDB(env.mongoUri);

    try {
      const settings = await BusinessSetting.findOne({ singletonKey: 'NAYARA_PRIMARY' }).lean();
      assert.ok(settings, 'BusinessSetting must be seeded');
      businessId = settings._id;
      originalPrefix = settings.invoiceSettings?.prefix || '';
      originalBalance = await InvoiceCreditBalance.findOne({ businessId }).lean();
      assert.ok(originalBalance, 'InvoiceCreditBalance must be seeded');

      // 1. Failed issue (blank prefix) must NOT deduct credits or create ledger entry
      await BusinessSetting.updateOne(
        { singletonKey: 'NAYARA_PRIMARY' },
        { $set: { 'invoiceSettings.prefix': '' } }
      );
      await InvoiceCreditBalance.updateOne(
        { businessId },
        { $set: { availableCredits: 2, totalUsedCredits: 0 } }
      );
      const dBlankPrefix = await makeDraft('Blank Prefix Buyer');
      await assert.rejects(
        () => issueInvoice(dBlankPrefix),
        (err) => err.code === 'INVOICE_PREFIX_MISSING'
      );
      const balAfterBlank = await InvoiceCreditBalance.findOne({ businessId }).lean();
      assert.equal(balAfterBlank.availableCredits, 2);

      // Set test prefix
      await BusinessSetting.updateOne(
        { singletonKey: 'NAYARA_PRIMARY' },
        { $set: { 'invoiceSettings.prefix': testPrefix } }
      );

      // 2. Normal issue deducts 1 credit and logs INVOICE_CONSUMED with invoiceNumber
      const d1 = await makeDraft('Buyer 1');
      const issued1 = await issueInvoice(d1);
      assert.equal(issued1.remainingCredits, 1);
      const ledger1 = await CreditLedger.findOne({ idempotencyKey: `INVOICE:${d1}` }).lean();
      assert.ok(ledger1, 'Ledger entry must be created');
      assert.equal(ledger1.entryType, 'INVOICE_CONSUMED');
      assert.equal(ledger1.direction, 'debit');
      assert.equal(ledger1.balanceBefore, 2);
      assert.equal(ledger1.balanceAfter, 1);
      assert.equal(ledger1.invoiceNumber, issued1.invoice.invoiceNumber);

      // 3. Concurrency race: 2 drafts issued simultaneously when ONLY 1 credit remains
      const d2 = await makeDraft('Race Buyer A');
      const d3 = await makeDraft('Race Buyer B');
      const race = await Promise.allSettled([issueInvoice(d2), issueInvoice(d3)]);
      const fulfilled = race.filter((r) => r.status === 'fulfilled');
      const rejected = race.filter((r) => r.status === 'rejected');
      assert.equal(fulfilled.length, 1, 'Exactly one concurrent issue should succeed');
      assert.equal(rejected.length, 1, 'The other concurrent issue should be rejected');
      assert.equal(rejected[0].reason.statusCode, 402);
      assert.equal(rejected[0].reason.code, 'INSUFFICIENT_CREDITS');

      const balAfterRace = await InvoiceCreditBalance.findOne({ businessId }).lean();
      assert.equal(balAfterRace.availableCredits, 0, 'Balance must never go negative');
      assert.equal(balAfterRace.totalUsedCredits, 2);

      // 4. Issuing when availableCredits === 0 must block with 402 and NOT consume sequence number
      const seqBefore = await InvoiceSequence.findOne({ prefix: testPrefix }).lean();
      const dBlocked = await makeDraft('Blocked Buyer');
      await assert.rejects(
        () => issueInvoice(dBlocked),
        (err) => err.statusCode === 402 && err.code === 'INSUFFICIENT_CREDITS'
      );
      const blockedDoc = await Invoice.findById(dBlocked).lean();
      assert.equal(blockedDoc.status, 'draft');
      const seqAfter = await InvoiceSequence.findOne({ prefix: testPrefix }).lean();
      assert.equal(
        seqAfter.currentNumber,
        seqBefore.currentNumber,
        'Sequence number must roll back on 402 block'
      );
    } finally {
      if (createdInvoiceIds.length > 0) {
        await CreditLedger.deleteMany({
          referenceType: 'invoice',
          referenceId: { $in: createdInvoiceIds.map(String) },
        });
        await Invoice.deleteMany({ _id: { $in: createdInvoiceIds } });
      }
      await InvoiceSequence.deleteMany({ prefix: testPrefix });
      if (businessId && originalBalance) {
        await InvoiceCreditBalance.updateOne(
          { businessId },
          {
            $set: {
              availableCredits: originalBalance.availableCredits,
              totalUsedCredits: originalBalance.totalUsedCredits,
            },
          }
        );
      }
      await BusinessSetting.updateOne(
        { singletonKey: 'NAYARA_PRIMARY' },
        { $set: { 'invoiceSettings.prefix': originalPrefix } }
      );
      await disconnectDB();
    }
  }
);
