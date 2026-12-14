# Anonimleştirme ve veri güvenliği

- Dışa aktarım API'si yalnızca ADMIN oturumuna açıktır; CSV'de öğrenci/öğretmen adları, e-posta ve iç kullanıcı kimlikleri yer almamalıdır.
- Katılımcılar P-XXXXX, okullar S01 gibi kodlarla sunulur. Kod eşleştirme tablosu aynı dışa aktarımda paylaşılmaz.
- Serbest metin için e-posta ve telefon maskeleme uygulanır; bu yöntem her türlü dolaylı tanımlayıcıyı ortadan kaldırmaz. Yayın öncesi insan incelemesi gerekir.
- CSV dışa aktarımında analiz için REAL statüsündeki kayıtlar seçilir; DEMO/SYNTHETIC/TEST kayıtları araştırma sonuçlarına katılmamalıdır.
- Oturum belirteçleri hash olarak saklanır; çerez HttpOnly ve SameSite=Strict'tir; üretimde Secure bayrağı gerekir.
- Yedekleme, erişim günlüğü, saklama süresi, ihlal müdahale süreci ve silme prosedürü kurumsal yapılandırmada ayrıca tanımlanmalıdır.

Tam anonimlik iddiası yapılmaz. Küçük okul/grup örneklemlerinde dolaylı tanımlama riski ayrıca değerlendirilmelidir.
