@echo off
cd /d "%~dp0"
if not exist server.jar (
  echo server.jar yok. https://www.minecraft.net/download/server adresinden 26.3 surumunu indirin.
  pause
  exit /b 1
)
rem Java 25 gerekir: winget install EclipseAdoptium.Temurin.25.JRE
java -version
java -Xms4G -Xmx4G -jar server.jar nogui
pause
