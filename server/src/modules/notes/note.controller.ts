import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { sendSuccess, sendCreated, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { NoteRepository } from './note.repository';
import { HTTP_STATUS, ERROR_CODES } from '../../constants/index';

const repo = new NoteRepository();

export class NoteController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const notes = await repo.findAll(req.user.userId);
    sendSuccess(res, notes);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const note = await repo.create(req.user.userId, req.body);
    sendCreated(res, note);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const note = await repo.update(req.user.userId, req.params['id'] ?? '', req.body);
    if (!note) { sendError(res, ERROR_CODES.NOT_FOUND, 'Note not found', HTTP_STATUS.NOT_FOUND); return; }
    sendSuccess(res, note);
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const note = await repo.softDelete(req.user.userId, req.params['id'] ?? '');
    if (!note) { sendError(res, ERROR_CODES.NOT_FOUND, 'Note not found', HTTP_STATUS.NOT_FOUND); return; }
    sendSuccess(res, null, 'Note deleted');
  });
}
