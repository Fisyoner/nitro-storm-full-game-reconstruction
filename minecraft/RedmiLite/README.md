# Redmi Lite (Minecraft Java 26.3)

Redmi 13C gibi zayıf telefonlar için kaynak paketi olarak çalışan hafif shader. Iris / OptiFine gerekmez.

- Sallanan yaprak, çimen, çiçek, fidan ve ekinler; dalgalanan su
- Ağaç ve çatı altında ucuz gölge (gerçek zamanlı gölge haritası yok)
- Canlı renkler, sıcak meşale ışığı, suda gökyüzü yansıması
- Ek render geçişi ve ek doku okuması yok

Kurulum: `RedmiLite-26.3.zip` dosyasını `resourcepacks` klasörüne at, Ayarlar > Kaynak Paketleri'nden aç.

Sadece 26.3 içindir. Sodium kuruluysa arazi shader'ı devre dışı kalır.

Ayarlar `terrain.vsh` ve `terrain.fsh` dosyalarının başındadır. Değişiklikten sonra `python3 build.py` zip'i yeniden üretir.
