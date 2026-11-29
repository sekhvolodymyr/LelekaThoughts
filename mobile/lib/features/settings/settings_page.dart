import 'dart:async';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../store.dart';
import '../../widgets.dart';

import '../../shared/auth_required.dart';

class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key});
  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends StoreState<SettingsPage> {
  late final name = TextEditingController(text: text(app.me?['display_name'])),
      bio = TextEditingController(text: text(app.me?['bio'])),
      websiteInput = TextEditingController(text: text(app.me?['website']));
  late List<String> interests = List<String>.from(app.me?['interests'] ?? []);
  bool busy = false;
  String error = '';
  @override
  void dispose() {
    name.dispose();
    bio.dispose();
    websiteInput.dispose();
    super.dispose();
  }

  Future<void> delete() async {
    final password = TextEditingController(),
        confirmation = TextEditingController();
    final entered = await showDialog<String>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(app.t('Видалити акаунт')),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                app.language == 'uk'
                    ? 'Профіль, публікації та медіа буде видалено. Для Google або входу кодом спочатку повторно увійдіть. Введіть DELETE для підтвердження.'
                    : 'Your profile, posts and media will be deleted. For Google or email-code accounts, sign in again first. Type DELETE to confirm.',
              ),
              const SizedBox(height: 18),
              field(password, 'Пароль', password: true),
              const SizedBox(height: 14),
              field(confirmation, 'DELETE'),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: Text(app.t('Скасувати')),
          ),
          FilledButton(
            onPressed: () {
              if (confirmation.text == 'DELETE')
                Navigator.pop(c, password.text);
            },
            child: Text(app.t('Видалити акаунт')),
          ),
        ],
      ),
    );
    password.dispose();
    confirmation.dispose();
    if (entered == null || !mounted) return;
    setState(() => busy = true);
    try {
      if (entered.isNotEmpty)
        await app.db.auth.signInWithPassword(
          email: app.user!.email!,
          password: entered,
        );
      await app.account({'action': 'delete_account'});
      await app.db.auth.signOut();
      if (mounted) Navigator.popUntil(context, (r) => r.isFirst);
    } catch (e) {
      if (mounted) notice(context, app.message(e));
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (app.me == null) {
      return const NativePage(title: 'Налаштування', body: AuthRequired());
    }
    return NativePage(
      title: 'Налаштування',
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Row(
            children: [
              PersonAvatar(app.me, size: 70),
              const SizedBox(width: 18),
              TextButton.icon(
                onPressed: busy
                    ? null
                    : () async {
                        await attempt(context, () async {
                          final f = await ImagePicker().pickImage(
                            source: ImageSource.gallery,
                            maxWidth: 1000,
                            imageQuality: 85,
                          );
                          if (f == null) return;
                          final media = await app.upload(f);
                          await app.action('profile', {'avatar': media['src']});
                        });
                      },
                icon: const Icon(Icons.photo_outlined),
                label: Text(app.t('Фото')),
              ),
            ],
          ),
          const SizedBox(height: 20),
          field(name, 'Ім’я', maxLength: 60),
          const SizedBox(height: 14),
          field(bio, 'Біо', lines: 3, maxLength: 240),
          const SizedBox(height: 14),
          field(
            websiteInput,
            'Посилання',
            keyboard: TextInputType.url,
            maxLength: 500,
          ),
          const SizedBox(height: 18),
          Text(app.t('Ваші теми')),
          TopicPicker(
            selected: interests,
            onChanged: (v) => setState(() => interests = v),
          ),
          const SizedBox(height: 18),
          DropdownButtonFormField<String>(
            initialValue: app.language,
            decoration: InputDecoration(labelText: app.t('Мова')),
            items: const [
              DropdownMenuItem(value: 'uk', child: Text('Українська')),
              DropdownMenuItem(value: 'en', child: Text('English')),
            ],
            onChanged: (v) {
              if (v != null) app.setLanguage(v);
            },
          ),
          const SizedBox(height: 24),
          const NativeThemePicker(),
          const SizedBox(height: 24),
          if (error.isNotEmpty) Text(error),
          FilledButton(
            onPressed: busy
                ? null
                : () async {
                    setState(() => busy = true);
                    try {
                      await app.action('profile', {
                        'display_name': name.text,
                        'bio': bio.text,
                        'website': websiteInput.text,
                        'interests': interests,
                        'language': app.language,
                        'theme': app.palette.id,
                      });
                      if (context.mounted) notice(context, app.t('Збережено'));
                    } catch (e) {
                      if (mounted) setState(() => error = app.message(e));
                    } finally {
                      if (mounted) setState(() => busy = false);
                    }
                  },
            child: Text(app.t(busy ? 'Завантаження…' : 'Зберегти')),
          ),
          const SizedBox(height: 18),
          if (app.blocks.isNotEmpty) ...[
            Text(
              app.t('Заблоковані користувачі'),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            for (final b in app.blocks)
              ListTile(
                title: Text(text(app.person(b['blocked_id'])['display_name'])),
                trailing: TextButton(
                  onPressed: () => attempt(
                    context,
                    () => app.action('block', {'id': b['blocked_id']}),
                  ),
                  child: Text(app.t('Розблокувати')),
                ),
              ),
          ],
          OutlinedButton(
            onPressed: () async {
              await app.db.auth.signOut();
              if (context.mounted)
                Navigator.popUntil(context, (r) => r.isFirst);
            },
            child: Text(app.t('Вийти')),
          ),
          const SizedBox(height: 12),
          TextButton(
            onPressed: busy ? null : delete,
            style: TextButton.styleFrom(
              foregroundColor: Theme.of(context).colorScheme.error,
            ),
            child: Text(app.t('Видалити акаунт')),
          ),
        ],
      ),
    );
  }
}
