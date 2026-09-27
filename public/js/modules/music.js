import { setActiveItem } from './ui.js';
import { triggerRename, triggerMove } from './manage.js';

export const initMusic = () => {
  const audioPlayer = document.getElementById('mainAudioPlayer');
  const stickyPlayerContainer = document.getElementById('stickyPlayerContainer');
  const closeStickyPlayerBtn = document.getElementById('closeStickyPlayerBtn');
  const globalAudioTitle = document.getElementById('globalAudioTitle');
  const globalAudioArtist = document.getElementById('globalAudioArtist');
  const globalMusicCoverArt = document.getElementById('globalMusicCoverArt');
  const globalMusicDefaultIcon = document.getElementById('globalMusicDefaultIcon');
  const musicList = document.getElementById('musicList');
  const musicAlbumsView = document.getElementById('musicAlbumsView');
  const musicInsideAlbumView = document.getElementById('musicInsideAlbumView');
  const currentMusicAlbumTitle = document.getElementById('currentMusicAlbumTitle');
  const backToMusicAlbumsBtn = document.getElementById('backToMusicAlbumsBtn');
  const musicSearchInput = document.getElementById('musicSearchInput');
  const autoplaySwitch = document.getElementById('autoplaySwitch');
  const playerPrevBtn = document.getElementById('playerPrevBtn');
  const playerNextBtn = document.getElementById('playerNextBtn');
  const renameBtn = document.getElementById('renameMusicAlbumBtn');

  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      triggerRename('music', currentMusicAlbumTitle.textContent);
    });
  }

  const playNextTrack = () => {
    const activeWrapper = musicList.querySelector('.active');
    if (activeWrapper) {
      let nextWrapper = activeWrapper.nextElementSibling;
      while (nextWrapper) {
        if (window.getComputedStyle(nextWrapper).display !== 'none') {
          break;
        }
        nextWrapper = nextWrapper.nextElementSibling;
      }
      if (nextWrapper) {
        nextWrapper.querySelector('.play-btn').click();
      }
    }
  };

  const playPrevTrack = () => {
    const activeWrapper = musicList.querySelector('.active');
    if (activeWrapper) {
      let prevWrapper = activeWrapper.previousElementSibling;
      while (prevWrapper) {
        if (window.getComputedStyle(prevWrapper).display !== 'none') {
          break;
        }
        prevWrapper = prevWrapper.previousElementSibling;
      }
      if (prevWrapper) {
        prevWrapper.querySelector('.play-btn').click();
      }
    }
  };

  if (playerNextBtn) playerNextBtn.addEventListener('click', playNextTrack);
  if (playerPrevBtn) playerPrevBtn.addEventListener('click', playPrevTrack);

  if ('mediaSession' in navigator && audioPlayer) {
    navigator.mediaSession.setActionHandler('play', () => audioPlayer.play());
    navigator.mediaSession.setActionHandler('pause', () => audioPlayer.pause());
    navigator.mediaSession.setActionHandler('nexttrack', playNextTrack);
    navigator.mediaSession.setActionHandler('previoustrack', playPrevTrack);
  }

  if (musicSearchInput) {
    musicSearchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      const items = musicList.querySelectorAll('.list-group-item');
      
      items.forEach((item) => {
        const fileNameData = item.dataset.filename || '';
        if (fileNameData.includes(query)) {
          item.style.setProperty('display', 'flex', 'important');
        } else {
          item.style.setProperty('display', 'none', 'important');
        }
      });
    });
  }

  if (audioPlayer) {
    audioPlayer.addEventListener('ended', () => {
      if (autoplaySwitch && autoplaySwitch.checked) {
        playNextTrack();
      }
    });
  }

  if (closeStickyPlayerBtn) {
    closeStickyPlayerBtn.addEventListener('click', () => {
      audioPlayer.pause();
      stickyPlayerContainer.classList.add('d-none');
    });
  }

  if (backToMusicAlbumsBtn) {
    backToMusicAlbumsBtn.addEventListener('click', () => {
      musicInsideAlbumView.classList.add('d-none');
      musicAlbumsView.classList.remove('d-none');
    });
  }

  return (album) => {
    musicAlbumsView.classList.add('d-none');
    musicInsideAlbumView.classList.remove('d-none');
    currentMusicAlbumTitle.textContent = album.name;
    musicList.innerHTML = '';
    
    if (musicSearchInput) {
      musicSearchInput.value = '';
    }

    album.items.forEach((filename) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center p-0 border-secondary border-bottom';
      wrapper.dataset.filename = filename.toLowerCase();

      const playBtn = document.createElement('button');
      playBtn.className = 'btn text-truncate text-start text-white flex-grow-1 border-0 rounded-0 py-2 px-3 bg-transparent play-btn';
      playBtn.textContent = filename;

      const moveBtn = document.createElement('button');
      moveBtn.className = 'btn btn-sm btn-outline-secondary border-0 me-2 px-2';
      moveBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1.5 1.5A.5.5 0 0 0 1 2v4.8a2.5 2.5 0 0 0 2.5 2.5h9.793l-3.347 3.346a.5.5 0 0 0 .708.708l4.2-4.2a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 8.3H3.5A1.5 1.5 0 0 1 2 6.8V2a.5.5 0 0 0-.5-.5z"/></svg>';

      wrapper.appendChild(playBtn);
      wrapper.appendChild(moveBtn);

      moveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerMove('music', album.name, filename);
      });

      playBtn.addEventListener('click', async () => {
        setActiveItem(musicList, wrapper);
        
        stickyPlayerContainer.classList.remove('d-none');
        globalAudioTitle.textContent = 'Ładowanie...';
        if (globalAudioArtist) globalAudioArtist.textContent = '...';
        
        if (globalMusicCoverArt && globalMusicDefaultIcon) {
          globalMusicCoverArt.style.display = 'none';
          globalMusicDefaultIcon.style.display = 'block';
          globalMusicCoverArt.src = '';
        }

        audioPlayer.src = `/stream/music/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;
        
        const playPromise = audioPlayer.play();
        if (playPromise !== undefined) {
          playPromise.catch(error => console.error(error));
        }

        try {
          const infoRes = await fetch(`/api/track-info/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`);
          const info = await infoRes.json();
          globalAudioTitle.textContent = info.title;
          if (globalAudioArtist) globalAudioArtist.textContent = info.artist;

          const coverUrl = `/api/track-cover/${encodeURIComponent(album.name)}/${encodeURIComponent(filename)}`;
          const coverRes = await fetch(coverUrl, { method: 'HEAD' });
          
          let artworkData = [{
            src: window.location.origin + '/icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }];

          if (coverRes.ok && globalMusicCoverArt && globalMusicDefaultIcon) {
            globalMusicCoverArt.src = coverUrl;
            globalMusicCoverArt.style.display = 'block';
            globalMusicDefaultIcon.style.display = 'none';
            
            artworkData = [{
              src: window.location.origin + coverUrl,
              sizes: '512x512',
              type: coverRes.headers.get('content-type') || 'image/jpeg'
            }];
          }

          if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: info.title,
              artist: info.artist,
              album: info.album,
              artwork: artworkData
            });
          }
        } catch (err) {
          globalAudioTitle.textContent = filename;
          if (globalAudioArtist) globalAudioArtist.textContent = 'Nieznany wykonawca';
          
          if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: filename,
              artist: 'Nieznany wykonawca',
              artwork: [{
                src: window.location.origin + '/icons/icon-512x512.png',
                sizes: '512x512',
                type: 'image/png'
              }]
            });
          }
        }
      });

      musicList.appendChild(wrapper);
    });
  };
};