import mongoose from 'mongoose';
import { Admission } from '../models/Admission.model';
import { Bill, BillItemCategory, IBill, IBillItem } from '../models/Bill.model';
import { generateDocumentCode } from '../models/Counter.model';
import { Patient } from '../models/Patient.model';
import { Payment, PaymentMode } from '../models/Payment.model';
import { AppError } from '../utils/AppError';
import { parsePagination } from '../utils/currency';

export interface BillItemInput {
  description: string;
  category: BillItemCategory;
  quantity: number;
  unitPrice: number; // integer paise
}

async function computePaidTotalForBill(billId: mongoose.Types.ObjectId): Promise<number> {
  const agg = await Payment.aggregate([
    { $match: { billId } },
    { $group: { _id: null, totalPaid: { $sum: '$amount' } } },
  ]);
  return agg[0]?.totalPaid ?? 0;
}

export async function recalculateAndSaveBill(
  bill: IBill,
  options?: { discount?: number; tax?: number; taxPercent?: number }
): Promise<IBill> {
  let subtotal = 0;
  for (const item of bill.items) {
    const qty = Math.trunc(item.quantity);
    const price = Math.trunc(item.unitPrice);
    item.quantity = qty;
    item.unitPrice = price;
    item.total = qty * price;
    subtotal += item.total;
  }

  const discount =
    options?.discount !== undefined ? Math.trunc(options.discount) : Math.trunc(bill.discount);
  if (discount < 0) {
    throw new AppError('Discount cannot be negative.', 400);
  }
  if (discount > subtotal) {
    throw new AppError('Discount cannot exceed the bill subtotal.', 400, [
      { field: 'discount', message: 'Discount exceeds subtotal' },
    ]);
  }

  let tax = options?.tax !== undefined ? Math.trunc(options.tax) : Math.trunc(bill.tax);
  if (options?.taxPercent !== undefined) {
    tax = Math.round(((subtotal - discount) * options.taxPercent) / 100);
  }
  if (tax < 0) {
    throw new AppError('Tax cannot be negative.', 400);
  }

  const grandTotal = subtotal - discount + tax;
  const totalPaid = await computePaidTotalForBill(bill._id as mongoose.Types.ObjectId);

  if (grandTotal < totalPaid) {
    throw new AppError(
      'Grand total cannot be reduced below the total amount already paid.',
      400
    );
  }

  const outstandingBalance = grandTotal - totalPaid;
  const paymentStatus =
    totalPaid === 0 ? 'Unpaid' : outstandingBalance === 0 ? 'Paid' : 'Partially Paid';

  bill.subtotal = subtotal;
  bill.discount = discount;
  bill.tax = tax;
  bill.grandTotal = grandTotal;
  bill.totalPaid = totalPaid;
  bill.outstandingBalance = outstandingBalance;
  bill.paymentStatus = paymentStatus;

  await bill.save();
  return bill;
}

