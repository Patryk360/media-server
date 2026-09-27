const express = require('express');
const fs = require('fs');
const path = require('path');
const mime = require('mime-types');
const sharp = require('sharp');
const si = require('systeminformation');
const mm = require('music-metadata');
const getAlbums = require('../utils/scanner');

module.exports = (mediaDir, upload) => {
  const router = express.Router();

  router.get('/api/media', (req, res) => {
    res.json({
      videos: getAlbums(mediaDir, 'videos', 'video/'),
      music: getAlbums(mediaDir, 'music', 'audio/'),
      photos: getAlbums(mediaDir, 'photos', 'image/')
    });
  });

  router.get('/api/sysinfo', async (req, res) => {
    try {
      const cpu = await si.cpuTemperature();
      const mem = await si.mem();
      const fsSize = await si.fsSize();
      res.json({ cpu, mem, fsSize });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/api/upload', upload.array('files'), (req, res) => {
    res.sendStatus(200);
  });

  router.post('/api/create-folder', (req, res) => {
    const { type, folderName } = req.body;
    if (!type || !folderName) return res.status(400).json({ error: 'Brakujące dane' });

    const newPath = path.join(mediaDir, type, folderName);
    
    if (!fs.existsSync(newPath)) {
      try {
        fs.mkdirSync(newPath, { recursive: true });
        res.sendStatus(200);
      } catch (err) {
        console.error('Błąd tworzenia folderu:', err.message);
        res.status(500).json({ error: 'Błąd serwera. Nie można utworzyć folderu.' });
      }
    } else {
      res.status(400).json({ error: 'Folder o takiej nazwie już istnieje.' });
    }
  });

  router.post('/api/rename-album', (req, res) => {
    const { type, oldName, newName } = req.body;
    if (!type || !oldName || !newName) return res.status(400).json({ error: 'Brakujące dane' });
    
    const oldPath = path.join(mediaDir, type, oldName);
    const newPath = path.join(mediaDir, type, newName);
    
    if (fs.existsSync(oldPath)) {
      try {
        fs.renameSync(oldPath, newPath);
        res.sendStatus(200);
      } catch (err) {
        console.error('Błąd zmiany nazwy:', err.message);
        res.status(500).json({ error: 'Folder jest zablokowany. Zatrzymaj odtwarzanie lub zamknij go w systemie Windows.' });
      }
    } else {
      res.status(404).json({ error: 'Folder nie istnieje.' });
    }
  });

  router.post('/api/move-file', (req, res) => {
    const { type, oldAlbum, newAlbum, filename } = req.body;
    if (!type || !oldAlbum || !newAlbum || !filename) return res.status(400).json({ error: 'Brakujące dane' });
    
    const oldPath = path.join(mediaDir, type, oldAlbum, filename);
    const newAlbumPath = path.join(mediaDir, type, newAlbum);
    const newPath = path.join(newAlbumPath, filename);
    
    if (fs.existsSync(oldPath)) {
      try {
        if (!fs.existsSync(newAlbumPath)) {
          fs.mkdirSync(newAlbumPath, { recursive: true });
        }
        
        try {
          fs.renameSync(oldPath, newPath);
        } catch (err) {
          if (err.code === 'EXDEV' || err.code === 'EPERM') {
            fs.copyFileSync(oldPath, newPath);
            fs.unlinkSync(oldPath);
          } else {
            throw err;
          }
        }
        res.sendStatus(200);
      } catch (err) {
        console.error('Błąd przenoszenia pliku:', err.message);
        res.status(500).json({ error: 'Plik jest w użyciu (zablokowany). Przełącz utwór przed przeniesieniem.' });
      }
    } else {
      res.status(404).json({ error: 'Plik nie istnieje.' });
    }
  });

  router.get('/api/thumb/:album/:filename', async (req, res) => {
    const { album, filename } = req.params;
    const filePath = path.join(mediaDir, 'photos', album, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Not found');
    }

    try {
      const buffer = await sharp(filePath)
        .resize(400, 400, { fit: 'cover' })
        .webp({ quality: 80 })
        .toBuffer();
        
      res.set('Content-Type', 'image/webp');
      res.send(buffer);
    } catch (error) {
      res.sendFile(filePath);
    }
  });

  router.get('/api/track-info/:album/:filename', async (req, res) => {
    const { album, filename } = req.params;
    const filePath = path.join(mediaDir, 'music', album, filename);
    if (!fs.existsSync(filePath)) return res.status(404).json({error: 'Not found'});
    try {
      const metadata = await mm.parseFile(filePath, { skipCovers: true });
      res.json({
        title: metadata.common.title || filename,
        artist: metadata.common.artist || 'Nieznany wykonawca',
        album: metadata.common.album || album
      });
    } catch (err) {
      res.json({ title: filename, artist: 'Nieznany wykonawca', album: album });
    }
  });

  router.get('/api/track-cover/:album/:filename', async (req, res) => {
    const { album, filename } = req.params;
    const filePath = path.join(mediaDir, 'music', album, filename);
    if (!fs.existsSync(filePath)) return res.status(404).send('Not found');
    try {
      const metadata = await mm.parseFile(filePath, { skipCovers: false });
      const picture = metadata.common.picture ? metadata.common.picture[0] : null;
      if (picture) {
        res.set('Content-Type', picture.format);
        res.send(picture.data);
      } else {
        res.status(404).send('No cover');
      }
    } catch (err) {
      res.status(404).send('Error');
    }
  });

  router.get('/stream/:type/:album/:filename', (req, res) => {
    const { type, album, filename } = req.params;
    const filePath = path.join(mediaDir, type, album, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).send('File not found');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;
    const contentType = mime.lookup(filePath) || 'application/octet-stream';

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      const fileStream = fs.createReadStream(filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType
      };

      res.writeHead(206, head);
      fileStream.pipe(res);
      
      req.on('close', () => {
        fileStream.destroy();
      });
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': contentType
      };
      res.writeHead(200, head);
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
      
      req.on('close', () => {
        fileStream.destroy();
      });
    }
  });

  return router;
};