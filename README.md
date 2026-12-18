# kripto-izleme

Kripto sanal izlemenin (4 kollu dondurulmuş çekirdek, **gerçek para yok, emir yok**) günlük durum yedeği.

- `durum.json`: Avrupa VPS'i her gün 00:05 UTC koşusundan sonra yazar (sanal ağırlıklar, günlük kâr/zarar, kayma, alarmlar).
- Okuyanlar: borsa botunun `/kripto` komutu ve `arac-evrak` deposundaki dış bekçi (bugün commit yoksa Telegram uyarısı).
- Yazma yetkisi yalnız bu depoya ait VPS deploy key'inde. Kod ve kurulum: `arac-evrak` deposu, `borsa-asistan/deploy/kripto/KURULUM.md`.
