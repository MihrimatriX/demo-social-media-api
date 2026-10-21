# Demo Social Media API

Küçük bir sosyal ağın .NET 10 ile yazılmış arka ucu. Kayıt ve giriş, arkadaşlık istekleri, gönderi akışı (yorum, beğeni, kaydetme), MinIO'ya görsel yükleme ve SignalR ile sohbet odaları var. İşlemler MediatR komut ve sorguları olarak ayrılmış.

Kullanımı, örnek istekleri ve yapıyı anlatan sayfa: https://mihrimatrix.github.io/demo-social-media-api/ (kaynağı `docs/index.html`).

## Yapı

- `DemoSocialMedia.Api`: controller'lar, `ApiExceptionHandler`, Swagger, SignalR hub'ı.
- `DemoSocialMedia.Application`: MediatR handler'ları, DTO'lar, FluentValidation kuralları, `AppException`.
- `DemoSocialMedia.Infrastructure`: EF Core `AppDbContext`, entity konfigürasyonları, migration'lar, MinIO servisi.
- `DemoSocialMedia.Domain`: bağımlılığı olmayan entity'ler.

Her proje sadece altındakine referans veriyor. Handler'lar `AppDbContext`'i doğrudan kullanıyor, ayrı bir repository katmanı yok.

## Çalıştırma

Docker yeterli:

```bash
docker compose up --build
```

API `http://localhost:8080` adresinde açılır (Swagger `/swagger`, health `/health`), MinIO konsolu `http://localhost:9001`'de. Değerler `.env` dosyasından okunur (`copy .env.example .env`), dosya yoksa compose'daki geliştirme varsayılanları kullanılır. Tablolar API açılırken migration'larla oluşturulur.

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

## Testler

`dotnet test` entegrasyon testlerini SQLite in-memory üzerinde çalıştırır. `TestAppFactory`, PostgreSQL migration'ını atlamak için `SKIP_DATABASE_MIGRATION` ayarlar ve MinIO'yu sahte bir servisle değiştirir.

## Hatalar

İş kuralı hataları handler'larda `AppException` ile fırlatılır, `ApiExceptionHandler` bunları [ProblemDetails](https://www.rfc-editor.org/rfc/rfc9457) olarak döndürür (`400/401/403/404/409`). Eşzamanlı iki isteğin unique index'e takılması (`DbUpdateException`) 409 olur. Doğrulama hataları FluentValidation'dan `400 ValidationProblemDetails` olarak gelir.

## Endpoint'ler

### Kimlik

- `POST /api/auth/register`: kayıt. E-posta küçük harfe çevrilir.
- `POST /api/auth/login`: HttpOnly `token` cookie'sini yazar.
- `POST /api/auth/logout`: cookie'yi siler.
- `GET /api/auth/me`: oturum bilgisi.

JWT önce `Authorization: Bearer` header'ından, header yoksa `token` cookie'sinden okunur (`JwtBearerEvents.OnMessageReceived`).

### Kullanıcı ve arkadaşlık

- `GET /api/users/search?query=`: nickname içinde arar, e-postada sadece tam eşleşme. Kendiniz ve arkadaşlarınız sonuçta çıkmaz.
- `POST /api/friends/requests`: `{ receiverId }` ile istek gönderir. Kendinize ya da zaten isteğiniz veya arkadaşlığınız olan birine gönderilemez.
- `PUT /api/friends/requests/{requestId}/accept`: isteği kabul eder.
- `GET /api/friends`: arkadaş listesi (`id, nickname, profilePictureUrl`).
- `GET /api/friends/requests?incoming=true|false`: bekleyen istekler.

### Gönderiler

- `GET /api/posts` (anonim): son 50 gönderi. Oturum varsa `isLiked/isSaved` dolu gelir.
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
