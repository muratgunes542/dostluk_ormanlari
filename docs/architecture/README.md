# Mimari kaynak doğrusu

Bu belge güncel mimari için kaynak doğrusu niteliğindedir. `history/` altındaki eski raporlar tarihsel kayıt olarak saklanır; çelişki olması durumunda bu belge ve mevcut kaynak kod esas alınır.

## Etkin üretim bileşenleri

| Alan | Kaynak |
|---|---|
| Frontend | `src/`, React 19 + TypeScript |
| Derleme | `vite.config.ts`, `npm run build` |
| Vercel yapılandırması | `vercel.json` |
| Merkezi API girişi | `api/index.ts` |
| API route handler'ları | `server-routes/` |
| Veritabanı bağlantısı | `src/lib/db.ts` |
| Kimlik doğrulama ve oturum | `src/server/auth.ts`, `server-routes/auth/` |
| Migration yürütücüsü | `src/server/migrate.ts` |
| Şema geçmişi | `migrations/` |
| Güvenlik testleri | `src/server/test*.ts`, `src/server/testSuite.ts` |

## API yönlendirme zinciri

Vercel'in `/api/*` rewrite kuralı isteği `api/index.ts` giriş noktasına taşır. Bu dosya URL yolunu normalize eder ve ilgili handler'ı `server-routes/` içinden çağırır. `vercel.json` ayrıca `server-routes/**` dosyalarını function paketine dahil eder.

Bu nedenle `api/index.ts` veya `server-routes/` üzerinde yapılacak değişiklikler dağıtım öncesinde birlikte incelenmelidir.

## Veritabanı

Uygulama `@libsql/client` kullanır. Üretim bağlantısı `TURSO_DATABASE_URL` ve gerekiyorsa `TURSO_AUTH_TOKEN` üzerinden sağlanır. Migration dosyaları silinmemeli veya geçmişe dönük yeniden numaralandırılmamalıdır.

## Test ve güvenlik

`npm run test:security`, `src/server/testSuite.ts` tarafından tanımlanan testleri izole veritabanlarında çalıştırır. Güvenlik testleri, migration testleri ve DEMO veri koruma testleri bakım kapsamının parçasıdır.
