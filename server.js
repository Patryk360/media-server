require('dotenv').config({ quiet: true });
const express = require('express');
const fs = require('fs');
const path = require('path');
const basicAuth = require('express-basic-auth');
const multer = require('multer');
const apiRoutes = require('./routes/api');

const app = express();
const serverPort = process.env.PORT || 8080;
const mediaDir = path.join(__dirname, 'media');
const authUser = process.env.ADMIN_USERNAME || 'admin';
const authPass = process.env.ADMIN_PASSWORD || 'admin';

const authUsers = {};
authUsers[authUser] = authPass;

app.use(basicAuth({
  users: authUsers,
  challenge: true,
  realm: 'RPi5MediaCenter'
}));

const storageConfig = multer.diskStorage({
  destination: (req, file, cb) => {
    const typeDir = path.join(mediaDir, req.body.mediaType, req.body.albumName);
    if (!fs.existsSync(typeDir)) {
      fs.mkdirSync(typeDir, { recursive: true });
    }
    cb(null, typeDir);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});
const upload = multer({ storage: storageConfig });

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use('/media', express.static(mediaDir));

app.use('/', apiRoutes(mediaDir, upload));

app.listen(serverPort, '0.0.0.0', () => {
  console.log(`Server listening on port ${serverPort}`);
});