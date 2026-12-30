# Minecraft 26.3 sunucusu

Gerekenler: Java 25+, 4 GB'tan fazla boş RAM ve bu klasörde `server.jar`.
Resmi 26.3 `server.jar` (SHA-1 `33680f5f2ac32864d6d7cf5e56a705fdb3e05f4c`):
https://piston-data.mojang.com/v1/objects/33680f5f2ac32864d6d7cf5e56a705fdb3e05f4c/server.jar

## Çalıştırma

- Windows: `start.bat` dosyasına çift tıklayın. Durdurmak için pencereye `stop` yazın.
- Linux (tmux ile arka planda): `./server.sh start | stop | restart | status | console`
  - Konsoldan çıkış (sunucu açık kalır): `Ctrl+B`, sonra `D`
- Linux VPS, 7/24: `minecraft.service` dosyasının başındaki adımları izleyin.

## OP ve keepInventory

`world/datapacks/sunucu-ayar` datapack'i keepInventory'yi açar ve ilk kez giren herkese OP verir.
Konsoldan elle: `op OyuncuAdi`, geri almak için `deop OyuncuAdi`.
26.3'te kuralın adı `keep_inventory`: `gamerule keep_inventory true`

## Arkadaşların bağlanması (playit.gg, port açmadan)

1. Sunucunun çalıştığı bilgisayara https://playit.gg/download adresinden playit'i kurun.
2. Programı açın, verdiği bağlantıyla hesabınıza ekleyin (claim).
3. Panelde "Minecraft Java" tüneli oluşturun; yerel adres `127.0.0.1`, port `25565`.
4. Panelde görünen adresi arkadaşlarınıza verin. Sunucu ve playit birlikte açık kalmalı.

## Güvenlik

`online-mode=false`, kapalı whitelist ve otomatik OP birlikteyken adresi bulan herkes tam yetki alır,
başkasının adıyla da girebilir. Adresi herkese açık paylaşmayın ve `world` klasörünü yedekleyin.
Kapatmak için konsolda: `whitelist add OyuncuAdi`, sonra `whitelist on`.
