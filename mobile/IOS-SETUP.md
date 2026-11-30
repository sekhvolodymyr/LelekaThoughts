# LelekaThoughts для iPhone

Гілка: codex/flutter-ios. Версія 1.1.1, build 5.
Bundle ID: io.lelekathoughts.app. Мінімальна iOS: 15.0.

Це спільний Flutter-клієнт Android та iOS: стрічка, пости, профілі,
ланцюжки, сторіс, коментарі, чат, блог, модерація, сім тем, українська
та англійська. База й акаунти спільні. Нативні покупки не додаються.

Підготовлено Xcode workspace, AppDelegate/SceneDelegate, іконки,
дозволи фото/камери/мікрофона, OAuth URL scheme, privacy manifest,
нативний Sign in with Apple з nonce та GitHub Actions на macOS.

## Збірка на Mac

Потрібні Xcode 26.x з компонентами iOS та Flutter 3.50.0 / Dart 3.14.0.
Зафіксований відеоплагін використовує нові Swift concurrency API:
типовий Xcode 16.4 runner не підходить. CI вибирає найновіший
встановлений Xcode.

```bash
cd mobile
bash scripts/build-ios.sh simulator
bash scripts/build-ios.sh unsigned
```

Збірка симулятора працює лише у сумісному iOS Simulator.
Непідписаний Runner.app для пристрою не встановлюється на звичайний iPhone.
Не перейменовувати його в IPA й не називати встановлюваним релізом.

## Підпис і TestFlight

1. Зареєструвати io.lelekathoughts.app в Apple Developer і ввімкнути
   Sign in with Apple.
2. Відкрити ios/Runner.xcworkspace, вибрати власну Team у
   Signing & Capabilities та відповідний provisioning profile.
3. Створити застосунок в App Store Connect з тим самим Bundle ID.
4. Налаштувати Apple provider у Supabase для native client ID
   io.lelekathoughts.app. Перевірити дозволений redirect
   io.lelekathoughts.app://login-callback для Google/email.
   Production Auth автоматично не змінюється цим портом.
5. На реальному iPhone перевірити Apple (також Hide My Email), Google,
   email, відновлення сесії, медіа, поширення, чат, блокування й видалення.
   Для Apple перевірити відкликання авторизації при видаленні акаунта
   та поштовий relay.
6. Заповнити Privacy Policy, App Privacy, віковий рейтинг, підтримку,
   скриншоти та дані для App Review за реальною поведінкою сервісу.
   PrivacyInfo.xcprivacy не замінює App Privacy.
7. Виконати bash scripts/build-ios.sh archive, завантажити підписану IPA
   до App Store Connect і після обробки додати тестувальників TestFlight.

Сертифікати, p8/p12, паролі та profiles не зберігати у git або чаті.
Без сертифіката/профілю Apple немає підписаної IPA чи посилання TestFlight.
CI не отримує Apple-секретів і не виконує App Store-публікацію.

## Перевірки

Підтверджено 30.11.2026 на commit dc788264f53286765c29394e457af373be3bd20d:
11 автоматичних тестів, аналіз без warnings/errors, обидві Xcode-збірки,
запуск основного застосунку на iPhone 16 / iOS 18.6 Simulator.
Скриншот показує українську стрічку з даними спільного API.
Toolchain: Flutter 3.50.0, Dart 3.14.0, Xcode 26.3.
CI: https://github.com/sekhvolodymyr/LelekaThoughts/actions/runs/46326649638
Це перевірка старту; усі сценарії взаємодії на iPhone не перевірені.

CI збирає simulator .app і device .app без підпису, встановлює основний
застосунок в iPhone Simulator, перевіряє живий процес і зберігає скриншот.
Артефакти CI зберігаються один день.
Сценарій integration_test/updates_test.dart можна запускати окремо
на Mac: flutter test integration_test/updates_test.dart -d DEVICE_ID.
Перший hosted-прогін цього сценарію не завершився після Xcode-компіляції;
його було скасовано. Успішний UI-сценарій iOS поки не підтверджений.
Цей тест читає публічний API; зміни статей — у fixture-сховищі.
Стан Xcode-збірки дивитися в останньому успішному iOS Preview run.

Локальні тести Apple входу перевіряють nonce, обмін токена й відмову без
identity token через mock API. Справжній Apple login потребує підписаного
застосунку й налаштованого провайдера; він тут не підтверджений.

Офіційні інструкції:
- https://docs.flutter.dev/deployment/ios
- https://supabase.com/docs/guides/auth/social-sign-in/auth-apple
- https://developer.apple.com/app-store/review/guidelines/#login-services
