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
  select.innerHTML = '';
  
  const albums = getMediaData()[type] || [];
  albums.forEach(a => {
    if(a.name !== albumName) {
      const opt = document.createElement('option');
      opt.value = a.name;
      opt.textContent = a.name;
      select.appendChild(opt);
    }
  });
  
  new bootstrap.Modal(document.getElementById('moveModal')).show();
};

export const initManage = (loadMediaCallback) => {
  const renameForm = document.getElementById('renameForm');
  const moveForm = document.getElementById('moveForm');
  const createFolderForm = document.getElementById('createFolderForm');

  if (createFolderForm) {
    createFolderForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = document.getElementById('createFolderType').value;
      const folderName = document.getElementById('createFolderName').value.trim();

      if (!folderName) return;

      try {
        const response = await fetch('/api/create-folder', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ type, folderName })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          alert(errData.error || 'Wystąpił błąd podczas tworzenia folderu.');
          return;
        }

        const modalInst = bootstrap.Modal.getInstance(document.getElementById('createFolderModal'));
        if(modalInst) modalInst.hide();

        loadMediaCallback();
      } catch (err) {
        console.error(err);
      }
    });
  }
  
  if (renameForm) {
    renameForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = document.getElementById('renameType').value;
      const oldName = document.getElementById('renameOldName').value;
      const newName = document.getElementById('renameNewName').value;
      
      try {
        const response = await fetch('/api/rename-album', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({type, oldName, newName})
        });
        
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          alert(errData.error || 'Wystąpił błąd. Zamknij folder w systemie Windows przed zmianą nazwy.');
          return;
        }

        const modalInst = bootstrap.Modal.getInstance(document.getElementById('renameModal'));
        if(modalInst) modalInst.hide();
        
        document.getElementById('backToVideoAlbumsBtn')?.click();
        document.getElementById('backToMusicAlbumsBtn')?.click();
        document.getElementById('backToPhotoAlbumsBtn')?.click();
        
        loadMediaCallback();
      } catch (err) {
        console.error(err);
      }
    });
  }

  if (moveForm) {
    moveForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = document.getElementById('moveType').value;
      const oldAlbum = document.getElementById('moveOldAlbum').value;
      const filename = document.getElementById('moveFilename').value;
      const newAlbum = document.getElementById('moveNewAlbum').value;
      
      try {
        const response = await fetch('/api/move-file', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({type, oldAlbum, newAlbum, filename})
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          alert(errData.error || 'Wystąpił błąd. Przełącz utwór przed jego przeniesieniem.');
          return;
        }
        
        const modalInst = bootstrap.Modal.getInstance(document.getElementById('moveModal'));
        if(modalInst) modalInst.hide();
        
        document.getElementById('backToVideoAlbumsBtn')?.click();
        document.getElementById('backToMusicAlbumsBtn')?.click();
        document.getElementById('backToPhotoAlbumsBtn')?.click();

        loadMediaCallback();
      } catch (err) {
        console.error(err);
      }
    });
  }
};