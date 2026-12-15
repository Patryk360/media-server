import { getMediaData } from './system.js';

export const triggerRename = (type, albumName) => {
  document.getElementById('renameType').value = type;
  document.getElementById('renameOldName').value = albumName;
  document.getElementById('renameNewName').value = albumName;
  new bootstrap.Modal(document.getElementById('renameModal')).show();
};

export const triggerMove = (type, albumName, filename) => {
  document.getElementById('moveType').value = type;
  document.getElementById('moveOldAlbum').value = albumName;
  document.getElementById('moveFilename').value = filename;
  const select = document.getElementById('moveNewAlbum');
  select.replaceChildren();
  const albums = getMediaData()[type] || [];
  albums.forEach((album) => {
    if (album.name !== albumName) {
      const option = document.createElement('option');
      option.value = album.name;
      option.textContent = album.name;
      select.appendChild(option);
    }
  });
  new bootstrap.Modal(document.getElementById('moveModal')).show();
};

const postJson = async (urlPath, payload) => {
  const response = await fetch(urlPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (response.status === 401) {
    window.location.href = '/login';
    return null;
  }
  return response;
};

const handleFormError = async (response, fallbackMessage) => {
  const errorData = await response.json().catch(() => ({}));
  alert(errorData.error || fallbackMessage);
};

export const initManage = (loadMediaCallback) => {
  const renameForm = document.getElementById('renameForm');
  const moveForm = document.getElementById('moveForm');
  const createFolderForm = document.getElementById('createFolderForm');

  if (createFolderForm) {
    createFolderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const type = document.getElementById('createFolderType').value;
      const folderName = document.getElementById('createFolderName').value.trim();
      if (!folderName) return;
      try {
        const response = await postJson('/api/create-folder', { type, folderName });
        if (!response) return;
        if (!response.ok) {
          await handleFormError(response, 'Wystąpił błąd podczas tworzenia folderu.');
          return;
        }
        bootstrap.Modal.getInstance(document.getElementById('createFolderModal'))?.hide();
        loadMediaCallback();
      } catch (err) {
        console.error(err);
        alert('Błąd połączenia z serwerem.');
      }
    });
  }

  if (renameForm) {
    renameForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const type = document.getElementById('renameType').value;
      const oldName = document.getElementById('renameOldName').value;
      const newName = document.getElementById('renameNewName').value.trim();
      if (!newName) return;
      try {
        const response = await postJson('/api/rename-album', { type, oldName, newName });
        if (!response) return;
        if (!response.ok) {
          await handleFormError(response, 'Wystąpił błąd podczas zmiany nazwy folderu.');
          return;
        }
        bootstrap.Modal.getInstance(document.getElementById('renameModal'))?.hide();
        document.getElementById('backToVideoAlbumsBtn')?.click();
        document.getElementById('backToMusicAlbumsBtn')?.click();
        document.getElementById('backToPhotoAlbumsBtn')?.click();
        loadMediaCallback();
      } catch (err) {
        console.error(err);
        alert('Błąd połączenia z serwerem.');
      }
    });
  }

  if (moveForm) {
    moveForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const type = document.getElementById('moveType').value;
      const oldAlbum = document.getElementById('moveOldAlbum').value;
      const filename = document.getElementById('moveFilename').value;
      const newAlbum = document.getElementById('moveNewAlbum').value;
      if (!newAlbum) {
        alert('Wybierz folder docelowy.');
        return;
      }
      try {
        const response = await postJson('/api/move-file', { type, oldAlbum, newAlbum, filename });
        if (!response) return;
        if (!response.ok) {
          await handleFormError(response, 'Wystąpił błąd podczas przenoszenia pliku.');
          return;
        }
        bootstrap.Modal.getInstance(document.getElementById('moveModal'))?.hide();
        document.getElementById('backToVideoAlbumsBtn')?.click();
        document.getElementById('backToMusicAlbumsBtn')?.click();
        document.getElementById('backToPhotoAlbumsBtn')?.click();
        loadMediaCallback();
      } catch (err) {
        console.error(err);
        alert('Błąd połączenia z serwerem.');
      }
    });
  }
};