export async function listBills(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.paymentStatus && typeof query.paymentStatus === 'string') {
    filter.paymentStatus = query.paymentStatus;
  }
  if (query.patientId && typeof query.patientId === 'string') {
    filter.patientId = query.patientId;
  }
  if (query.admissionId && typeof query.admissionId === 'string') {
    filter.admissionId = query.admissionId;
  }
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchingPatients = await Patient.find({
      $or: [
        { fullName: { $regex: escaped, $options: 'i' } },
        { uhid: { $regex: escaped, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    const patientIds = matchingPatients.map((p) => p._id);
    filter.$or = [
      { billNumber: { $regex: escaped, $options: 'i' } },
      ...(patientIds.length > 0 ? [{ patientId: { $in: patientIds } }] : []),
    ];
  }

  const [items, total] = await Promise.all([
    Bill.find(filter)
      .populate('patientId', 'uhid fullName phone gender age')
      .populate({
        path: 'admissionId',
        select: 'admissionNumber admissionAt status department bedId',
        populate: {
          path: 'bedId',
          select: 'bedNumber wardId',
          populate: { path: 'wardId', select: 'name' },
        },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Bill.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function assertBillEditableBeforeDischarge(bill: IBill): Promise<void> {
  const admission = await Admission.findById(bill.admissionId).select('status').lean();
  if (admission?.status === 'Discharged') {
    throw new AppError(
      'Cannot modify charges on a finalized bill after patient discharge. Payments toward pending dues remain permitted.',
      409
    );
  }
}

export async function createBill(
  input: {
    admissionId: string;
    items: BillItemInput[];
    discount?: number;
    tax?: number;
    taxPercent?: number;
  },
  createdBy: string
) {
  const admission = await Admission.findById(input.admissionId);
  if (!admission) {
    throw new AppError('Admission not found.', 404, [
      { field: 'admissionId', message: 'Admission not found' },
    ]);
  }
  if (admission.status === 'Discharged') {
    throw new AppError('Cannot create a new bill for an already discharged admission.', 409);
  }

  const existing = await Bill.findOne({ admissionId: input.admissionId });
  if (existing) {
    throw new AppError(
      `Bill ${existing.billNumber} already exists for this admission. Add new charges to the existing bill.`,
      409
    );
  }

  const billNumber = await generateDocumentCode('BILL', 'bill_num', 6);
  const items: IBillItem[] = input.items.map((item) => ({
    description: item.description,
    category: item.category,
    quantity: Math.trunc(item.quantity),
    unitPrice: Math.trunc(item.unitPrice),
    total: Math.trunc(item.quantity) * Math.trunc(item.unitPrice),
    addedBy: new mongoose.Types.ObjectId(createdBy),
    addedAt: new Date(),
  }));

  const bill = new Bill({
    patientId: admission.patientId,
    admissionId: admission._id,
    billNumber,
    items,
    discount: input.discount ?? 0,
    tax: input.tax ?? 0,
    createdBy,
  });

  await recalculateAndSaveBill(bill, {
    discount: input.discount ?? 0,
    tax: input.tax ?? 0,
    taxPercent: input.taxPercent,
  });

  return getBillById(String(bill._id));
}

export async function getBillById(id: string) {
  const bill = await Bill.findById(id)
    .populate('patientId')
    .populate({
      path: 'admissionId',
      populate: [
        { path: 'doctorId', select: 'name department speciality' },
        {
          path: 'bedId',
          select: 'bedNumber type dailyRate wardId',
          populate: { path: 'wardId', select: 'name type floor' },
        },
      ],
    })
    .populate('createdBy', 'name role');

  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }

  const payments = await Payment.find({ billId: id })
    .populate('receivedBy', 'name role')
    .sort({ paidAt: -1 });

  return { bill, payments };
}

export async function addBillItem(billId: string, itemInput: BillItemInput, userId: string) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  await assertBillEditableBeforeDischarge(bill);

  bill.items.push({
    description: itemInput.description,
    category: itemInput.category,
    quantity: Math.trunc(itemInput.quantity),
    unitPrice: Math.trunc(itemInput.unitPrice),
    total: Math.trunc(itemInput.quantity) * Math.trunc(itemInput.unitPrice),
    addedBy: new mongoose.Types.ObjectId(userId),
    addedAt: new Date(),
  });

  await recalculateAndSaveBill(bill);
  return getBillById(billId);
}

export async function updateBillItem(
  billId: string,
  itemId: string,
  updates: Partial<BillItemInput>
) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  await assertBillEditableBeforeDischarge(bill);

  const targetItem = bill.items.find((item) => String(item._id) === itemId);
  if (!targetItem) {
    throw new AppError('Bill line item not found.', 404);
  }

  if (updates.description !== undefined) targetItem.description = updates.description;
  if (updates.category !== undefined) targetItem.category = updates.category;
  if (updates.quantity !== undefined) targetItem.quantity = Math.trunc(updates.quantity);
  if (updates.unitPrice !== undefined) targetItem.unitPrice = Math.trunc(updates.unitPrice);

  await recalculateAndSaveBill(bill);
  return getBillById(billId);
}

export async function deleteBillItem(billId: string, itemId: string) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  await assertBillEditableBeforeDischarge(bill);

  const idx = bill.items.findIndex((item) => String(item._id) === itemId);
  if (idx === -1) {
    throw new AppError('Bill line item not found.', 404);
  }

  bill.items.splice(idx, 1);
  await recalculateAndSaveBill(bill);
  return getBillById(billId);
}

export async function updateBillFinancials(
  billId: string,
  options: { discount?: number; tax?: number; taxPercent?: number }
) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  await assertBillEditableBeforeDischarge(bill);

  await recalculateAndSaveBill(bill, options);
  return getBillById(billId);
}

export async function listPayments(query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query);
  const filter: Record<string, unknown> = {};

  if (query.billId && typeof query.billId === 'string') {
    filter.billId = query.billId;
  }
  if (query.patientId && typeof query.patientId === 'string') {
    filter.patientId = query.patientId;
  }
  if (query.mode && typeof query.mode === 'string') {
    filter.mode = query.mode;
  }
  if (query.search && typeof query.search === 'string' && query.search.trim()) {
    const escaped = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.reference = { $regex: escaped, $options: 'i' };
  }

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate('billId', 'billNumber grandTotal outstandingBalance paymentStatus')
      .populate('patientId', 'uhid fullName phone')
      .populate('receivedBy', 'name role')
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getPaymentsForBill(billId: string) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }
  return Payment.find({ billId }).populate('receivedBy', 'name role').sort({ paidAt: -1 });
}

export async function recordPayment(
  input: {
    billId: string;
    amount: number;
    mode: PaymentMode;
    paidAt?: Date;
    reference?: string;
    idempotencyKey?: string;
    notes?: string;
  },
  receivedBy: string
) {
  if (input.idempotencyKey) {
    const existingByIdempotency = await Payment.findOne({ idempotencyKey: input.idempotencyKey });
    if (existingByIdempotency) {
      throw new AppError('Duplicate payment submission blocked.', 409);
    }
  }

  const bill = await Bill.findById(input.billId);
  if (!bill) {
    throw new AppError('Bill not found.', 404);
  }

  await recalculateAndSaveBill(bill);

  const amount = Math.trunc(input.amount);
  if (amount <= 0) {
    throw new AppError('Payment amount must be greater than zero.', 400, [
      { field: 'amount', message: 'Amount must be positive' },
    ]);
  }
  if (bill.outstandingBalance === 0) {
    throw new AppError('This bill is already fully paid.', 400);
  }
  if (amount > bill.outstandingBalance) {
    throw new AppError(
      'Payment amount cannot exceed the current outstanding balance.',
      400,
      [{ field: 'amount', message: 'Exceeds outstanding balance' }]
    );
  }

  const reference =
    input.reference?.trim().toUpperCase() ||
    (await generateDocumentCode('PAY', 'payment_ref', 6));

  const existingRef = await Payment.findOne({ reference });
  if (existingRef) {
    throw new AppError(`Payment reference ${reference} already exists.`, 409, [
      { field: 'reference', message: 'Duplicate payment reference' },
    ]);
  }

  // Atomically reserve payment room to block concurrent overpayment race conditions
  const reservedBill = await Bill.findOneAndUpdate(
    { _id: bill._id, outstandingBalance: { $gte: amount } },
    { $inc: { totalPaid: amount, outstandingBalance: -amount } },
    { new: true }
  );
  if (!reservedBill) {
    throw new AppError(
      'Payment amount cannot exceed the current outstanding balance.',
      400,
      [{ field: 'amount', message: 'Exceeds outstanding balance' }]
    );
  }

  let payment;
  try {
    payment = await Payment.create({
      billId: bill._id,
      patientId: bill.patientId,
      amount,
      mode: input.mode,
      paidAt: input.paidAt ?? new Date(),
      reference,
      idempotencyKey: input.idempotencyKey || null,
      notes: input.notes ?? '',
      receivedBy,
    });
  } catch (err) {
    // Compensate atomic balance reservation if payment insertion fails (e.g. duplicate idempotency/ref)
    await Bill.updateOne(
      { _id: bill._id },
      { $inc: { totalPaid: -amount, outstandingBalance: amount } }
    );
    throw err;
  }

  const nextStatus =
    reservedBill.totalPaid === 0
      ? 'Unpaid'
      : reservedBill.outstandingBalance === 0
        ? 'Paid'
        : 'Partially Paid';
  const updatedBill = await Bill.findByIdAndUpdate(
    bill._id,
    { $set: { paymentStatus: nextStatus } },
    { new: true }
  );

  const populatedPayment = await Payment.findById(payment._id)
    .populate('billId', 'billNumber grandTotal totalPaid outstandingBalance paymentStatus')
    .populate('patientId', 'uhid fullName phone')
    .populate('receivedBy', 'name role');

  return { payment: populatedPayment, bill: updatedBill ?? reservedBill };
}
