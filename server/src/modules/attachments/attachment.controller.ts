import { Response } from 'express';
import path from 'path';
import fs from 'fs';
import { AuthenticatedRequest } from '../../types/index';
import { AttachmentRepository } from './attachment.repository';
import { AttachmentEntityType } from './attachment.model';
import { sendSuccess, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { HTTP_STATUS, ERROR_CODES } from '../../constants/index';

const repo = new AttachmentRepository();

const VALID_TYPES: AttachmentEntityType[] = ['expense', 'income', 'transfer', 'note', 'vault', 'workspace'];

export class AttachmentController {
  upload = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const file = req.file;
    if (!file) return sendError(res, ERROR_CODES.VALIDATION_ERROR, 'No file uploaded', HTTP_STATUS.BAD_REQUEST);

    const { entityType, entityId } = req.body as { entityType: string; entityId: string };
    if (!VALID_TYPES.includes(entityType as AttachmentEntityType) || !entityId) {
      fs.unlink(file.path, () => {});
      return sendError(res, ERROR_CODES.VALIDATION_ERROR, 'entityType and entityId are required', HTTP_STATUS.BAD_REQUEST);
    }

    const userId = req.user!.userId;
    const url = `/uploads/attachments/${file.filename}`;
    const attachment = await repo.create({
      userId: userId as never,
      entityType: entityType as AttachmentEntityType,
      entityId: entityId as never,
      originalName: file.originalname,
      storedName: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      url,
    });

    return sendSuccess(res, attachment, 'Attachment uploaded', HTTP_STATUS.CREATED);
  });

  listByEntity = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { entityType, entityId } = req.params as { entityType: string; entityId: string };
    if (!VALID_TYPES.includes(entityType as AttachmentEntityType)) {
      return sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid entity type', HTTP_STATUS.BAD_REQUEST);
    }
    const attachments = await repo.findByEntity(req.user!.userId, entityType as AttachmentEntityType, entityId);
    return sendSuccess(res, attachments);
  });

  listAll = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const attachments = await repo.findAllByUser(req.user!.userId);
    return sendSuccess(res, attachments);
  });

  move = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = req.params['id']!;
    const { entityType, entityId } = req.body as { entityType: string; entityId: string };
    if (!VALID_TYPES.includes(entityType as AttachmentEntityType) || !entityId) {
      return sendError(res, ERROR_CODES.VALIDATION_ERROR, 'entityType and entityId required', HTTP_STATUS.BAD_REQUEST);
    }
    const att = await repo.move(id, req.user!.userId, entityType as AttachmentEntityType, entityId);
    if (!att) return sendError(res, ERROR_CODES.NOT_FOUND, 'Attachment not found', HTTP_STATUS.NOT_FOUND);
    return sendSuccess(res, att, 'Attachment moved');
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = req.params['id']!;
    const att = await repo.findById(id, req.user!.userId);
    if (!att) return sendError(res, ERROR_CODES.NOT_FOUND, 'Attachment not found', HTTP_STATUS.NOT_FOUND);

    const filePath = path.join(process.cwd(), 'uploads', 'attachments', att.storedName);
    fs.unlink(filePath, () => { /* intentional — file may already be gone */ });
    await repo.delete(id, req.user!.userId);

    return sendSuccess(res, null, 'Attachment deleted');
  });
}
