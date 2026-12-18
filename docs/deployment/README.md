# Vercel dağıtım yapılandırması

## Üretim hedefi

Tek desteklenen dağıtım hedefi Vercel'dir.

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- API function entry: `api/index.ts`
- API route rewrite: `/api/(.*) -> /api`
- API handler kaynakları: `server-routes/**`

Güncel ayarların tek yapılandırma kaynağı kök dizindeki `vercel.json` dosyasıdır.

## Production ortam değişkenleri

Vercel Project Settings > Environment Variables bölümünde Production için:

- `TURSO_DATABASE_URL`
- `TURSO_AUTH_TOKEN`
- `ADMIN_PASSWORD`

Değişkenlerin değerleri kaynak koda, README'ye veya commit mesajlarına eklenmemelidir.

## Yayın öncesi kontrol

1. `npm ci`
2. `npm run build`
3. `npm run lint`
4. `npm run test:security`
5. Vercel Production environment variables kontrolü
6. Dağıtım sonrası `/api/health`, `/api/auth/me` ve temel kullanıcı akışlarının kontrolü

## Arşiv

`history/` altındaki belgeler önceki dağıtım incelemeleri ve düzeltme denemelerinin tarihsel kayıtlarıdır. Güncel yapılandırma yerine kullanılmamalıdır.
