import assert from 'node:assert/strict';
import test from 'node:test';

const shouldRunDbTests = process.env.RUN_DB_TESTS === 'true';

test(
  'invoice workflow: concurrent numbering, snapshots, payments, cancellation and reports',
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
      Payment,
      Product,
    } = await import('../src/models/index.js');
    const { allocateInvoiceNumber } = await import('../src/services/invoiceNumber.service.js');
    const {
      cancelInvoice,
      createDraftInvoice,
      getInvoiceById,
      issueInvoice,
      updateDraftInvoice,
    } = await import('../src/services/invoice.service.js');
    const { recordPayment } = await import('../src/services/payment.service.js');
    const { getReportSummary } = await import('../src/services/report.service.js');

    const testPrefix = '__T4__';
    const createdInvoiceIds = [];
    let createdProductId = null;
    let originalPrefix = '';
    let originalTerms = '';
    let originalBalance = null;
    let businessId = null;

    await connectDB(env.mongoUri);

    try {
      const originalSettings = await BusinessSetting.findOne({
        singletonKey: 'NAYARA_PRIMARY',
      }).lean();
      assert.ok(originalSettings, 'BusinessSetting must be seeded before running DB tests');
      businessId = originalSettings._id;
      originalPrefix = originalSettings.invoiceSettings?.prefix || '';
      originalTerms = originalSettings.defaultTerms || '';
      originalBalance = await InvoiceCreditBalance.findOne({ businessId }).lean();
      assert.ok(originalBalance, 'InvoiceCreditBalance must be seeded (run npm run seed:credits)');
      // Guarantee enough credits for the workflow test
      await InvoiceCreditBalance.updateOne({ businessId }, { $set: { availableCredits: 10 } });

      // 1. Concurrent atomic numbering (10 parallel allocations)
      const results = await Promise.all(
        Array.from({ length: 10 }, () =>
          allocateInvoiceNumber({ prefix: testPrefix, invoiceDate: '2026-12-23' })
        )
      );
      const numbers = results.map((r) => r.invoiceNumber);
      assert.equal(new Set(numbers).size, 10, 'All 10 concurrent numbers must be unique');

      // 2. Temporarily set prefix & terms for snapshot immutability test
      await BusinessSetting.updateOne(
        { singletonKey: 'NAYARA_PRIMARY' },
        { $set: { 'invoiceSettings.prefix': testPrefix, defaultTerms: 'Original Term v1' } }
      );

      const product = await Product.create({
        productName: '__TestSnapProduct__',
        hsnSacCode: '8471',
        unit: 'PCS',
        sellingPricePaise: 50000,
        gstRate: 18,
      });
      createdProductId = product._id;

      // 3. Create draft with sameAsBillTo=true
      const draft1 = await createDraftInvoice({
        invoiceDate: new Date('2026-12-23'),
        dueDate: null,
        referenceNumber: 'REF-1',
        invoiceType: 'gst',
        pricingMode: 'exclusive',
        supplyType: 'intra_state',
        placeOfSupply: 'Maharashtra',
        reverseCharge: false,
        sameAsBillTo: true,
        billTo: {
          customerName: 'Test Buyer',
          address: 'Nashik',
          pan: '',
          email: '',
          mobile: '9999999999',
          gstinUin: '',
        },
        items: [
          {
            productId: product._id.toString(),
            description: product.productName,
            hsnSacCode: product.hsnSacCode,
            quantity: 2,
            unit: product.unit,
            unitPricePaise: product.sellingPricePaise,
            discountPaise: 0,
            gstRate: 18,
          },
        ],
        invoiceDiscountPaise: 0,
        applyRoundOff: false,
      });
      createdInvoiceIds.push(draft1.invoice._id);
      assert.equal(draft1.invoice.status, 'draft');
      assert.equal(draft1.invoice.invoiceNumber, undefined);
      assert.equal(draft1.invoice.shippedTo.customerName, 'Test Buyer');
      assert.equal(draft1.invoice.grandTotalPaise, 118000);

      // 4. Reject payment on draft
      await assert.rejects(
        () =>
          recordPayment({
            invoiceId: draft1.invoice._id.toString(),
            amountPaise: 1000,
            paymentMode: 'cash',
            paymentDate: new Date('2026-12-23'),
          }),
        (err) => err.code === 'INVOICE_IS_DRAFT'
      );

      // 5. Issue invoice
      const issued1 = await issueInvoice(draft1.invoice._id.toString());
      assert.equal(issued1.invoice.status, 'issued');
      assert.ok(issued1.invoice.invoiceNumber.startsWith(`${testPrefix}/2026-27/`));
      assert.equal(issued1.invoice.balanceAmountPaise, 118000);

      // 6. Snapshot immutability: mutate Product & BusinessSetting after issue
      await Product.updateOne(
        { _id: product._id },
        { $set: { sellingPricePaise: 99999, productName: 'MUTATED' } }
      );
      await BusinessSetting.updateOne(
        { singletonKey: 'NAYARA_PRIMARY' },
        { $set: { defaultTerms: 'MUTATED TERM v2' } }
      );
      const refetched = await getInvoiceById(draft1.invoice._id.toString());
      assert.equal(refetched.invoice.items[0].unitPricePaise, 50000);
      assert.equal(refetched.invoice.items[0].description, '__TestSnapProduct__');
      assert.equal(refetched.invoice.termsSnapshot, 'Original Term v1');

      // 7. Reject editing issued invoice
      await assert.rejects(
        () =>
          updateDraftInvoice(draft1.invoice._id.toString(), {
            invoiceDate: new Date('2026-12-23'),
            dueDate: null,
            referenceNumber: '',
            invoiceType: 'simple',
            pricingMode: 'exclusive',
            supplyType: null,
            placeOfSupply: '',
            reverseCharge: false,
            sameAsBillTo: true,
            billTo: { customerName: 'Test Buyer' },
            items: [
              { description: 'Changed', quantity: 1, unitPricePaise: 100, discountPaise: 0 },
            ],
            invoiceDiscountPaise: 0,
            applyRoundOff: false,
          }),
        (err) => err.code === 'INVOICE_NOT_EDITABLE'
      );

      // 8. Partial payment -> reject overpayment -> final payment -> paid
      const p1 = await recordPayment({
        invoiceId: draft1.invoice._id.toString(),
        amountPaise: 50000,
        paymentMode: 'upi',
        transactionRef: 'UPI123',
        paymentDate: new Date('2026-12-23'),
      });
      assert.equal(p1.invoice.status, 'partially_paid');
      assert.equal(p1.invoice.balanceAmountPaise, 68000);

      await assert.rejects(
        () =>
          recordPayment({
            invoiceId: draft1.invoice._id.toString(),
            amountPaise: 70000,
            paymentMode: 'cash',
            paymentDate: new Date('2026-12-23'),
          }),
        (err) => err.code === 'OVERPAYMENT_NOT_ALLOWED'
      );

      await assert.rejects(
        () => cancelInvoice(draft1.invoice._id.toString(), 'Try cancel'),
        (err) => err.code === 'HAS_RECORDED_PAYMENTS'
      );

      const p2 = await recordPayment({
        invoiceId: draft1.invoice._id.toString(),
        amountPaise: 68000,
        paymentMode: 'bank_transfer',
        paymentDate: new Date('2026-12-23'),
      });
      assert.equal(p2.invoice.status, 'paid');
      assert.equal(p2.invoice.balanceAmountPaise, 0);

      // 9. Different shippedTo & cancel unpaid issued invoice
      const draft2 = await createDraftInvoice({
        invoiceDate: new Date('2026-12-23'),
        dueDate: null,
        referenceNumber: '',
        invoiceType: 'simple',
        pricingMode: 'exclusive',
        supplyType: null,
        placeOfSupply: '',
        reverseCharge: false,
        sameAsBillTo: false,
        billTo: { customerName: 'Billing Party', address: 'Addr A' },
        shippedTo: { customerName: 'Shipping Party', address: 'Addr B' },
        items: [{ description: 'Simple item', quantity: 1, unitPricePaise: 25000, discountPaise: 0 }],
        invoiceDiscountPaise: 0,
        applyRoundOff: false,
      });
      createdInvoiceIds.push(draft2.invoice._id);
      assert.equal(draft2.invoice.shippedTo.customerName, 'Shipping Party');

      await issueInvoice(draft2.invoice._id.toString());
      const cancelled = await cancelInvoice(draft2.invoice._id.toString(), 'Entered by mistake');
      assert.equal(cancelled.invoice.status, 'cancelled');
      assert.equal(cancelled.invoice.cancellationReason, 'Entered by mistake');

      // 10. Report summary returns expected keys
      const summary = await getReportSummary({
        fromDate: new Date('2026-12-01'),
        toDate: new Date('2026-12-31'),
      });
      assert.ok(summary.totals.grandTotalPaise >= 118000);
      assert.ok(summary.paymentsInPeriod.collectedPaise >= 118000);
    } finally {
      if (createdInvoiceIds.length > 0) {
        await Payment.deleteMany({ invoiceId: { $in: createdInvoiceIds } });
        await CreditLedger.deleteMany({
          referenceType: 'invoice',
          referenceId: { $in: createdInvoiceIds.map(String) },
        });
        await Invoice.deleteMany({ _id: { $in: createdInvoiceIds } });
      }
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
      if (createdProductId) {
        await Product.deleteOne({ _id: createdProductId });
      }
      await InvoiceSequence.deleteMany({ prefix: testPrefix });
      await BusinessSetting.updateOne(
        { singletonKey: 'NAYARA_PRIMARY' },
        {
          $set: {
            'invoiceSettings.prefix': originalPrefix,
            defaultTerms: originalTerms,
          },
        }
      );
      await disconnectDB();
    }
  }
);
