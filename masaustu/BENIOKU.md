# Kripto İzleme — masaüstü (Windows 11)

Panelin canlı adresini (https://inanhakann-cell.github.io/kripto-izleme/) WebView2 penceresinde açan küçük program.
Strateji, sunucu ve web paneli değişmez; program salt okunur bir pencereden ibarettir.

- İndir: https://github.com/inanhakann-cell/kripto-izleme/releases/latest/download/KriptoIzleme.zip
- Zip'i aç, `KriptoIzleme\KriptoIzleme.exe`'yi çalıştır (ilk açılışta SmartScreen: "Ek bilgi" → "Yine de çalıştır").
- Mikrofon yalnız panel adresine verilir. Çalışmazsa: Ayarlar → Gizlilik → Mikrofon → "Masaüstü uygulamalarının erişmesine izin ver".
- Kapatınca tepside bekler (tepsi menüsünden kapatılabilir); Alt+J pencereyi öne getirir; tepsi menüsünde "Çık".
- Veriler (tema, Jarvis talimatları, ayar): `%LOCALAPPDATA%\KriptoIzleme`.

Derleme: `main`'e `masaustu/` altında her değişiklikte GitHub Actions derler ve "Releases"e yeni sürüm koyar.
Yerelde: `dotnet test masaustu/testler/Testler.csproj` ve `dotnet build masaustu/KriptoIzleme.csproj -c Release`.
