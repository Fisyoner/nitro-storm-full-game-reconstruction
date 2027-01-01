# Anadolu Sürüş – Türkiye Sürüş Simülatörü

Gerçek harita verisiyle kurulmuş, tarayıcıda çalışan açık dünya sürüş oyunu. Zorunlu görev ve kilitli içerik yoktur. Bir araç seç, Türkiye'nin istediğin yerine git ve sür.

## Çalıştırma

Node.js 20.19+ veya 22.12+ gerekir.

```bash
npm install
npm run dev        # geliştirme: http://localhost:5173
npm run build      # dist/ klasörünü üretir
npm start          # üretilen sürümü 4173 portunda ve yerel ağda sunar
```

Telefonda oynamak için bilgisayarda `npm run build && npm start` çalıştır, sonra aynı ağdaki telefondan `http://<bilgisayarın-IP'si>:4173` adresini aç. WebGL 2 destekli güncel bir tarayıcı ve donanım hızlandırma gerekir.

## İçerik

| | |
|---|---|
| Yerleşimler | 81 il, 974 ilçe, 1.023 şehir/belde, 37.347 köy, 36.574 mahalle, 6.959 mezra (hepsi aranabilir) |
| Yollar | Yaklaşık 800 bin km: otoyol, devlet yolu, sokak, köy yolu, köprü, tünel |
| Binalar | Yaklaşık 4,25 milyon gerçek bina izi |
| Arazi | Gerçek yükseklik modeli ve arazi örtüsü |
| Araçlar | 75 markadan 491 model, 795 araç ve donanım; her model için Blender'da üretilmiş gövde; oyun içinden yenisi eklenebilir |
| Yarışlar | Sokak, otoyol, pist, drift, zamana karşı ve dağ türlerinde 14 isteğe bağlı parkur |

- **Sürüş:** manuel, otomatik, yarı otomatik ve sıralı şanzıman; debriyaj ve stop etme; P/R/N/D; ABS, ESP ve çekiş kontrolü; süspansiyon, lastik ve ağırlık transferi; hasar ve yakıt.
- **Çevre:** trafik yapay zekâsı, trafik ışıkları, levhalar, gece/gündüz, mevsimler, yağmur, kar, sis, fırtına.
- **Görüntü:** PBR malzemeler, düzlemsel yansımalar, bloom, hacimsel sis, ortam gölgelemesi, yumuşak güneş gölgeleri, vernik katmanı, hareket bulanıklığı, ACES Filmic ton eşleme. Dört grafik ayarı vardır.

## Kontroller

Tuşların tümü **Ayarlar → Kontroller** bölümünden değiştirilebilir. Oyun kumandası da desteklenir. Dokunmatik ekranda direksiyon, pedallar, debriyaj, vites ve el freni ekranda görünür.

| Tuş | İşlev | Tuş | İşlev |
|---|---|---|---|
| W / ↑ | Gaz | Z / X | Sol / sağ sinyal |
| S / ↓ | Fren | F | Dörtlü flaşör |
| A D / ← → | Direksiyon | L / K | Farlar / uzun far |
| Sol Shift | Debriyaj | H | Korna |
| Boşluk | El freni | B | Silecek |
| E / Q | Vites büyüt / küçült | C | Kamera |
| 1–7, 0, 9, 8 | Vitesler, N, R, P | V , . | Arkaya, sola, sağa bak |
| I | Motoru çalıştır / durdur | J | Hız sabitleyici |
| R | Aracı yola al | Y | Yakıt al / şarj et |
| M / G | Harita / galeri | U / O | Göstergeleri gizle / serbest kamera |
| Esc | Duraklat | | |

## Bilinen sınırlar

- Araç gövdeleri Blender'da gerçek ölçülere, gövde tipine ve döneme göre betikle üretilen **temsili** modellerdir (iç mekânlar oyunda üretilir); gerçek araçların birebir kopyası değildir. Marka logosu kullanılmaz. Teknik değerler yuvarlanmıştır.
- Dünyadaki bütün araçlar yoktur. Katalog genişletilebilir, ama eksiktir.
- Bina izi olmayan yerleşimlerde sokak boyu yapılar yordamsal olarak doldurulur. Cepheler her yerde temsilidir.
- Yol verisindeki eksik ve hatalar oyuna da yansır. Karmaşık kavşakların birkaç noktasında şeritler arasında yarım metreye varan basamaklar kalmıştır.
- Yaya yoktur. Trafik, oyuncunun çevresinde üretilir.
- Oyun yazılımsal görüntüleyicide test edildi; gerçek ekran kartı ve telefonlardaki kare hızı ölçülmedi.

## Testler

```bash
npm test                          # birim testleri: veri, araç modelleri, fizik, trafik, rota, ağ örgüsü
npm run test:e2e                  # tarayıcıda uçtan uca testler (Playwright ve Chromium gerekir)
npm run test:e2e -- surus yaris   # yalnızca seçilen takımlar
```

## Araç modelleri (Blender)

Gövdeler, farlar, ızgaralar ve jantlar `tools/blender/cars` içindeki Blender betikleriyle üretilir ve `public/assets/cars` altına paketlenir. Yalnızca modelleri veya kataloğu değiştirirken gerekir:

```bash
pip install bpy                                              # Python modülü olarak Blender
node tools/blender/cars/list.mjs list.json                   # katalogdaki gövdeler
python tools/blender/cars/export.py list.json raw 0/1        # modelle (0/4 … 3/4 ile dört parçaya bölünebilir)
node tools/blender/cars/pack.mjs raw list.json               # sadeleştir, sıkıştır, paketle
```

Tek bir modele özgü oran ve yüz ayarları `models.py` içindedir.

## Yapı

- `src/world` – harita karolarının akışı, arazi/yol/bina örgüsü, rota bulma (Web Worker)
- `src/vehicle`, `src/data/cars.js` – araç fiziği ve kataloğu
- `src/render` – malzemeler, gökyüzü, araç gövdeleri, son işleme
- `src/game`, `src/ui` – trafik, yarış, navigasyon, ses, kamera, arayüz
- `public/data` – sıkıştırılmış harita karoları; `tools/geo` bunları kaynak veriden üretir

## Kaynaklar

- Yollar, yerleşimler, binalar: © OpenStreetMap katkıcıları (ODbL), Overture Maps Foundation
- Yükseklik: AWS Terrain Tiles (Terrarium)
- Dokular ve gökyüzü: Poly Haven (CC0)
- Cami modeli: PicoBerry (CC BY 4.0)

## Android (APK)

`android/derle.sh` oyunu ve bütün haritayı tek bir APK'ya koyar (yaklaşık 250 MB, Android 8.0+, internet gerektirmez). Uygulama, paketteki dosyaları yalnızca telefonun kendi içinden erişilen küçük bir sunucuyla WebView'e verir.

```bash
sudo apt install aapt apksigner zipalign dalvik-exchange   # ayrıca Node ve JDK
npm install && android/derle.sh                            # → android/build/anadolu-surus.apk
```

İmza anahtarı `android/anahtar.jks` ilk derlemede oluşur ve depoya konmaz. Saklayın: başka anahtarla imzalanan sürüm eskisinin üzerine kurulamaz. Yeni sürümde `AndroidManifest.xml` içindeki `versionCode` artırılmalıdır.
