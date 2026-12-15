const express = require('express');
const fs = require('fs');
const fsPromises = require('fs/promises');
const mime = require('mime-types');
const sharp = require('sharp');
const si = require('systeminformation');
const getAlbums = require('../utils/scanner');
const { parseRange } = require('../utils/range');
const { isAllowedUpload, isValidSegment, isValidType, resolveMediaPath } = require('../utils/paths');

let musicMetadataPromise = null;

const loadMusicMetadata = () => {
  if (!musicMetadataPromise) {
    musicMetadataPromise = import('music-metadata');
  }
  return musicMetadataPromise;
};

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const sendError = (res, statusCode, message) => res.status(statusCode).json({ error: message });

const getFileStat = async (filePath) => {
  try {
    const stat = await fsPromises.stat(filePath);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
};

const getDirectoryStat = async (dirPath) => {
  try {
    const stat = await fsPromises.stat(dirPath);
    return stat.isDirectory() ? stat : null;
  } catch {
    return null;
  }
};

const pathExists = async (targetPath) => {
  try {
    await fsPromises.lstat(targetPath);
    return true;
  } catch {
    return false;
  }
};

const buildEtag = (stat) => `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;

const setCacheHeaders = (res, etag) => {
  res.set('ETag', etag);
  res.set('Cache-Control', 'private, max-age=3600');
};

const isNotModified = (req, etag) => {
  const ifNoneMatch = req.headers['if-none-match'];
  if (!ifNoneMatch) return false;
  return ifNoneMatch.split(',').map((value) => value.trim()).includes(etag);
};

const resolveTypedFile = (mediaDir, type, albumName, filename) => {
  if (!isValidType(type) || !isValidSegment(albumName) || !isValidSegment(filename)) return null;
  if (!isAllowedUpload(type, filename)) return null;
  return resolveMediaPath(mediaDir, type, albumName, filename);
};

module.exports = (mediaDir, upload) => {
  const router = express.Router();
  let sysinfoCache = null;
  let sysinfoCacheExpiresAt = 0;

  router.get('/api/media', asyncRoute(async (req, res) => {
    const [videos, music, photos] = await Promise.all([
      getAlbums(mediaDir, 'videos', 'video/'),
      getAlbums(mediaDir, 'music', 'audio/'),
      getAlbums(mediaDir, 'photos', 'image/')
    ]);
    res.json({ videos, music, photos });
  }));

  router.get('/api/sysinfo', asyncRoute(async (req, res) => {
    if (sysinfoCache && sysinfoCacheExpiresAt > Date.now()) {
      res.json(sysinfoCache);
      return;
    }
    const [cpuTemperature, memory, fileSystems] = await Promise.all([
      si.cpuTemperature(),
      si.mem(),
      si.fsSize()
    ]);
    const rootDrive = fileSystems.find((drive) => drive.mount === '/');
    const largestDrive = [...fileSystems].sort((leftDrive, rightDrive) => rightDrive.size - leftDrive.size)[0];
    const mainDrive = rootDrive || largestDrive || { used: 0, size: 0, mount: '' };
    sysinfoCache = {
      cpu: { main: cpuTemperature.main || 0 },
      mem: { active: memory.active, total: memory.total },
      storage: { used: mainDrive.used, size: mainDrive.size, mount: mainDrive.mount }
    };
    sysinfoCacheExpiresAt = Date.now() + 5000;
    res.json(sysinfoCache);
  }));

  router.post('/api/upload', (req, res, next) => {
    upload.array('files')(req, res, async (uploadError) => {
      if (uploadError) {
        const writtenFiles = Array.isArray(req.files) ? req.files : [];
        await Promise.all(writtenFiles.map((file) => fsPromises.unlink(file.path).catch(() => {})));
        next(uploadError);
        return;
      }
      if (!Array.isArray(req.files) || req.files.length === 0) {
        sendError(res, 400, 'Nie wybrano plików do wgrania.');
        return;
      }
      res.json({ uploaded: req.files.map((file) => file.filename) });
    });
  });

  router.post('/api/create-folder', asyncRoute(async (req, res) => {
    const { type, folderName } = req.body || {};
    if (!isValidType(type) || !isValidSegment(folderName)) {
      sendError(res, 400, 'Nieprawidłowy typ lub nazwa folderu.');
      return;
    }
    const typePath = resolveMediaPath(mediaDir, type);
    const newPath = resolveMediaPath(mediaDir, type, folderName);
    await fsPromises.mkdir(typePath, { recursive: true });
    try {
      await fsPromises.mkdir(newPath);
    } catch (error) {
      if (error.code === 'EEXIST') {
        sendError(res, 409, 'Folder o takiej nazwie już istnieje.');
        return;
      }
      throw error;
    }
    res.sendStatus(200);
  }));

  router.post('/api/rename-album', asyncRoute(async (req, res) => {
    const { type, oldName, newName } = req.body || {};
    if (!isValidType(type) || !isValidSegment(oldName) || !isValidSegment(newName)) {
      sendError(res, 400, 'Nieprawidłowy typ lub nazwa folderu.');
      return;
    }
    if (oldName === newName) {
      res.sendStatus(200);
      return;
    }
    const oldPath = resolveMediaPath(mediaDir, type, oldName);
    const newPath = resolveMediaPath(mediaDir, type, newName);
    if (!await getDirectoryStat(oldPath)) {
      sendError(res, 404, 'Folder nie istnieje.');
      return;
    }
    if (await pathExists(newPath)) {
      sendError(res, 409, 'Folder o takiej nazwie już istnieje.');
      return;
    }
    try {
      await fsPromises.rename(oldPath, newPath);
    } catch (error) {
      console.error('Błąd zmiany nazwy:', error.message);
      sendError(res, 500, 'Nie udało się zmienić nazwy folderu. Zatrzymaj odtwarzanie i spróbuj ponownie.');
      return;
    }
    res.sendStatus(200);
  }));

  router.post('/api/move-file', asyncRoute(async (req, res) => {
    const { type, oldAlbum, newAlbum, filename } = req.body || {};
    if (!isValidType(type) || !isValidSegment(oldAlbum) || !isValidSegment(newAlbum) || !isValidSegment(filename)) {
      sendError(res, 400, 'Nieprawidłowe dane przenoszenia pliku.');
      return;
    }
    if (!isAllowedUpload(type, filename)) {
      sendError(res, 400, 'Ten typ pliku nie jest dozwolony dla wybranej kategorii.');
      return;
    }
    const oldPath = resolveMediaPath(mediaDir, type, oldAlbum, filename);
    const newAlbumPath = resolveMediaPath(mediaDir, type, newAlbum);
    const newPath = resolveMediaPath(mediaDir, type, newAlbum, filename);
    if (!await getFileStat(oldPath)) {
      sendError(res, 404, 'Plik nie istnieje.');
      return;
    }
    await fsPromises.mkdir(newAlbumPath, { recursive: true });
    if (await pathExists(newPath)) {
      sendError(res, 409, 'Plik o takiej nazwie już istnieje w folderze docelowym.');
      return;
    }
    try {
      await fsPromises.rename(oldPath, newPath);
    } catch (error) {
      if (error.code === 'EXDEV' || error.code === 'EPERM') {
        try {
          await fsPromises.copyFile(oldPath, newPath, fs.constants.COPYFILE_EXCL);
          await fsPromises.unlink(oldPath);
        } catch (copyError) {
          await fsPromises.unlink(newPath).catch(() => {});
          if (copyError.code === 'EEXIST') {
            sendError(res, 409, 'Plik o takiej nazwie już istnieje w folderze docelowym.');
            return;
          }
          throw copyError;
        }
      } else {
        console.error('Błąd przenoszenia pliku:', error.message);
        sendError(res, 500, 'Nie udało się przenieść pliku. Przełącz utwór i spróbuj ponownie.');
        return;
      }
    }
    res.sendStatus(200);
  }));

  router.get('/api/thumb/:album/:filename', asyncRoute(async (req, res) => {
    const { album, filename } = req.params;
    const filePath = resolveTypedFile(mediaDir, 'photos', album, filename);
    if (!filePath) {
      sendError(res, 400, 'Nieprawidłowa ścieżka pliku.');
      return;
    }
    const stat = await getFileStat(filePath);
    if (!stat) {
      sendError(res, 404, 'Nie znaleziono pliku.');
      return;
    }
    const etag = buildEtag(stat);
    setCacheHeaders(res, etag);
    if (isNotModified(req, etag)) {
      res.sendStatus(304);
      return;
    }
    try {
      const buffer = await sharp(filePath, { limitInputPixels: 100000000, animated: false })
        .rotate()
        .resize(400, 400, { fit: 'cover' })
        .webp({ quality: 80 })
        .toBuffer();
      res.set('Content-Type', 'image/webp');
      res.set('Content-Length', buffer.length);
      res.send(buffer);
    } catch {
      sendError(res, 415, 'Nie udało się utworzyć miniatury dla tego pliku.');
    }
  }));

  router.get('/api/track-info/:album/:filename', asyncRoute(async (req, res) => {
    const { album, filename } = req.params;
    const filePath = resolveTypedFile(mediaDir, 'music', album, filename);
    if (!filePath) {
      sendError(res, 400, 'Nieprawidłowa ścieżka pliku.');
      return;
    }
    const stat = await getFileStat(filePath);
    if (!stat) {
      sendError(res, 404, 'Nie znaleziono pliku.');
      return;
    }
    const etag = buildEtag(stat);
    setCacheHeaders(res, etag);
    if (isNotModified(req, etag)) {
      res.sendStatus(304);
      return;
    }
    try {
      const musicMetadata = await loadMusicMetadata();
      const metadata = await musicMetadata.parseFile(filePath, { skipCovers: true });
      res.json({
        title: metadata.common.title || filename,
        artist: metadata.common.artist || 'Nieznany wykonawca',
        album: metadata.common.album || album
      });
    } catch {
      res.json({ title: filename, artist: 'Nieznany wykonawca', album });
    }
  }));

  router.get('/api/track-cover/:album/:filename', asyncRoute(async (req, res) => {
    const { album, filename } = req.params;
    const filePath = resolveTypedFile(mediaDir, 'music', album, filename);
    if (!filePath) {
      sendError(res, 400, 'Nieprawidłowa ścieżka pliku.');
      return;
    }
    const stat = await getFileStat(filePath);
    if (!stat) {
      sendError(res, 404, 'Nie znaleziono pliku.');
      return;
    }
    const etag = buildEtag(stat);
    setCacheHeaders(res, etag);
    if (isNotModified(req, etag)) {
      res.sendStatus(304);
      return;
    }
    try {
      const musicMetadata = await loadMusicMetadata();
      const metadata = await musicMetadata.parseFile(filePath, { skipCovers: false });
      const picture = metadata.common.picture ? metadata.common.picture[0] : null;
      if (!picture) {
        sendError(res, 404, 'Brak okładki.');
        return;
      }
      const pictureFormat = /^image\/[a-z0-9.+-]+$/i.test(picture.format) ? picture.format : 'application/octet-stream';
      res.set('Content-Type', pictureFormat);
      res.set('Content-Length', picture.data.length);
      res.send(Buffer.from(picture.data));
    } catch {
      sendError(res, 404, 'Brak okładki.');
    }
  }));

  router.get('/stream/:type/:album/:filename', asyncRoute(async (req, res) => {
    const { type, album, filename } = req.params;
    const filePath = resolveTypedFile(mediaDir, type, album, filename);
    if (!filePath) {
      sendError(res, 400, 'Nieprawidłowa ścieżka pliku.');
      return;
    }
    const stat = await getFileStat(filePath);
    if (!stat) {
      sendError(res, 404, 'Nie znaleziono pliku.');
      return;
    }
    const fileSize = stat.size;
    const contentType = mime.lookup(filePath) || 'application/octet-stream';
    const etag = buildEtag(stat);
    res.set('Accept-Ranges', 'bytes');
    res.set('Content-Type', contentType);
    setCacheHeaders(res, etag);
    res.set('Last-Modified', stat.mtime.toUTCString());
    const range = parseRange(req.headers.range, fileSize);
    if (range?.invalid) {
      res.set('Content-Range', `bytes */${fileSize}`);
      sendError(res, 416, 'Nieprawidłowy zakres pliku.');
      return;
    }
    if (!range && isNotModified(req, etag)) {
      res.sendStatus(304);
      return;
    }
    const start = range ? range.start : 0;
    const end = range ? range.end : fileSize - 1;
    if (range) {
      res.status(206);
      res.set('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    }
    res.set('Content-Length', fileSize === 0 ? 0 : end - start + 1);
    if (req.method === 'HEAD' || fileSize === 0) {
      res.end();
      return;
    }
    const fileStream = fs.createReadStream(filePath, { start, end });
    fileStream.on('error', (streamError) => {
      console.error('Błąd strumieniowania pliku:', streamError.message);
      if (!res.headersSent) {
        sendError(res, 500, 'Nie udało się odczytać pliku.');
      } else {
        res.destroy(streamError);
      }
    });
    req.on('close', () => {
      fileStream.destroy();
    });
    fileStream.pipe(res);
  }));

  return router;
};
