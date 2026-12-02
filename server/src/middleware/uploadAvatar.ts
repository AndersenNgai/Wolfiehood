/**
 * uploadAvatar.ts
 *
 * A link in the chain for routes that allow avatar uploads. JSON
 * cannot carry a file, so the client sends multipart/form-data instead, and
 * multer reads it. It leaves the image's bytes in req.file.buffer (memory
 * storage, since they go straight into PostgreSQL), or passes on an error if the
 * file is too large or not an image we accept.
 */
import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { AVATAR_TYPES, MAX_AVATAR_BYTES } from '@wolfiehood/shared';
import { HttpError } from './errorHandlers';

const parseAvatar = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
    fileFilter(_req, file, accept) {
        if (AVATAR_TYPES.includes(file.mimetype)) {
            accept(null, true);
        } else {
            accept(new HttpError(400, 'An avatar must be a PNG, JPEG or WebP image.'));
        }
    }
}).single('avatar');

/** Parse the multipart file, then check its bytes rather than trusting its MIME header. */
export function uploadAvatar(req: Request, res: Response, next: NextFunction): void {
    parseAvatar(req, res, (error) => {
        if (error) {
            next(error);
            return;
        }
        if (req.file && !matchesImageType(req.file.buffer, req.file.mimetype)) {
            next(new HttpError(400, 'Avatar file contents do not match a supported image type.'));
            return;
        }
        next();
    });
}

function matchesImageType(bytes: Buffer, mimeType: string): boolean {
    if (mimeType === 'image/png') {
        return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    if (mimeType === 'image/jpeg') {
        return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (mimeType === 'image/webp') {
        return bytes.length >= 12
            && bytes.toString('ascii', 0, 4) === 'RIFF'
            && bytes.toString('ascii', 8, 12) === 'WEBP';
    }
    return false;
}