# Как собрать приложения

В корне репозитория два независимых проекта. Для запуска готовых приложений достаточно [выбрать файл в выпуске](https://github.com/NeuroBadger955/BadgerBrowser/releases/tag/windows-0.7-android-1.0).

## Windows x64

Для сборки на Windows подготовьте .NET SDK, инструменты сборки настольных приложений .NET и [Developer Pack для .NET Framework 4.8](https://dotnet.microsoft.com/en-us/download/dotnet-framework/net48). Библиотеки Microsoft WebView2 и файлы фильтров лежат в каталоге `windows`. Сохраните его структуру.

Из корня репозитория в PowerShell выполните команды ниже.

```powershell
dotnet build .\windows\Source\BadgerBrowser.csproj --configuration Release
Copy-Item -Recurse -Force -Path .\windows\Licenses -Destination .\windows\Source\bin\Release\net48\
```

Результат находится в `windows/Source/bin/Release/net48`. Рядом с EXE должны быть конфигурация, `Microsoft.Web.WebView2.Core.dll`, `WebView2Loader.dll` и папки `Filters` и `Licenses`. Для запуска нужен [Evergreen Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/#download).

### Проверки Windows

Из корня проекта в PowerShell с .NET 8 SDK можно запустить тесты фильтра и политики управления страницами.

```powershell
dotnet run --project .\windows\Source\tests\TestRunner.csproj -- .\windows\Filters\HaGeZi-Light.txt
```

Для локальных проверок интерфейса нужны Node.js, Playwright и Chromium.

```powershell
Set-Location windows\Source
npm install --no-save playwright
npx playwright install chromium
node make-start.cjs
node tests/qa.cjs
node tests/custom.cjs
node tests/release07.cjs
```

Сценарии используют имитацию команд WebView2. Файл `BadgerStart-0.7.html` запускается отдельно и не заменяет приложение. [Подробности реализации](../windows/Source/README.md).

## Android

Откройте каталог `android` в Android Studio. Проект использует Gradle Wrapper 8.9, Android Gradle Plugin 8.7.3, SDK Platform 35 и Build Tools 35.0.0. Используйте JDK 17 или совместимую версию. При первом запуске Gradle загружает зависимости.

В Windows из корня репозитория выполните команды ниже.

```powershell
Set-Location android
.\gradlew.bat :app:assembleDebug
```

В Linux или macOS используйте оболочку терминала.

```bash
cd android
./gradlew :app:assembleDebug
```

Файл `android/app/build/outputs/apk/debug/app-debug.apk` подписан отладочным ключом разработчика. Он не обновит установленный релизный APK с другой подписью. Для проверки используйте отдельное тестовое устройство или эмулятор.

Для собственной сборки под распространение используйте свой ключ в Android Studio. В Linux есть и отдельный сценарий `android/build.sh` для JDK и Android SDK 35. Без ключа он выдаёт неподписанный APK. Закрытый ключ официальной тестовой сборки, пароли и локальные настройки не входят в репозиторий.

### Проверки Android

Из папки `android` с полным JDK и Node.js выполните следующие команды в терминале Linux или macOS.

```bash
mkdir -p build/tests
javac -d build/tests app/src/main/java/ru/badgerbrowser/mobile/DomainFilter.java tests/FilterTest.java
java -cp build/tests ru.badgerbrowser.mobile.FilterTest app/src/main/assets/Filters/HaGeZi-Light.txt
npm install --no-save playwright
npx playwright install chromium
node tests/mobile.cjs
```

Для запуска через собственный Chromium задайте переменную `CHROMIUM`. Дополнительные инструкции по Android есть в [README мобильного проекта](../android/README.md).

## Перед выпуском

Проверьте обе сборки и подпись APK, распакуйте ZIP в пустой каталог, сравните файлы с исходным проектом и обновите контрольные суммы. Перепроверьте ссылки и инструкции. Не добавляйте в Git пользовательские профили, резервные копии, файлы ключей, пароли, локальные журналы и результаты с персональными данными.

