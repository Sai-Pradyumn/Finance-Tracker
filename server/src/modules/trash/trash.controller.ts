import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthenticatedRequest } from '../../types/index';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { TRASH_REGISTRY, getTrashEntry } from './trash.registry';

export class TrashController {
  listAll = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = new Types.ObjectId(req.user.userId);

    const results = await Promise.all(
      TRASH_REGISTRY.map(async ({ type, model }) => {
        const items = await model.find({ userId, isDeleted: true }).sort({ deletedAt: -1 }).lean();
        return { type, items };
      })
    );

    const grouped = results.reduce<Record<string, unknown[]>>((acc, { type, items }) => {
      if (items.length > 0) acc[type] = items;
      return acc;
    }, {});

    const totalCount = results.reduce((sum, { items }) => sum + items.length, 0);

    sendSuccess(res, { grouped, totalCount });
  });

  restore = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { type, id } = req.params;
    const userId = new Types.ObjectId(req.user.userId);

    const entry = getTrashEntry(type ?? '');
    if (!entry) {
      res.status(400).json({ success: false, error: { code: 'INVALID_TYPE', message: 'Invalid type' } });
      return;
    }

    const doc = await entry.model.findOneAndUpdate(
      { _id: id, userId, isDeleted: true },
      { $set: { isDeleted: false }, $unset: { deletedAt: '' } },
      { new: true }
    );

    if (!doc) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Item not found in trash' } });
      return;
    }

    sendSuccess(res, doc, 'Restored successfully');
  });

  permanentDelete = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { type, id } = req.params;
    const userId = new Types.ObjectId(req.user.userId);

    const entry = getTrashEntry(type ?? '');
    if (!entry) {
      res.status(400).json({ success: false, error: { code: 'INVALID_TYPE', message: 'Invalid type' } });
      return;
    }

    const doc = await entry.model.findOneAndDelete({ _id: id, userId, isDeleted: true });

    if (!doc) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Item not found in trash' } });
      return;
    }

    sendSuccess(res, null, 'Permanently deleted');
  });

  emptyTrash = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = new Types.ObjectId(req.user.userId);

    await Promise.all(
      TRASH_REGISTRY.map(({ model }) => model.deleteMany({ userId, isDeleted: true }))
    );

    sendSuccess(res, null, 'Trash emptied');
  });
}
