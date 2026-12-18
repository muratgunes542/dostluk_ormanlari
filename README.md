# Dostluk Ormanları

Dostluk Ormanları; doğa temelli bilimsel araştırma etkinliklerinin planlanması, uygulanması ve izlenmesi için geliştirilen web uygulamasıdır.

## Kalıcı üretim mimarisi

- **Frontend:** React 19, TypeScript ve Vite
- **API:** Vercel Node.js Functions
- **API giriş noktası:** `api/index.ts`
- **API yönlendirmeleri:** `server-routes/`
- **Veritabanı:** `@libsql/client` üzerinden Turso Cloud
- **Şema değişiklikleri:** `migrations/` ve `src/server/migrate.ts`
- **Üretim platformu:** Vercel

`api/index.ts`, istekleri `server-routes/` altındaki etkin handler dosyalarına yönlendirir. Bu nedenle `server-routes/` üretim backend'inin parçasıdır; eski veya kullanılmayan bir yedek klasör değildir.

Vercel, Vite derlemesinin `dist/` çıktısını yayınlar. `vercel.json`, `/api/*` isteklerini merkezi API giriş noktasına yönlendirir.

## Geliştirme

Node.js ve npm kurulu bir ortamda:

```bash
npm ci
npm run dev
npm run build
npm run lint
npm run test:security
```

Veritabanı migration komutunu çalıştırmadan önce `TURSO_DATABASE_URL` değerinin hedeflediğiniz veritabanını gösterdiğini mutlaka doğrulayın:

```bash
npm run db:migrate
```

Yerel geliştirme ortamında `TURSO_DATABASE_URL` tanımlı değilse uygulama izole `demo-preview.db` dosyasını kullanır. Üretim ortamında açık veritabanı yapılandırması zorunludur.

## Vercel Production ortam değişkenleri

Vercel proje ayarlarında Production hedefi için gerekli değişkenler:

- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `ADMIN_PASSWORD`

Bu dosyada gerçek anahtar, parola veya token tutulmaz.

## Güvenlik ve doğrulama

- `npm run test:security` izole güvenlik ve migration testlerini çalıştırır.
- DEMO veri oluşturma ve temizleme işlemleri açıkça etkinleştirilmedikçe üretim akışının parçası değildir.
- Veritabanı yedekleri ve migration geçmişi uygulama kaynak kodundan ayrı değerlendirilir; temizlik sırasında mevcut yedek veritabanları silinmez.

## Mimari belgeler

- [Güncel mimari ve kaynak dosya sorumlulukları](docs/architecture/README.md)
- [Vercel dağıtım ve ortam yapılandırması](docs/deployment/README.md)
- Önceki API refaktör ve dağıtım raporları ilgili doküman klasörlerindeki `history/` dizinlerinde arşivlenmiştir.

Bu depo yalnızca **Vercel + Node.js API + Turso** üretim mimarisini hedefler. Netlify, PHP backend ve Supabase bu projenin desteklenen mimarisinde yer almaz.
