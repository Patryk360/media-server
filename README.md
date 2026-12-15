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
* **Autoryzacja:** Dostęp do serwera jest chroniony panelem logowania z sesją cookie (losowy token, `httpOnly`, `SameSite=Lax`, `Secure` za HTTPS), limitem prób logowania i przyciskiem wylogowania.

## 🛠️ Technologie (Stack)

* **Backend:** Node.js, Express.js
* **Przetwarzanie mediów:** Multer (upload), Sharp (kompresja obrazów), music-metadata (czytanie tagów ID3)
* **Monitorowanie systemu:** systeminformation
* **Frontend:** HTML5, CSS3, JavaScript (ES6 Modules), Bootstrap 5.3
* **Architektura PWA:** Service Worker, Web App Manifest

## 📦 Instalacja i uruchomienie

### 1. Wymagania
Upewnij się, że na systemie Linux/Windows masz zainstalowane środowisko Node.js w wersji 18 lub nowszej oraz Yarn 4 (przez Corepack).

### 2. Pobranie projektu
Pobierz pliki serwera i wejdź do głównego katalogu:
```bash
git clone <adres_repozytorium>
cd media-server
```

### 3. Instalacja zależności
```bash
corepack enable
yarn install --immutable
```

Główne zależności: Express, Multer (upload), Sharp (miniatury), music-metadata (tagi i okładki), systeminformation (monitoring), mime-types, cookie-parser i dotenv.

### 4. Konfiguracja zmiennych środowiskowych
Utwórz plik `.env` w głównym katalogu projektu na podstawie `.env.example`:
```env
PORT=8080
ADMIN_USERNAME=twoj_login
ADMIN_PASSWORD=twoje_haslo
UPLOAD_MAX_FILE_SIZE_BYTES=2147483648
UPLOAD_MAX_FILES=50
```

`ADMIN_USERNAME` i `ADMIN_PASSWORD` są wymagane — bez nich serwer odmówi uruchomienia. `UPLOAD_MAX_FILE_SIZE_BYTES` ustawia maksymalny rozmiar jednego wgrywanego pliku (domyślnie 2 GB), a `UPLOAD_MAX_FILES` maksymalną liczbę plików w jednym uploadzie (domyślnie 50). Opcjonalnie `MEDIA_DIR` pozwala wskazać inny katalog biblioteki mediów niż domyślny `media/`.

### 5. Uruchomienie serwera
Aby wystartować serwer standardowo:
```bash
yarn start
```

Dla ciągłego działania w tle (zalecane na RPi) użyj menedżera procesów pm2:
```bash
npm install -g pm2
pm2 start server.js --name "server"
pm2 save
pm2 startup
```

Testy i lint:
```bash
yarn test
yarn lint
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
test/
utils/
├── auth.js
├── paths.js
├── range.js
├── scanner.js
└── upload.js
app.js
.env
package.json
server.js
```