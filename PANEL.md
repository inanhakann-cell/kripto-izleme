# Kripto İzleme — Kokpit Paneli

Canlı adres: https://inanhakann-cell.github.io/kripto-izleme/
Masaüstü (Windows): https://github.com/inanhakann-cell/kripto-izleme/releases/latest/download/KriptoIzleme.zip

## Temel kurallar
- **Yalnız okuma:** Panel ve Jarvis emir vermez, kural değiştirmez. Sesle verilen emirler reddedilir.
- **Sahte veri yok:** Veri yokken bileşenler "0. gün" pasif durumunda sakin nefes alır. Gerçek veri gelince yumuşakça kalibre olur.
- **Hafif yapı:** Ağır kütüphane yok; yalnız Canvas, SVG ve CSS kullanılır. Grafikler Lightweight Charts ile çizilir.
  - Animasyonlar `requestAnimationFrame` ile döner, sekme gizlenince durur.
  - `prefers-reduced-motion` açıkken animasyonlar kapanır.
- **Tema:** Koyu tema obsidyen cam görünümünde, neon camgöbeği/zümrüt kenarlı. Açık tema sade.

## Veri kaynakları
| Kaynak | Kullanım |
|---|---|
| `durum.json` | VPS'in her gece gönderdiği sanal portföy durumu |
| Binance spot WS (`data-stream.binance.vision`, miniTicker) | Canlı fiyat, liderler, EKG |
| Binance futures WS (`fstream.binance.com/ws/!forceOrder@arr`) | Likidasyon şeridi |
| Render `/jarvis` ve `/jarvis/ses` | Jarvis sohbeti ve sesi (Gemini) |

## Katmanlar
1. **Arena:**
   - Sol üstte "Bugün canlı" rozeti; neon sekmeler ("Orbital Ağ / Baloncuklar").
   - Radar saat yönünde döner; PORTFÖY çekirdeğinin halkaları nefes alır.
   - 4 kol ve 2 kilit gösterilir: BTC Trend, Fonlama Karşıtı, Emir Akışı, Ters Hafıza; Hasar Kilidi ve Stabil Kilit.
   - Kazanan ve kaybeden lider küreleri süzülür, aralarında parçacıklı Bezier akımlar akar.
   - Bir küreye tıklayınca Coin Röntgen açılır.
   - Baloncuk görünümüne yumuşak geçiş yapılır.
2. **EKG ve zil:**
   - Başlıkta, bugünkü canlı K/Z'yi gösteren EKG soldan sağa akar; ucunda yanıp sönen bir nokta var. Pencere 30 sn ile 3 dk arasında kendini ayarlar; veriler `sessionStorage` içinde tutulur.
   - Zil (varsayılan kapalı) üç kademelidir: kapalı → ±1 → ±2 (portföy %).
   - Zil ayrıca tek coinde %10'u aşan pozisyonları bildirir, her olay için günde bir kez.
3. **Mini göstergeler:**
   - Sharpe: ibre ve yeşil kıvılcım çizgisi.
   - Max düşüş: yay.
   - Korelasyon: gerçek günlerden 10 günlük kayan ortalama dalga izi ve aralık çubuğu.
   - Kayma: ortadan yanan çubuk.
4. **Jarvis plazma küresi:**
   - İki yanda 16'şar simetrik ekolayzer çubuğu.
   - Durum yazıları: `Jarvis hazır` / `Jarvis dinliyor...` / `Jarvis konuşuyor...`.
   - Masaüstünde mikrofon ve hoparlör sesi Web Audio ile gerçek zamanlı senkronlanır.
   - iOS'ta hoparlör senkronu yerine CSS ritmi kullanılır, çünkü MediaElementSource orada sesi kısabilir.
   - Mobilde küre küçülür.
5. **Alt şerit:**
   - Solda WS durumu, akış sayısı ve dakikadaki tik sayısı.
   - Sağdan sola kayan ≥ 25.000 $ likidasyonlar (örnek: `⚡ BTC $142K LONG LİKİDASYON`). Yalnız U30, BTC ve ETH gösterilir; 30 dakikadan eski olanlar düşer.

## Açık işlemler kartı
Kokpitin altında, salt okunur. Üstte son 03:05 kararının kayan şeridi var: açılan (▲/▼), yön değiştiren (⇄) ve kapanan (✕) pozisyonlar. Altta açık pozisyonların sabit tablosu var: yön, ağırlık, giriş günü, canlı K/Z ve katkı; satırlar katkıya göre sıralı. Bir satıra dokununca grafik ve röntgen açılır. Emir verme alanı yok: panel bilinçli olarak salt okunurdur.

