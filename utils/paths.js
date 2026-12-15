const path = require('path');
const mime = require('mime-types');

const MEDIA_TYPES = ['videos', 'music', 'photos'];

const ALLOWED_EXTENSIONS = {
  videos: ['.mp4', '.mkv', '.webm', '.mov', '.avi', '.m4v', '.mpg', '.mpeg', '.wmv', '.flv', '.3gp', '.ts', '.vtt'],
  music: ['.mp3', '.flac', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.opus', '.wma', '.aif', '.aiff'],
  photos: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.avif', '.heic', '.heif', '.tif', '.tiff']
};

const isValidType = (type) => MEDIA_TYPES.includes(type);

const isValidSegment = (segment) => {
  if (typeof segment !== 'string') return false;
  if (segment.length === 0 || segment !== segment.trim()) return false;
  if (segment === '.' || segment === '..') return false;
  if (segment.includes('/') || segment.includes('\\') || segment.includes('\0')) return false;
  if (/[\u0000-\u001f\u007f]/.test(segment)) return false;
  if (Buffer.byteLength(segment, 'utf8') > 255) return false;
  return true;
};

const resolveMediaPath = (mediaDir, ...segments) => {
  if (segments.length === 0) return null;
  if (!segments.every(isValidSegment)) return null;
  const basePath = path.resolve(mediaDir);
  const resolvedPath = path.resolve(basePath, ...segments);
  if (resolvedPath !== basePath && !resolvedPath.startsWith(basePath + path.sep)) return null;
  return resolvedPath;
};

const sanitizeFilename = (filename) => {
  if (typeof filename !== 'string') return null;
  const normalizedName = filename.replace(/\\/g, '/');
  const baseName = path.posix.basename(normalizedName).trim();
  if (!isValidSegment(baseName)) return null;
  return baseName;
};

const getExtension = (filename) => path.extname(filename).toLowerCase();

const isAllowedUpload = (type, filename) => {
  if (!isValidType(type) || typeof filename !== 'string') return false;
  return ALLOWED_EXTENSIONS[type].includes(getExtension(filename));
};

const MEDIA_MIME_PREFIXES = {
  videos: 'video/',
  music: 'audio/',
  photos: 'image/'
};

const isServableMediaFile = (type, filename) => {
  if (!isValidType(type) || typeof filename !== 'string') return false;
  if (filename.startsWith('.')) return false;
  const extension = getExtension(filename);
  if (extension === '.svg') return false;
  if (type === 'videos' && extension === '.vtt') return true;
  if (ALLOWED_EXTENSIONS[type].includes(extension)) return true;
  const mimeType = mime.lookup(filename);
  return Boolean(mimeType && mimeType.startsWith(MEDIA_MIME_PREFIXES[type]));
};

module.exports = {
  MEDIA_TYPES,
  ALLOWED_EXTENSIONS,
  isValidType,
  isValidSegment,
  resolveMediaPath,
  sanitizeFilename,
  getExtension,
  isAllowedUpload,
  isServableMediaFile
};
