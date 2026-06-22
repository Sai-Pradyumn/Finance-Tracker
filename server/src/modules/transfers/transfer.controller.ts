import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { TransferService } from './transfer.service';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const transferService = new TransferService();

export class TransferController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { transfers, pagination, summary } = await transferService.getTransfers(
      req.user.userId,
      req.query as Record<string, string | undefined>
    );
    sendSuccess(res, transfers, undefined, HTTP_STATUS.OK, pagination, summary);
  });

  getById = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const transfer = await transferService.getTransferById(req.user.userId, req.params['id'] ?? '');
      sendSuccess(res, transfer);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const transfer = await transferService.createTransfer(req.user.userId, req.body);
    sendCreated(res, transfer, 'Transfer recorded successfully');
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const transfer = await transferService.updateTransfer(req.user.userId, req.params['id'] ?? '', req.body);
      sendSuccess(res, transfer, 'Transfer updated successfully');
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      await transferService.deleteTransfer(req.user.userId, req.params['id'] ?? '');
      sendNoContent(res);
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFoundError') {
        sendError(res, ERROR_CODES.NOT_FOUND, error.message, HTTP_STATUS.NOT_FOUND);
        return;
      }
      throw error;
    }
  });
}
