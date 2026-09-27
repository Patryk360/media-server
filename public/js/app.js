import { renderAlbums } from './modules/ui.js';
import { initVideo } from './modules/video.js';
import { initMusic } from './modules/music.js';
import { initPhotos } from './modules/photos.js';
import { initSystem, updateUploadDropdown } from './modules/system.js';
import { initManage } from './modules/manage.js';

document.addEventListener('DOMContentLoaded', () => {
  const videoAlbumsView = document.getElementById('videoAlbumsView');
  const musicAlbumsView = document.getElementById('musicAlbumsView');
  const photoAlbumsView = document.getElementById('photoAlbumsView');

  const openVideoAlbum = initVideo();
  const openMusicAlbum = initMusic();
  const openPhotoAlbum = initPhotos();

  const loadMedia = async () => {
    try {
      const response = await fetch('/api/media');
      const data = await response.json();

      renderAlbums(data.videos || [], videoAlbumsView, 'videos', openVideoAlbum);
      renderAlbums(data.music || [], musicAlbumsView, 'music', openMusicAlbum);
      renderAlbums(data.photos || [], photoAlbumsView, 'photos', openPhotoAlbum);
      
      updateUploadDropdown(data);
    } catch (err) {
      console.error(err);
    }
  };

  initSystem(loadMedia);
  initManage(loadMedia);
  loadMedia();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.error(err);
    });
  });
}