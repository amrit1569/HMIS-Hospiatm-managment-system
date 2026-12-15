import { Request, Response } from 'express';
import * as billingService from '../services/billing.service';
import * as dischargeService from '../services/discharge.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listBills = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.listBills(req.query);
  return sendSuccess(res, 200, 'Bills retrieved successfully', result.items, result.meta);
});

export const createBill = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.createBill(req.body, req.user!.id);
  return sendSuccess(res, 201, 'Bill generated successfully', result);
});

export const getBill = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.getBillById(req.params.id);
  return sendSuccess(res, 200, 'Bill details retrieved', result);
});

export const addBillItem = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.addBillItem(req.params.id, req.body, req.user!.id);
  return sendSuccess(res, 201, 'Charge item added to bill', result);
});

export const updateBillItem = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.updateBillItem(req.params.id, req.params.itemId, req.body);
  return sendSuccess(res, 200, 'Bill line item updated', result);
});

export const deleteBillItem = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.deleteBillItem(req.params.id, req.params.itemId);
  return sendSuccess(res, 200, 'Bill line item removed', result);
});

export const updateBillFinancials = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.updateBillFinancials(req.params.id, req.body);
  return sendSuccess(res, 200, 'Bill discount/tax updated', result);
});

export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.listPayments(req.query);
  return sendSuccess(res, 200, 'Payments retrieved successfully', result.items, result.meta);
});

export const getBillPayments = asyncHandler(async (req: Request, res: Response) => {
  const payments = await billingService.getPaymentsForBill(req.params.id);
  return sendSuccess(res, 200, 'Bill payment history retrieved', payments);
});

export const recordPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await billingService.recordPayment(req.body, req.user!.id);
  return sendSuccess(res, 201, 'Payment recorded successfully', result);
});

export const listDischarges = asyncHandler(async (req: Request, res: Response) => {
  const result = await dischargeService.listDischarges(req.query);
  return sendSuccess(res, 200, 'Discharges retrieved successfully', result.items, result.meta);
});

export const createDischarge = asyncHandler(async (req: Request, res: Response) => {
  const discharge = await dischargeService.createDischarge(req.body, req.user!);
  return sendSuccess(res, 201, 'Patient discharged and bed released successfully', { discharge });
});
