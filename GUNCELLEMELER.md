# Kripto İzleme — Güncellemeler (19–20 Aralık 2026)

Tüm eklemeler **salt okunur**. 4 kollu dondurulmuş çekirdeğe (karar kuralları, ağırlıklar, K/Z hesabı) dokunulmadı; emir verme alanı yok.

## 1. Kol detayı (Emir Akışı · Fonlama Karşıtı · Ters Hafıza · BTC Trend)
- Coin satırları tıklanabilir (fareyle üzerine gelince vurgu ve el imleci, klavyede Enter). Tıklanan coin grafikte ve "Neden bu pozisyon?" kartında açılır, sayfa yumuşakça grafiğe kayar.
- Başlığın altında canlı özet satırı: `7 Long (+%0,78) · 8 Short (−%1,00)`. Yüzdeler o tarafın kola katkısıdır (ağırlık × canlı getiri). WebSocket fiyatlarıyla saniyede bir güncellenir.
- Sıralama düğmesi:
  - **Varsayılan**: ağırlığa göre.
  - **Etki**: kola canlı katkısı en büyük olan coinler üstte. Satırlar zıplamasın diye bu sıra en fazla 3 saniyede bir yenilenir.

## 2. Kaydedici rozeti (gerçek VPS verisi)
- `durum.json` → `kaydedici` alanları:

  | Alan | Anlamı |
  |---|---|
  | `durum` | aktif / gecikmeli / durdu / yok |
  | `son_veri_utc` | kaydedicinin yazdığı son verinin zamanı |
  | `kopma_24s_dk` | son 24 saatteki toplam kopma (dk) |
  | `max_kopma_dk` | en uzun tek kopma (dk) |
  | `disk_yuzde` | disk doluluğu (yalnız sayı) |

  IP, dosya yolu ya da anahtar içermez. Önceki günün özeti beyaz listeden geçer, yalnız sayısal sayaçlar panele gider.
- Rozet renkleri:
  - **yeşil**: aktif ve son 24 saatteki toplam kopma ≤ 10 dk;
  - **sarı**: kopma > 10 dk, veri gecikmeli, ölçüm 26 saatten eski ya da disk ≥ %85;
  - **kırmızı**: kaydedici durdu, kopma > 30 dk ya da disk ≥ %92.
- Karnedeki "Kaydedici kopması ≤ 30 dk" satırı aynı değerden dolar.
- Telegram bekçisi 15 dakikada bir diski kontrol eder; %85 ve üstünde uyarır, en fazla 6 saatte bir tekrarlar.
- Ölçüm gecede bir kez alınır (03:05 TR). Anlık kopma alarmı Telegram bekçisinden gelir.

## 3. Brüt / net teşhisi
- Her güne `ayrisim` alanı eklenir; birikmiş toplam `ayrisim_toplam`'da tutulur. Dört bileşen:
  - `brut_getiri`
  - `kayma_ve_maliyet`
  - `fonlama_etkisi`
  - `net_getiri`
- Üçünün toplamı resmi günlük K/Z'ye (`portfoy_kz`) eşittir. K/Z hesabı değişmedi, yalnız parçalarına ayrıldı.
- Fonlama verisi gelmeyen günde değer uydurulmaz, `null` yazılır.
- Panelde "Günlük karar akışı" kartının üstünde gösterilir: `Brüt … · Maliyet/kayma … · Fonlama … → Net …` ve altında toplamı. Gün içi canlı K/Z yalnız fiyattan hesaplanır; 03:05 resmi kapanışıyla arasındaki fark bu satırda görünür.
- Buradaki maliyet, K/Z'den düşülen model maliyetidir. 00:05'te ölçülen gerçek kayma ayrıca tutulur; karnedeki "00:05 kayma ≤ %0,15" satırı ondan gelir.

## 4. Üst rozet bayatlığı
- Son koşu 26 saatten eskiyse sarı **GECİKMELİ**, yaklaşık 48 saatten eskiyse kırmızı **GECİKMELİ** gösterilir.

## 5. U30 evren kontrolü
- Aktif 30 coinin hepsi normal kripto. Emtia, altın, stabilcoin ya da tokenize hisse yok.
- **GRAM** altın değil: fiyatı yaklaşık 0,77 $, günlük oynaklığı %5,5.
- Bu tür semboller koddaki üç süzgeçle zaten dışarıda kalıyor:
  - dışlama listesi: stabil coinler, PAXG, XAUT, XAU, XAG;
  - düşük oynaklık süzgeci;
  - "spot + vadeli birlikte olmalı" şartı: hisse kontratlarının spotu olmadığı için evrene giremezler.

## 6. Hız güncellemesi

| Ölçüm (canlı) | Masaüstü önce → sonra | Telefon önce → sonra |
|---|---|---|
| İlk görüntü | 0,89 → 0,52 sn | 0,40 → 0,21 sn |
| Veri ekranda | 1,21 → 0,88 sn | 0,61 → 0,41 sn |
| Canlı K/Z | 2,9 → 1,6 sn | 1,9 → 1,0 sn |
| Açılış istekleri | 32 → 9 | 32 → 9 |

- Grafik kütüphanesi ertelenmiş yükleniyor, yazı tipi sayfanın çizilmesini bekletmiyor.
- İlk ekran GitHub'dan "son koşu saati" cevabını beklemiyor; kesin saat gelince rozet güncelleniyor.
- 25 coinin açılış fiyatı tek istekte geliyor (`ticker/tradingDay`). İstek başarısız olursa eski yöntemle tek tek çekiliyor.
- Coinlerin Binance sembolleri tarayıcıda hatırlanıyor.

## 7. Küçük düzeltmeler
- Kayma değeri artık `−%0,30` biçiminde yazılıyor (önce `%−0,30` görünüyordu).

## Doğrulama
- **VPS:** 633/633 test geçti.
- **Panel:** 326/326 test geçti (Jarvis, ses, Coin Röntgen, açık işlemler, kol detayı, sağlık, hız). Masaüstü, iPhone genişliği ve açık temada yana taşma yok, sayfa hatası yok.
- **Sürümler:**
  - VPS kodu 56e87e0 (sunucuya kuruldu);
  - panel 92f0143.
- **Bekleyen:** brüt/net satırı ve disk yüzdesi bu geceki 03:05 koşusundan sonra canlıda dolacak.
