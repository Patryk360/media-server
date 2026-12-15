let currentMediaData = { videos: [], music: [], photos: [] };

const ACCEPT_BY_TYPE = {
  videos: '.mp4,.mkv,.webm,.mov,.avi,.m4v,.mpg,.mpeg,.wmv,.flv,.3gp,.ts,.vtt,video/*',
  music: '.mp3,.flac,.wav,.ogg,.oga,.m4a,.aac,.opus,.wma,.aif,.aiff,audio/*',
  photos: '.jpg,.jpeg,.png,.gif,.webp,.bmp,.avif,.heic,.heif,.tif,.tiff,image/*'
};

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
  const filesInput = document.getElementById('uploadFiles');
  if (!select) return;
  const previousValue = select.value;
  select.replaceChildren();
  const placeholderOption = document.createElement('option');
  placeholderOption.value = '';
  placeholderOption.disabled = true;
  placeholderOption.selected = true;
  placeholderOption.textContent = 'Wybierz folder...';
  select.appendChild(placeholderOption);
  (currentMediaData[type] || []).forEach((album) => {
    const option = document.createElement('option');
    option.value = album.name;
    option.textContent = album.name;
    select.appendChild(option);
  });
  const newOption = document.createElement('option');
  newOption.value = '__new__';
  newOption.textContent = '+ Utwórz nowy folder...';
  select.appendChild(newOption);
  if (previousValue && [...select.options].some((option) => option.value === previousValue)) {
    select.value = previousValue;
  }
  if (filesInput && ACCEPT_BY_TYPE[type]) filesInput.accept = ACCEPT_BY_TYPE[type];
  if (newFolderDiv && input && select.value !== '__new__') {
    newFolderDiv.classList.add('d-none');
    input.required = false;
    input.value = '';
  }
};

export const initSystem = (loadMediaCallback) => {
  const uploadForm = document.getElementById('uploadForm');
  const uploadStatus = document.getElementById('uploadStatus');
  const uploadError = document.getElementById('uploadError');
  const uploadProgressWrapper = document.getElementById('uploadProgressWrapper');
  const uploadProgressBar = document.getElementById('uploadProgressBar');
  const uploadSubmitBtn = document.getElementById('uploadSubmitBtn');
  const uploadType = document.getElementById('uploadType');
  const uploadAlbumSelect = document.getElementById('uploadAlbumSelect');
  const newFolderDiv = document.getElementById('newFolderDiv');
  const uploadAlbumInput = document.getElementById('uploadAlbumInput');

  const showUploadError = (message) => {
    if (!uploadError) return;
    uploadError.textContent = message;
    uploadError.classList.remove('d-none');
  };

  const hideUploadMessages = () => {
    uploadStatus?.classList.add('d-none');
    uploadError?.classList.add('d-none');
  };

  const setUploadProgress = (percentValue) => {
    if (!uploadProgressWrapper || !uploadProgressBar) return;
    uploadProgressWrapper.classList.remove('d-none');
    uploadProgressBar.style.width = `${percentValue}%`;
    uploadProgressBar.textContent = `${percentValue}%`;
    uploadProgressBar.setAttribute('aria-valuenow', String(percentValue));
  };

  if (uploadType) uploadType.addEventListener('change', populateDropdown);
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
    uploadForm.addEventListener('submit', (event) => {
      event.preventDefault();
      hideUploadMessages();
      const typeValue = uploadType.value;
      let albumValue = uploadAlbumSelect.value;
      if (albumValue === '__new__') albumValue = uploadAlbumInput.value.trim();
      if (!albumValue) {
        showUploadError('Wybierz folder docelowy albo wpisz nazwę nowego folderu.');
        return;
      }
      const filesNode = document.getElementById('uploadFiles');
      if (!filesNode.files.length) {
        showUploadError('Wybierz pliki do wgrania.');
        return;
      }
      const formData = new FormData();
      formData.append('mediaType', typeValue);
      formData.append('albumName', albumValue);
      for (let index = 0; index < filesNode.files.length; index += 1) {
        formData.append('files', filesNode.files[index]);
      }
      const request = new XMLHttpRequest();
      request.open('POST', '/api/upload');
      if (uploadSubmitBtn) uploadSubmitBtn.disabled = true;
      setUploadProgress(0);
      request.upload.addEventListener('progress', (progressEvent) => {
        if (progressEvent.lengthComputable) {
          setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
        }
      });
      request.addEventListener('load', () => {
        if (uploadSubmitBtn) uploadSubmitBtn.disabled = false;
        uploadProgressWrapper?.classList.add('d-none');
        if (request.status === 401) {
          window.location.href = '/login';
          return;
        }
        if (request.status >= 200 && request.status < 300) {
          uploadStatus?.classList.remove('d-none');
          uploadForm.reset();
          populateDropdown();
          loadMediaCallback();
          setTimeout(() => uploadStatus?.classList.add('d-none'), 3000);
          return;
        }
        let errorMessage = 'Nie udało się wgrać plików.';
        try {
          const responseData = JSON.parse(request.responseText);
          if (responseData.error) errorMessage = responseData.error;
        } catch {
          errorMessage = 'Nie udało się wgrać plików.';
        }
        showUploadError(errorMessage);
      });
      request.addEventListener('error', () => {
        if (uploadSubmitBtn) uploadSubmitBtn.disabled = false;
        uploadProgressWrapper?.classList.add('d-none');
        showUploadError('Błąd połączenia podczas wgrywania plików.');
      });
      request.send(formData);
    });
  }

  const fetchSysInfo = async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      const response = await fetch('/api/sysinfo');
      if (response.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!response.ok) return;
      const data = await response.json();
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
      if (storageElement && data.storage) {
        const usedStorage = (data.storage.used / (1024 ** 3)).toFixed(2);
        const totalStorage = (data.storage.size / (1024 ** 3)).toFixed(2);
        storageElement.textContent = `${usedStorage} GB / ${totalStorage} GB`;
      }
    } catch (err) {
      console.error(err);
    }
  };

  fetchSysInfo();
  setInterval(fetchSysInfo, 10000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') fetchSysInfo();
  });
};
