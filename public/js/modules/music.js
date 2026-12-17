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
  const preloadPlayer = document.createElement('audio');
  preloadPlayer.preload = 'metadata';
  let trackRequestToken = 0;
  let queueAlbumName = null;
  let queueItems = [];
  let queueIndex = -1;
  let retryCount = 0;
  let resumePosition = 0;
  let lastPositionUpdate = 0;

  if (renameBtn) {
    renameBtn.addEventListener('click', () => {
      triggerRename('music', currentMusicAlbumTitle.textContent);
    });
  }

  const streamUrl = (albumName, filename) => `/stream/music/${encodeURIComponent(albumName)}/${encodeURIComponent(filename)}`;

  const setMediaSessionMetadata = (title, artist, albumName, artworkData) => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist,
      album: albumName,
      artwork: artworkData
    });
  };

  const updatePositionState = () => {
    if (!('mediaSession' in navigator) || !audioPlayer) return;
    if (!Number.isFinite(audioPlayer.duration) || audioPlayer.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: audioPlayer.duration,
        playbackRate: audioPlayer.playbackRate,
        position: Math.min(audioPlayer.currentTime, audioPlayer.duration)
      });
    } catch (error) {
      console.error(error);
    }
  };

  const preloadNextTrack = () => {
    const nextFilename = queueItems[queueIndex + 1];
    if (!nextFilename || !queueAlbumName) return;
    preloadPlayer.src = streamUrl(queueAlbumName, nextFilename);
    preloadPlayer.load();
  };

  const markActiveWrapper = () => {
    const wrappers = musicList.querySelectorAll('.list-group-item');
    const wrapper = wrappers[queueIndex];
    if (wrapper) setActiveItem(musicList, wrapper);
  };

  const playTrackAtIndex = async (index) => {
    const filename = queueItems[index];
    if (!filename || !queueAlbumName || !audioPlayer) return;
    queueIndex = index;
    retryCount = 0;
    resumePosition = 0;
    trackRequestToken += 1;
    const currentToken = trackRequestToken;
    const albumName = queueAlbumName;
    markActiveWrapper();
    stickyPlayerContainer.classList.remove('d-none');
    globalAudioTitle.textContent = filename;
    if (globalAudioArtist) globalAudioArtist.textContent = '...';
    if (globalMusicCoverArt && globalMusicDefaultIcon) {
      globalMusicCoverArt.onload = null;
      globalMusicCoverArt.onerror = null;
      globalMusicCoverArt.style.display = 'none';
      globalMusicDefaultIcon.style.display = 'block';
      globalMusicCoverArt.removeAttribute('src');
    }
    const defaultArtwork = [{
      src: `${window.location.origin}/icons/icon-512x512.png`,
      sizes: '512x512',
      type: 'image/png'
    }];
    setMediaSessionMetadata(filename, 'Nieznany wykonawca', albumName, defaultArtwork);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    audioPlayer.src = streamUrl(albumName, filename);
    audioPlayer.play().catch((error) => console.error(error));
    preloadNextTrack();

    const coverUrl = `/api/track-cover/${encodeURIComponent(albumName)}/${encodeURIComponent(filename)}`;
    let trackTitle = filename;
    let trackArtist = 'Nieznany wykonawca';
    let trackAlbum = albumName;
    try {
      const infoResponse = await fetch(`/api/track-info/${encodeURIComponent(albumName)}/${encodeURIComponent(filename)}`);
      if (currentToken !== trackRequestToken) return;
      if (infoResponse.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!infoResponse.ok) throw new Error('Nie udało się pobrać informacji o utworze.');
      const info = await infoResponse.json();
      if (currentToken !== trackRequestToken) return;
      trackTitle = info.title || filename;
      trackArtist = info.artist || trackArtist;
      trackAlbum = info.album || albumName;
    } catch (err) {
      if (currentToken !== trackRequestToken) return;
      console.error(err);
    }
    globalAudioTitle.textContent = trackTitle;
    if (globalAudioArtist) globalAudioArtist.textContent = trackArtist;
    setMediaSessionMetadata(trackTitle, trackArtist, trackAlbum, defaultArtwork);
    if (globalMusicCoverArt && globalMusicDefaultIcon) {
      globalMusicCoverArt.onload = () => {
        if (currentToken !== trackRequestToken) return;
        globalMusicCoverArt.style.display = 'block';
        globalMusicDefaultIcon.style.display = 'none';
        setMediaSessionMetadata(trackTitle, trackArtist, trackAlbum, [{
          src: `${window.location.origin}${coverUrl}`,
          sizes: '512x512',
          type: 'image/jpeg'
        }]);
      };
      globalMusicCoverArt.onerror = () => {
        if (currentToken !== trackRequestToken) return;
        globalMusicCoverArt.style.display = 'none';
        globalMusicDefaultIcon.style.display = 'block';
      };
      globalMusicCoverArt.src = coverUrl;
    }
  };

  const playNextTrack = () => {
    if (queueIndex + 1 < queueItems.length) playTrackAtIndex(queueIndex + 1);
  };

  const playPrevTrack = () => {
    if (queueIndex > 0) playTrackAtIndex(queueIndex - 1);
  };

  if (playerNextBtn) playerNextBtn.addEventListener('click', playNextTrack);
  if (playerPrevBtn) playerPrevBtn.addEventListener('click', playPrevTrack);

  if ('mediaSession' in navigator && audioPlayer) {
    navigator.mediaSession.setActionHandler('play', () => audioPlayer.play());
    navigator.mediaSession.setActionHandler('pause', () => audioPlayer.pause());
    navigator.mediaSession.setActionHandler('nexttrack', playNextTrack);
    navigator.mediaSession.setActionHandler('previoustrack', playPrevTrack);
    navigator.mediaSession.setActionHandler('seekbackward', (details) => {
      audioPlayer.currentTime = Math.max(0, audioPlayer.currentTime - (details.seekOffset || 10));
      updatePositionState();
    });
    navigator.mediaSession.setActionHandler('seekforward', (details) => {
      if (Number.isFinite(audioPlayer.duration)) {
        audioPlayer.currentTime = Math.min(audioPlayer.duration, audioPlayer.currentTime + (details.seekOffset || 10));
      }
      updatePositionState();
    });
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.fastSeek && 'fastSeek' in audioPlayer) {
        audioPlayer.fastSeek(details.seekTime);
      } else {
        audioPlayer.currentTime = details.seekTime;
      }
      updatePositionState();
    });
  }

  if (musicSearchInput) {
    musicSearchInput.addEventListener('input', (event) => {
      const query = event.target.value.toLowerCase().trim();
      musicList.querySelectorAll('.list-group-item').forEach((item) => {
        const fileNameData = item.dataset.filename || '';
        item.style.setProperty('display', fileNameData.includes(query) ? 'flex' : 'none', 'important');
      });
    });
  }

  if (audioPlayer) {
    audioPlayer.addEventListener('play', () => {
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      updatePositionState();
    });
    audioPlayer.addEventListener('playing', () => {
      retryCount = 0;
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      updatePositionState();
    });
    audioPlayer.addEventListener('pause', () => {
      if ('mediaSession' in navigator && !audioPlayer.ended) {
        navigator.mediaSession.playbackState = 'paused';
      }
      updatePositionState();
    });
    audioPlayer.addEventListener('loadedmetadata', () => {
      if (resumePosition > 0 && Number.isFinite(audioPlayer.duration)) {
        audioPlayer.currentTime = Math.min(resumePosition, Math.max(0, audioPlayer.duration - 1));
        resumePosition = 0;
      }
      updatePositionState();
    });
    audioPlayer.addEventListener('timeupdate', () => {
      const now = Date.now();
      if (now - lastPositionUpdate < 5000) return;
      lastPositionUpdate = now;
      updatePositionState();
    });
    audioPlayer.addEventListener('seeked', updatePositionState);
    audioPlayer.addEventListener('ratechange', updatePositionState);
    audioPlayer.addEventListener('ended', () => {
      if (autoplaySwitch && autoplaySwitch.checked && queueIndex + 1 < queueItems.length) {
        playNextTrack();
      } else if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }
    });
    audioPlayer.addEventListener('error', () => {
      if (queueIndex < 0 || retryCount >= 3) return;
      retryCount += 1;
      resumePosition = audioPlayer.currentTime || 0;
      const filename = queueItems[queueIndex];
      const albumName = queueAlbumName;
      const retryToken = trackRequestToken;
      window.setTimeout(() => {
        if (retryToken !== trackRequestToken) return;
        audioPlayer.src = streamUrl(albumName, filename);
        audioPlayer.load();
        audioPlayer.play().catch((error) => console.error(error));
      }, retryCount * 2000);
    });
  }

  if (closeStickyPlayerBtn) {
    closeStickyPlayerBtn.addEventListener('click', () => {
      trackRequestToken += 1;
      queueIndex = -1;
      audioPlayer.pause();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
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
    musicList.replaceChildren();
    if (musicSearchInput) musicSearchInput.value = '';
    queueAlbumName = album.name;
    queueItems = [...album.items];

    album.items.forEach((filename, index) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'list-group-item list-group-item-action d-flex justify-content-between align-items-center p-0 border-secondary border-bottom';
      wrapper.dataset.filename = filename.toLowerCase();
      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'btn text-truncate text-start text-white flex-grow-1 border-0 rounded-0 py-2 px-3 bg-transparent play-btn';
      playBtn.textContent = filename;
      const moveBtn = document.createElement('button');
      moveBtn.type = 'button';
      moveBtn.className = 'btn btn-sm btn-outline-secondary border-0 me-2 px-2';
      moveBtn.setAttribute('aria-label', `Przenieś plik ${filename}`);
      moveBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1.5 1.5A.5.5 0 0 0 1 2v4.8a2.5 2.5 0 0 0 2.5 2.5h9.793l-3.347 3.346a.5.5 0 0 0 .708.708l4.2-4.2a.5.5 0 0 0 0-.708l-4-4a.5.5 0 0 0-.708.708L13.293 8.3H3.5A1.5 1.5 0 0 1 2 6.8V2a.5.5 0 0 0-.5-.5z"/></svg>';
      wrapper.append(playBtn, moveBtn);
      moveBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        triggerMove('music', album.name, filename);
      });
      playBtn.addEventListener('click', () => {
        queueAlbumName = album.name;
        queueItems = [...album.items];
        playTrackAtIndex(index);
      });
      musicList.appendChild(wrapper);
    });
    markActiveWrapper();
  };
};
