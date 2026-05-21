import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { ReportService } from './report.service';
import { sendSuccess, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const reportService = new ReportService();

export class ReportController {
  monthly = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const now = new Date();
    const year = parseInt(req.query['year'] as string ?? String(now.getFullYear()), 10);
    const month = parseInt(req.query['month'] as string ?? String(now.getMonth() + 1), 10);

    if (month < 1 || month > 12) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Month must be between 1 and 12', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    const report = await reportService.getMonthlyReport(req.user.userId, year, month);
    sendSuccess(res, report);
  });

  yearly = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const now = new Date();
    const year = parseInt(req.query['year'] as string ?? String(now.getFullYear()), 10);
    const report = await reportService.getYearlyReport(req.user.userId, year);
    sendSuccess(res, report);
  });

  exportCSV = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { startDate: startStr, endDate: endStr, type } = req.query as {
      startDate?: string;
      endDate?: string;
      type?: string;
    };

    if (!startStr || !endStr) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'startDate and endDate are required', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    const exportType = (['expenses', 'income', 'all'].includes(type ?? '') ? type : 'all') as 'expenses' | 'income' | 'all';
    const startDate = new Date(startStr);
    const endDate = new Date(endStr);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid date format', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    const csv = await reportService.exportToCSV(req.user.userId, startDate, endDate, exportType);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="finance-report-${startStr}-${endStr}.csv"`);
    res.status(HTTP_STATUS.OK).send(csv);
  });
}
