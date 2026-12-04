# Demo Social Media API

Küçük bir sosyal ağın .NET 10 ile yazılmış arka ucu. Kayıt ve giriş, arkadaşlık istekleri, gönderi akışı (yorum, beğeni, kaydetme), MinIO'ya görsel yükleme ve SignalR ile sohbet odaları var. İşlemler MediatR komut ve sorguları olarak ayrılmış.

Kullanımı, örnek istekleri ve yapıyı anlatan sayfa: https://mihrimatrix.github.io/demo-social-media-api/ (kaynağı `docs/index.html`). Next.js istemcisinin API'siz demo modu: https://mihrimatrix.github.io/demo-social-media-api/demo/

## Yapı

- `DemoSocialMedia.Api`: controller'lar, `ApiExceptionHandler`, Swagger, SignalR hub'ı.
- `DemoSocialMedia.Application`: MediatR handler'ları, DTO'lar, FluentValidation kuralları, `AppException`.
- `DemoSocialMedia.Infrastructure`: EF Core `AppDbContext`, entity konfigürasyonları, migration'lar, MinIO servisi.
- `DemoSocialMedia.Domain`: bağımlılığı olmayan entity'ler.
- `web`: Next.js 16 istemcisi (App Router, TypeScript, Tailwind v4). Ayrıntılar aşağıda.

Her proje sadece altındakine referans veriyor. Handler'lar `AppDbContext`'i doğrudan kullanıyor, ayrı bir repository katmanı yok.

## Çalıştırma

Docker yeterli:

```bash
docker compose up --build
```

Web istemcisi `http://localhost:3000`, API `http://localhost:8080` adresinde açılır (Swagger `/swagger`, health `/health`), MinIO konsolu `http://localhost:9001`'de. Değerler `.env` dosyasından okunur (`copy .env.example .env`), dosya yoksa compose'daki geliştirme varsayılanları kullanılır. Tablolar API açılırken migration'larla oluşturulur.

Docker'sız çalıştırmak için .NET 10 SDK gerekir. API açılışta migration uyguladığı için Postgres ayakta olmalı, yoksa `Failed to connect to 127.0.0.1:5432` hatasıyla kapanır:

```bash
docker compose up -d --wait postgres minio
dotnet tool restore
dotnet run --project DemoSocialMedia.Api --launch-profile https
```

Swagger `https://localhost:7186/swagger` adresinde (ilk seferde `dotnet dev-certs https --trust`). Bağlantı ve MinIO ayarları `DemoSocialMedia.Api/appsettings.json`'da, JWT anahtarı `appsettings.Development.json`'da. Anahtar 32 bayttan kısaysa uygulama açılmaz. İzin verilen frontend adresleri `Cors:Origins` altında.

Yeni migration:

```bash
dotnet ef migrations add <Ad> -p DemoSocialMedia.Infrastructure -s DemoSocialMedia.Api -o Persistence/Migrations
```

## Web istemcisi (`web/`)

Next.js 16 (App Router) + TypeScript + Tailwind v4. Bütün veri istemcide çekildiği için `output: "export"` ile statik HTML'e derlenir; compose'da nginx ile sunulur.

```bash
cd web
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8080
npm install
npm run dev                  # http://localhost:3000 (API ayrıca çalışmalı)
```

- **Kimlik:** token'lar HttpOnly cookie'de, JS görmez. `src/lib/api/http.ts` 401 alınca `/api/auth/refresh`'i bir kez çağırıp isteği tekrarlar. Aynı anda 401 alan istekler tek bir refresh'i bekler (single-flight); yoksa paralel iki refresh, refresh token tekrar kullanımı sayılıp kullanıcıyı dışarı atardı.
- **Akış:** `nextCursor` ile sonsuz kaydırma (IntersectionObserver). Beğen/kaydet iyimser güncellenir, hata olursa geri alınır.
- **Sohbet:** mesaj REST ile gider; SignalR (`/chathub`) sadece yayın kanalı. İstemci önce odaya abone olur, sonra geçmişi çeker, mesajları id ile tekilleştirir.
- **Demo modu:** `NEXT_PUBLIC_DEMO=1` ile API'ye hiç gitmez; `src/lib/api/mock.ts` aynı `Api` arayüzünü tarayıcıda (localStorage) uygular. GitHub Pages'teki demo budur ve `.github/workflows/pages.yml` ile yayınlanır (Settings > Pages > Source: **GitHub Actions**).
- Dinamik route'lar statik export'ta build anında bilinmediği için gönderi detayı `/post/?id=` şeklinde.

## Testler

`dotnet test` entegrasyon testlerini SQLite in-memory üzerinde çalıştırır. GitHub Actions her push ve PR'da aynı testleri çalıştırır (`.github/workflows/ci.yml`). `TestAppFactory`, PostgreSQL migration'ını atlamak için `SKIP_DATABASE_MIGRATION` ayarlar ve MinIO'yu sahte bir servisle değiştirir.

## Hatalar

