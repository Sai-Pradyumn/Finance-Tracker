import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { asyncHandler } from '../../utils/async-handler';
import { sendSuccess, sendError } from '../../utils/api-response';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';
import { processChat } from './ai-chat.service';

export class AiChatController {
  chat = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { message, history, approvedMutation } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      approvedMutation?: { action: string; data: Record<string, unknown> };
    };

    if (!approvedMutation && (!message || typeof message !== 'string' || message.trim().length === 0)) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'message is required', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    const result = await processChat(req.user.userId, {
      message: message?.trim() ?? '',
      history,
      approvedMutation,
    });

    sendSuccess(res, result);
  });
}
