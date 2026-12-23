@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo [1/3] npm run build (tao dist moi nhat)...
call npm run build
if errorlevel 1 (echo Build web that bai. & goto :fail)

rem Ban self-contained: gom .NET 8 runtime + WebView2 loader + dist vao 1 file.
rem Dung luong ~100-150MB, may nguoi choi khong can cai .NET.
echo [2/3] dotnet publish desktop\SomeOS.Desktop.csproj...
if exist release rmdir /s /q release
dotnet publish desktop\SomeOS.Desktop.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:EnableCompressionInSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o release
if errorlevel 1 (echo dotnet publish that bai. & goto :fail)

echo [3/3] Kiem tra file xuat...
if not exist release\SomeOS.exe (echo Khong tao duoc release\SomeOS.exe. & goto :fail)

echo.
echo Xong: %CD%\release\SomeOS.exe
echo Luu y: file se lon (~100-150MB) vi da gom san .NET runtime.
if "%SOMEOS_NOPAUSE%"=="" pause
exit /b 0

:fail
if "%SOMEOS_NOPAUSE%"=="" pause
exit /b 1
