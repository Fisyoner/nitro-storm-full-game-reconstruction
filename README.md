# EŞİK

Android için birinci şahıs 3D korku oyunu. Karabel Geçidi'ndeki bakım evinin bekçisisin. Dokuz gece boyunca kapın çalınıyor. Delikten bak, soru sor, insanı "Eğreti"den ayır, kimi içeri alacağına karar ver, onuncu günün sabahındaki tahliyeye kadar dayan.

"No, I'm Not a Human" oyunundan esinlenen özgün bir oyundur: hikâye, karakterler, mekân ve diyaloglar bu oyun için yazıldı.

![Kapı](docs/kapi.jpg)
![Oturma odası](docs/oda.jpg)

- 24 karakter modeli, 22 farklı ziyaretçi, her yeni oyunda değişen Eğretiler
- 9 gece, 8 gün, 12 son, otomatik kayıt
- Türkçe (varsayılan) ve İngilizce; küfür ve yetişkin dili sansürsüz
- Vahşet ayarı (ULTRA / Az): kalıcı kan izleri, yaralar, parçalanan Eğretiler, kanlı ayak izleri
- Yalnızca dokunmatik kontrol, yatay ekran, düşük/orta/yüksek grafik ayarı
- Android 7.0 ve üstü, OpenGL ES 3, 32 ve 64 bit ARM

## Klasörler

| Yol | İçerik |
| --- | --- |
| `game/` | Godot 4.5 projesi |
| `game/story/` | Bütün metinler: `Türkçe \|\| English` |
| `game/scripts/` | `game.gd` kurallar ve kayıt, `main.gd` akış, `house.gd` ev ve ışık, `ui.gd` arayüz, `person.gd` karakter, `snd.gd` ses |
| `game/test/` | `sim.gd` kural simülasyonu, `bot.gd` ekrandaki düğmelere basarak baştan sona oynayan bot, `shot.gd` ekran görüntüleri |
| `tools/` | Karakter, ev, ışık haritası ve ses üretim betikleri, `build_apk.sh` |

## APK derleme

Godot 4.5, Android dışa aktarma şablonları, Java 17+ ve Android build-tools gerekir.

```
KEYSTORE=/yol/anahtar.keystore KEYALIAS=esik KEYPASS=... tools/build_apk.sh /yol/esik.apk
```

İmza anahtarı depoda yoktur. Güncellemelerin eski sürümün üstüne kurulabilmesi için aynı anahtar kullanılmalıdır.

## Kaynaklar

Godot Engine (MIT) · MakeHuman topluluğu ve Ara3D karakter verileri (CC0) · Poly Haven eşya ve dokuları (CC0) · Oswald ve Spectral yazı tipleri (SIL OFL) · Sıvı sıçrama taramaları OpenGameArt (CC0) · Radyo sesi eSpeak NG ile sentezlendi · Diğer bütün sesler ve müzik `tools/synth.py` ile üretildi
