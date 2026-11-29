import '../features/profile/profile_page.dart';

import 'package:flutter/material.dart';

import '../store.dart';
import '../widgets.dart';
import '../auth.dart';

class PersonTile extends StatelessWidget {
  final LelekaRecord person;
  const PersonTile(this.person, {super.key});
  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 3),
    leading: PersonAvatar(person),
    title: Text(
      text(person['display_name']),
      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
    ),
    subtitle: Text(
      '@${person['username']}',
      style: TextStyle(fontSize: 11, color: app.palette.muted),
    ),
    onTap: () => go(context, ProfilePage(text(person['id']))),
    trailing: app.uid == person['id']
        ? null
        : IconButton(
            tooltip: app.t(
              app.followed(person['id']) ? 'Ви підписані' : 'Підписатися',
            ),
            onPressed: () async {
              if (await ensureAuth(context) && context.mounted) {
                await attempt(
                  context,
                  () => app.action('follow', {'id': person['id']}),
                );
              }
            },
            icon: Icon(
              app.followed(person['id']) ? Icons.check : Icons.add,
              color: app.palette.primary,
            ),
          ),
  );
}
