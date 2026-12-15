const fs = require('fs');
const fsPromises = require('fs/promises');
const path = require('path');
const multer = require('multer');
const { isAllowedUpload, isValidSegment, isValidType, resolveMediaPath, sanitizeFilename } = require('./paths');

const createUploadError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getUniqueFilename = (destinationDir, filename, reservedNames) => {
  const extension = path.extname(filename);
  const baseName = extension ? filename.slice(0, -extension.length) : filename;
  let candidateName = filename;
  let suffix = 1;
  while (reservedNames.has(candidateName) || fs.existsSync(path.join(destinationDir, candidateName))) {
    candidateName = `${baseName} (${suffix})${extension}`;
    suffix += 1;
  }
  reservedNames.add(candidateName);
  return candidateName;
};

const validateUploadTarget = (mediaDir, req) => {
  const mediaType = req.body?.mediaType;
  const albumName = req.body?.albumName;
  if (!isValidType(mediaType) || !isValidSegment(albumName)) return null;
  return resolveMediaPath(mediaDir, mediaType, albumName);
};

const createUpload = (mediaDir, options = {}) => {
  const maxFileSize = options.maxFileSize || 2 * 1024 * 1024 * 1024;
  const maxFiles = options.maxFiles || 50;
  const storage = multer.diskStorage({
    destination: (req, file, callback) => {
      const destinationDir = validateUploadTarget(mediaDir, req);
      if (!destinationDir) {
        callback(createUploadError('Nieprawidłowy typ lub nazwa folderu.', 400));
        return;
      }
      fsPromises.mkdir(destinationDir, { recursive: true })
        .then(() => callback(null, destinationDir))
        .catch(callback);
    },
    filename: (req, file, callback) => {
      const destinationDir = validateUploadTarget(mediaDir, req);
      const cleanFilename = sanitizeFilename(file.originalname);
      if (!destinationDir || !cleanFilename) {
        callback(createUploadError('Nieprawidłowa nazwa pliku.', 400));
        return;
      }
      if (!req.reservedUploadNames) req.reservedUploadNames = new Set();
      callback(null, getUniqueFilename(destinationDir, cleanFilename, req.reservedUploadNames));
    }
  });
  const fileFilter = (req, file, callback) => {
    const mediaType = req.body?.mediaType;
    const cleanFilename = sanitizeFilename(file.originalname);
    if (!validateUploadTarget(mediaDir, req)) {
      callback(createUploadError('Nieprawidłowy typ lub nazwa folderu.', 400));
      return;
    }
    if (!cleanFilename || !isAllowedUpload(mediaType, cleanFilename)) {
      callback(createUploadError('Ten typ pliku nie jest dozwolony dla wybranej kategorii.', 400));
      return;
    }
    callback(null, true);
  };
  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: maxFileSize,
      files: maxFiles,
      fields: 10,
      fieldSize: 1024 * 1024,
      parts: maxFiles + 10
    }
  });
};

module.exports = { createUpload, createUploadError };
