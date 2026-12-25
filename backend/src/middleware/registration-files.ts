import type { RequestHandler } from 'express';
import multer from 'multer';
import { AppError } from '../utils/AppError';
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 3,
    fileSize: 5 * 1024 * 1024,
    fields: 7,
    fieldSize: 1024,
    parts: 11,
  },
}).array('documents', 3);

export const parseRegistrationFiles: RequestHandler = (req, res, next) => {
  upload(req, res, (err) =>
    next(
      err
        ? new AppError(
            400,
            'Select up to three documents, each 5 MB or smaller.'
          )
        : undefined
    )
  );
};

export function documentType(buffer: Buffer) {
  if (
    buffer.subarray(0, 5).toString('ascii') === '%PDF-' &&
    buffer.subarray(-1024).includes('%%EOF')
  )
    return 'application/pdf';
  if (
    buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    buffer.subarray(-12).includes('IEND')
  )
    return 'image/png';
  if (
    buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255])) &&
    buffer.subarray(-2).equals(Buffer.from([255, 217]))
  )
    return 'image/jpeg';
  throw new AppError(400, 'Upload a valid PDF, JPG or PNG document.');
}
