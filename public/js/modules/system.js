let currentMediaData = { videos: [], music: [], photos: [] };

export const getMediaData = () => currentMediaData;

export const updateUploadDropdown = (data) => {
  currentMediaData = data;
  populateDropdown();
};

const populateDropdown = () => {
  const type = document.getElementById('uploadType')?.value;
  const select = document.getElementById('uploadAlbumSelect');
  const newFolderDiv = document.getElementById('newFolderDiv');
  const input = document.getElementById('uploadAlbumInput');
  
  if (!select) return;

  select.innerHTML = '<option value="" disabled selected>Wybierz folder...</option>';
  
  if (currentMediaData[type]) {
    currentMediaData[type].forEach(album => {
      const opt = document.createElement('option');
      opt.value = album.name;
      opt.textContent = album.name;
      select.appendChild(opt);
    });
  }
  
  const newOpt = document.createElement('option');
  newOpt.value = '__new__';
  newOpt.textContent = '+ Utwórz nowy folder...';
  select.appendChild(newOpt);

  if (newFolderDiv && input) {
    newFolderDiv.classList.add('d-none');
    input.required = false;
    input.value = '';
  }
};

export const initSystem = (loadMediaCallback) => {
  const uploadForm = document.getElementById('uploadForm');
  const uploadStatus = document.getElementById('uploadStatus');
  const uploadType = document.getElementById('uploadType');
  const uploadAlbumSelect = document.getElementById('uploadAlbumSelect');
  const newFolderDiv = document.getElementById('newFolderDiv');
  const uploadAlbumInput = document.getElementById('uploadAlbumInput');

  if (uploadType) {
    uploadType.addEventListener('change', populateDropdown);
  }

  if (uploadAlbumSelect) {
    uploadAlbumSelect.addEventListener('change', () => {
      if (uploadAlbumSelect.value === '__new__') {
        newFolderDiv.classList.remove('d-none');
        uploadAlbumInput.required = true;
        uploadAlbumInput.focus();
      } else {
        newFolderDiv.classList.add('d-none');
        uploadAlbumInput.required = false;
      }
    });
  }

  if (uploadForm) {
    uploadForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData();
      const typeVal = uploadType.value;
      let albumVal = uploadAlbumSelect.value;
      
      if (albumVal === '__new__') {
        albumVal = uploadAlbumInput.value.trim();
      }

      if (!albumVal) return;

      const filesNode = document.getElementById('uploadFiles');
      
      formData.append('mediaType', typeVal);
      formData.append('albumName', albumVal);
      
      for (let i = 0; i < filesNode.files.length; i++) {
        formData.append('files', filesNode.files[i]);
      }
      
      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData
        });
        
        if (res.ok) {
          uploadStatus.classList.remove('d-none');
          uploadForm.reset();
          populateDropdown(); 
          setTimeout(() => {
            uploadStatus.classList.add('d-none');
            loadMediaCallback();
          }, 3000);
        }
      } catch (err) {
        console.error(err);
      }
    });
  }

  const fetchSysInfo = async () => {
    try {
      const res = await fetch('/api/sysinfo');
      const data = await res.json();
      
      const tempElement = document.getElementById('sysCpuTemp');
      const ramElement = document.getElementById('sysRamUsage');
      const storageElement = document.getElementById('sysStorage');
      
      if (tempElement && data.cpu) {
        tempElement.textContent = `${data.cpu.main || 0} °C`;
      }
      
      if (ramElement && data.mem) {
        const usedRam = (data.mem.active / (1024 ** 3)).toFixed(2);
        const totalRam = (data.mem.total / (1024 ** 3)).toFixed(2);
        ramElement.textContent = `${usedRam} GB / ${totalRam} GB`;
      }
      
      if (storageElement && data.fsSize && data.fsSize.length > 0) {
        const mainDrive = data.fsSize[0];
        const usedStorage = (mainDrive.used / (1024 ** 3)).toFixed(2);
        const totalStorage = (mainDrive.size / (1024 ** 3)).toFixed(2);
        storageElement.textContent = `${usedStorage} GB / ${totalStorage} GB`;
      }
    } catch (err) {
      console.error(err);
    }
  };

  fetchSysInfo();
  setInterval(fetchSysInfo, 10000);
};