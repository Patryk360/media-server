# RPi5 Local Media Center 🚀

Lekki, responsywny i funkcjonalny serwer multimedialny oparty na Node.js, zoptymalizowany do pracy na Raspberry Pi 5. Zbudowany w architekturze PWA (Progressive Web App), co pozwala na jego instalację jako natywnej aplikacji na smartfonach (Android, iOS) oraz komputerach (Windows, macOS).

## ✨ Główne funkcje

### 🎵 Muzyka (Smart Audio Player)
* **Sticky Player:** Globalny odtwarzacz działający płynnie w tle podczas przeglądania innych zakładek w aplikacji.
* **Integracja Systemowa (Media Session API):** Sterowanie muzyką (pauza, zmiana utworu) natywnie z poziomu zablokowanego ekranu smartfona, powiadomień systemowych oraz fizycznych przycisków na słuchawkach Bluetooth.
* **Tagi ID3:** Automatyczne pobieranie tytułów, wykonawców i oryginalnych okładek bezpośrednio z metadanych plików `.mp3`.
* **Filtrowanie i Autoodtwarzanie:** Wyszukiwanie utworów na żywo oraz płynne przechodzenie do kolejnych piosenek w albumie.

### 🎬 Wideo
* **Wydajne Strumieniowanie:** Obsługa fragmentacji danych (chunking) pozwala na natychmiastowe przewijanie ciężkich plików wideo bez buforowania całości.
* **Obsługa Napisów:** Automatyczne wczytywanie plików z napisami w formacie `.vtt`.
* **Wznawianie Odtwarzania:** System zapamiętuje moment, w którym przerwano oglądanie (LocalStorage) i automatycznie do niego wraca.

### 🖼️ Zdjęcia
* **Miniatury w locie:** Generowanie zoptymalizowanych miniatur w formacie WebP (dzięki bibliotece Sharp), co drastycznie przyspiesza ładowanie galerii.
* **Interaktywny Podgląd:** Zaawansowane okno modalne obsługujące przybliżanie (zoom rolką myszy) oraz swobodne przesuwanie obrazu (drag & pan / touch).

### ⚙️ System i Zarządzanie Biblioteką
* **Monitorowanie RPi:** Podgląd na żywo temperatury procesora, zużycia pamięci RAM oraz wolnej przestrzeni dyskowej.
* **Web Menedżer Plików:** Możliwość tworzenia nowych folderów, wgrywania plików (Upload), przenoszenia mediów między katalogami oraz zmiany nazw albumów bezpośrednio z przeglądarki.
* **Bezpieczny Upload:** Dynamiczna lista folderów docelowych z zabezpieczeniem awaryjnym (Copy & Delete) zapobiegającym zablokowaniu serwera przy operacjach na dyskach sieciowych (Samba/SMB).
* **Autoryzacja:** Dostęp do serwera jest chroniony panelem logowania (Basic Auth).

## 🛠️ Technologie (Stack)

* **Backend:** Node.js, Express.js
* **Przetwarzanie mediów:** Multer (upload), Sharp (kompresja obrazów), music-metadata (czytanie tagów ID3)
* **Monitorowanie systemu:** systeminformation
* **Frontend:** HTML5, CSS3, JavaScript (ES6 Modules), Bootstrap 5.3
* **Architektura PWA:** Service Worker, Web App Manifest

## 📦 Instalacja i uruchomienie

### 1. Wymagania
Upewnij się, że na systemie Linux/Windows masz zainstalowane środowisko Node.js (zalecana wersja 18+).

### 2. Pobranie projektu
Pobierz pliki serwera i wejdź do głównego katalogu:
```bash
git clone <adres_repozytorium>
cd media-server
```

### 3. Instalacja zależności
```bash
npm install -g yarn
corepack enable
yarn install

lub

yarn add express dotenv express-basic-auth multer sharp systeminformation music-metadata mime-types
```

### 4. Konfiguracja zmiennych środowiskowych
Utwórz plik `.env` w głównym katalogu projektu i zdefiniuj dane logowania oraz port:
```env
PORT=8080
ADMIN_USERNAME=twoj_login
ADMIN_PASSWORD=twoje_haslo
```

### 5. Uruchomienie serwera
Aby wystartować serwer standardowo:
```bash
node server.js

lub

node .
```

Dla ciągłego działania w tle (zalecane na RPi) użyj menedżera procesów pm2:
```bash
npm install -g pm2
pm2 start server.js --name "media-center"
pm2 save
pm2 startup
```

## 📂 Struktura katalogów

```text
media/
├── music/
├── photos/
└── videos/
public/
├── css/
├── icons/
├── js/
│   ├── modules/ (ui, video, music, photos, system, manage)
│   └── app.js
├── index.html
├── manifest.json
└── sw.js
routes/
└── api.js
utils/
└── scanner.js
.env
package.json
server.js
```