İş kuralı hataları handler'larda `AppException` ile fırlatılır, `ApiExceptionHandler` bunları [ProblemDetails](https://www.rfc-editor.org/rfc/rfc9457) olarak döndürür (`400/401/403/404/409`). Eşzamanlı iki isteğin unique index'e takılması (`DbUpdateException`) 409 olur. Doğrulama hataları FluentValidation'dan `400 ValidationProblemDetails` olarak gelir.

## Endpoint'ler

### Kimlik

- `POST /api/auth/register`: kayıt. E-posta küçük harfe çevrilir.
- `POST /api/auth/login`: HttpOnly `token` (kısa ömürlü erişim token'ı, varsayılan 15 dk) ve `refreshToken` (varsayılan 14 gün, sadece `/api/auth` path'ine gider) cookie'lerini yazar.
- `POST /api/auth/refresh`: `refreshToken` cookie'si ile iki cookie'yi de yeniler. Refresh token her çağrıda döndürülür (rotation); iptal edilmiş bir token tekrar gelirse kullanıcının bütün oturumları kapatılır (reuse detection).
- `POST /api/auth/logout`: refresh token'ı DB'de iptal eder, cookie'leri siler.
- `GET /api/auth/me`: oturum bilgisi.

JWT önce `Authorization: Bearer` header'ından, header yoksa `token` cookie'sinden okunur (`JwtBearerEvents.OnMessageReceived`). Frontend bir istekte 401 alınca `/api/auth/refresh` çağırıp isteği bir kez tekrarlamalı; refresh de 401 dönerse giriş sayfasına yönlendirmeli. Süreler `Jwt:AccessTokenMinutes` ve `Jwt:RefreshTokenDays` ile ayarlanır.

`/api/auth/login` ve `/api/auth/register` IP başına dakikada 10 istekle sınırlı (`RateLimiting:Auth:PermitLimit`, `RateLimiting:Auth:WindowSeconds`); aşılınca `429` ve `Retry-After` döner.

### Kullanıcı ve arkadaşlık

- `GET /api/users/search?query=`: nickname içinde arar, e-postada sadece tam eşleşme. Kendiniz ve arkadaşlarınız sonuçta çıkmaz.
- `POST /api/friends/requests`: `{ receiverId }` ile istek gönderir. Kendinize ya da zaten isteğiniz veya arkadaşlığınız olan birine gönderilemez.
- `PUT /api/friends/requests/{requestId}/accept`: isteği kabul eder.
- `GET /api/friends`: arkadaş listesi (`id, nickname, profilePictureUrl`).
- `GET /api/friends/requests?incoming=true|false`: bekleyen istekler.

### Gönderiler

- `GET /api/posts?limit=20&cursor=` (anonim): en yeniden eskiye, `{ items, nextCursor }` döner. Sonraki sayfa için `nextCursor` değerini `cursor` olarak gönderin; `null` ise sayfa bitti. `limit` 1-50 arası. Keyset sayfalama olduğu için yeni gönderi gelince sayfalar kaymaz. Oturum varsa `isLiked/isSaved` dolu gelir.
- `GET /api/posts/{id}` (anonim): detay.
- `POST /api/posts`: `{ content, imageUrl? }`. `imageUrl` olarak upload'ın döndürdüğü `objectName` verilir.
- `POST /api/posts/{id}/comments`: `{ content }`.
- `POST /api/posts/{id}/like` ve `POST /api/posts/{id}/save`: aç/kapa.

### Dosya yükleme

- `POST /api/files/upload` (form-data, alan adı `file`): `{ url, objectName }` döner.
- Sadece JPEG, PNG, GIF ve WebP, en fazla 5 MB.
- Development'ta düz public URL döner (bucket ilk oluşturulurken anonim okumaya açılır), diğer ortamlarda 1 saatlik presigned URL.

### Sohbet

- `POST /api/chat/rooms`: `{ name?, isGroupChat, memberIds }` ile oda açar. Aynı iki kişi için birebir oda bir kez oluşturulur, sonraki çağrılar aynı odayı döner.
- `GET /api/chat/rooms/{roomId}/messages`: geçmiş, sadece üyeler.
- `POST /api/chat/rooms/{roomId}/messages`: mesajı kaydeder ve odaya `ReceiveMessage` olarak yayınlar, sadece üyeler.
- Hub `/chathub` adresinde ve oturum ister. İstemci `JoinRoom(roomId)` (üyelik kontrol edilir) ve `LeaveRoom(roomId)` çağırabilir. Hub üzerinden mesaj gönderilmez: mesajlar REST ile gittiği için gönderen her zaman token'dan belirlenir.

## Güvenlik notları

- Prod'da JWT anahtarını bir secret yöneticisine taşıyın (Key Vault, AWS Secrets Manager vb.).
- `ASPNETCORE_ENVIRONMENT=Development|Production`.
- E-posta gönderimi şimdilik `EmailSenderMock` ile sadece loga yazılıyor.
