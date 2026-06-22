import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/api-response';
import { ERROR_CODES, HTTP_STATUS } from '../constants/index';

const AVATAR_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ATTACHMENT_MIME = [
  // Images
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'image/bmp', 'image/tiff',
  // Documents
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Audio
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac', 'audio/flac',
  // Video
  'video/webm', 'video/mp4', 'video/ogg', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska',
];

// Stored extension is derived from the validated MIME type — never from the
// client-supplied filename. This prevents a file claiming an allowed MIME type
// from being stored (and later served) as .html/.js/etc.
const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif',
  'image/svg+xml': '.svg', 'image/bmp': '.bmp', 'image/tiff': '.tiff',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'audio/webm': '.weba', 'audio/ogg': '.ogg', 'audio/mp4': '.m4a', 'audio/mpeg': '.mp3',
  'audio/wav': '.wav', 'audio/aac': '.aac', 'audio/flac': '.flac',
  'video/webm': '.webm', 'video/mp4': '.mp4', 'video/ogg': '.ogv', 'video/quicktime': '.mov',
  'video/x-msvideo': '.avi', 'video/x-matroska': '.mkv',
};

function safeExt(mimeType: string, fallback: string): string {
  return EXT_BY_MIME[mimeType] ?? fallback;
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'avatars');
    ensureDir(dir);
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    cb(null, crypto.randomBytes(16).toString('hex') + safeExt(file.mimetype, '.jpg'));
  },
});

const attachmentStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'attachments');
    ensureDir(dir);
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    cb(null, crypto.randomBytes(20).toString('hex') + safeExt(file.mimetype, '.bin'));
  },
});

const avatarFilter = (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (AVATAR_MIME.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Only JPEG, PNG, WebP, or GIF images are allowed'));
};

const attachmentFilter = (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (ATTACHMENT_MIME.includes(file.mimetype)) cb(null, true);
  else cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: images, audio, video, PDF, and documents.`));
};

export const uploadAvatar = multer({
  storage: avatarStorage,
  fileFilter: avatarFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('avatar');

export const uploadAttachment = multer({
  storage: attachmentStorage,
  fileFilter: attachmentFilter,
  limits: { fileSize: 50 * 1024 * 1024 },
}).single('file');

// ── Magic-byte (file signature) validation ───────────────────────────────────
// The MIME type in a multipart request is client-supplied and trivially forged.
// After multer writes the file, sniff the leading bytes and confirm they match
// the claimed family. This is defence-in-depth on top of the MIME allow-list and
// the MIME-derived stored extension — a file claiming image/png must actually
// start with the PNG signature. Container formats whose signatures are
// ambiguous or absent (plain text, some office/av formats) are allowed through
// after the cheap checks below.
type Sig = { offset: number; bytes: number[] };
const SIGNATURES: Record<string, Sig[]> = {
  'image/jpeg': [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }],
  'image/png': [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47] }],
  'image/gif': [{ offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] }],
  'image/bmp': [{ offset: 0, bytes: [0x42, 0x4d] }],
  'image/webp': [{ offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] }], // RIFF (WEBP at offset 8)
  'application/pdf': [{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] }], // %PDF
  // ZIP-based office formats (docx/xlsx/pptx) start with PK\x03\x04
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [{ offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] }],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [{ offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] }],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': [{ offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] }],
  // Legacy OLE2 office docs
  'application/msword': [{ offset: 0, bytes: [0xd0, 0xcf, 0x11, 0xe0] }],
  'application/vnd.ms-excel': [{ offset: 0, bytes: [0xd0, 0xcf, 0x11, 0xe0] }],
  'application/vnd.ms-powerpoint': [{ offset: 0, bytes: [0xd0, 0xcf, 0x11, 0xe0] }],
};

export function matchesSignature(buf: Buffer, mime: string): boolean {
  const sigs = SIGNATURES[mime];
  if (!sigs) return true; // no signature on file for this type — rely on MIME allow-list
  return sigs.some(sig =>
    sig.bytes.every((b, i) => buf[sig.offset + i] === b)
  );
}

/** Express middleware: run AFTER a multer handler to verify the saved file's bytes. */
export function validateUploadedFile(req: Request, res: Response, next: NextFunction): void {
  const file = (req as Request & { file?: Express.Multer.File }).file;
  if (!file) return next();

  let header: Buffer;
  try {
    const fd = fs.openSync(file.path, 'r');
    header = Buffer.alloc(16);
    fs.readSync(fd, header, 0, 16, 0);
    fs.closeSync(fd);
  } catch {
    next();
    return;
  }

  if (!matchesSignature(header, file.mimetype)) {
    fs.unlink(file.path, () => { /* best-effort cleanup of the rejected file */ });
    sendError(
      res,
      ERROR_CODES.VALIDATION_ERROR,
      'File content does not match its declared type',
      HTTP_STATUS.BAD_REQUEST
    );
    return;
  }
  next();
}