## Emir Şefi kartı
Sayfanın altında, sabit bilgi kartı: araştırma sonucu (geçmiş test, ŞARTLI). Canlı veri değildir, emir ya da kural değiştirmez. Kaynak: `arac-evrak` `borsa-asistan/docs/arastirma-raporu.md`.

## Kol detayı ve kaydedici rozeti
- Kol detay satırları tıklanabilir: grafik + "Neden bu pozisyon?" o coine döner, sayfa grafiğe kayar.
- Başlık altında canlı "N Long (±%) · M Short (±%)" özeti (kola katkı = ağırlık × canlı getiri).
- Sıralama: Varsayılan (ağırlık) / Etki (kola canlı katkının mutlak büyüklüğü; ≤3 sn'de bir).
- Kaydedici rozeti durum.json `kaydedici` alanından: `durum` (aktif/gecikmeli/durdu/yok), `son_veri_utc`,
  `kopma_24s_dk`, `max_kopma_dk`. Yeşil: aktif + kopma ≤ 10 dk; sarı: kopma > 10 dk, gecikmeli ya da ölçüm > 26 saat; kırmızı: durdu ya da kopma > 30 dk.
  Ölçüm gecelik (03:05 TR); anlık alarm Telegram bekçisinden gelir. IP/anahtar yok.

## Brüt / net teşhisi ve sağlık
- `gunler[].ayrisim` ve `ayrisim_toplam` (salt okunur): `brut_getiri` (fiyat), `kayma_ve_maliyet` (modelde düşülen işlem maliyeti),
  `fonlama_etkisi` (fonlama verisi yoksa `null`), `net_getiri` (= o günün `portfoy_kz`). Toplam basit toplamdır; ayrışımı olmayan eski günler atlanır.
- "Günlük karar akışı" kartının üstünde tek satır: `Brüt … · Maliyet/kayma … · Fonlama … → Net …`. Veri yoksa uydurmaz, bekleme metni gösterir.
- `kaydedici.disk_yuzde`: yalnız sayı. Rozet ≥ %85 sarı, ≥ %92 kırmızı; yüzde rozet detayında (üzerine gelince). Telegram bekçisi ≥ %85'te uyarır (15 dk'da bir kontrol, 6 saatte bir tekrar).
- Üst rozet: son koşu 26 saatten eskiyse sarı `GECİKMELİ`, ~48 saatten eskiyse kırmızı `GECİKMELİ`.

## Hız
- Grafik kütüphanesi `defer`; hazır olmadan grafik istenirse "Grafik yükleniyor…" yazar, yüklenince çizer. Yazı tipi CSS'i çizimi bloklamaz.
- İlk çizim GitHub API'yi (son koşu saati) beklemez: önce `son_tarih`ten tahmin, kesin saat gelince rozet güncellenir.
- Canlı K/Z açılışları tek istekte (`/api/v3/ticker/tradingDay?symbols=[…]`, en çok 100 sembol). 400 alınırsa sembolü bilinmeyen coinler o oturumda tekil yoldan çözülür.
- Çözülen semboller `localStorage.sembol`'de tutulur; geçersizleşen sembol baştan çözülür.

## Doğrulama
- Playwright testleri: `kokpit_test` 68 kontrol; `rontgen`, `jarvis`, `kayit` ve `terazi` regresyon takımları. Hepsi geçti.
- Ekran kontrolleri: 1366×768, 1920×1080, 390×844 (mobil) ve açık tema. Taşma ya da sayfa hatası yok.
- Performans (ekran kartsız test makinesi):

  | Görünüm | Kare hızı | İşlemci yükü |
  |---|---|---|
  | Orbital | 60 fps | ~%18–21 |
  | Baloncuk | 60 fps | ~%30 |

  Kart `backdrop-filter` ve hareketli SVG filtreleri bu yüzden kaldırıldı.

## Masaüstü uygulaması (`masaustu/`)
- C# WinForms + WebView2 (.NET Framework 4.8).
- Tepsi simgesi, Alt+J kısayolu, mikrofon izni (yalnız panel adresi), tek kopya çalışır.
- Açılışta ve Yenile'de önbelleği atlar (`?t=`). Tepside 3 saatten uzun kaldıysa sayfayı yeniden yükler.
- Eski görünüm kalırsa: **Ctrl+F5**.
- `masaustu/**` değişince GitHub Actions test eder, derler ve yeni sürüm (release) çıkarır.

## Bekleyenler
- 9 Ocak 2027 hatırlatıcısı: `durum.json` gün sayısına bak; düşüş grafiği ve 4×4 korelasyon ısı haritası için onay al.
