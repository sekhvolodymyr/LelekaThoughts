import '../messages/messages_page.dart';
import '../profile/profile_page.dart';

import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../posts.dart';

import '../../shared/auth_required.dart';
import '../../features/messages/messages_page.dart';

class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key});
  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends StoreState<NotificationsPage> {
  @override
  Widget build(BuildContext context) {
    if (app.uid == null) return AuthRequired();
    final groups = <String, List<LelekaRecord>>{};
    for (final n in app.notices) {
      final key =
          '${n['kind']}:${n['target']}:${text(n['created_at']).split('T').first}';
      groups.putIfAbsent(key, () => []).add(n);
    }
    const verbs = {
      'like': ['вподобали ваш пост', 'liked your post'],
      'repost': ['поширили ваш пост', 'reposted your post'],
      'comment': ['прокоментували ваш пост', 'commented on your post'],
      'reply': ['відповіли на ваш коментар', 'replied to your comment'],
      'follow': ['підписалися на вас', 'followed you'],
      'message': ['надіслали повідомлення', 'sent you a message'],
    };
    return RefreshIndicator(
      onRefresh: app.refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: () =>
                  attempt(context, () => app.action('read_notifications')),
              icon: const Icon(Icons.done_all),
              label: Text(app.t('Прочитати все')),
            ),
          ),
          for (final group in groups.values)
            Builder(
              builder: (c) {
                final n = group.first, person = app.person(n['actor_id']);
                final count = group.map((n) => n['actor_id']).toSet().length;
                return Material(
                  color: group.any((n) => !yes(n['read']))
                      ? app.palette.accent.withValues(alpha: .4)
                      : Colors.transparent,
                  child: ListTile(
                    leading: PersonAvatar(person),
                    title: Text(
                      '${person['display_name']}${count > 1
                          ? app.language == 'uk'
                                ? ' та ще ${count - 1}'
                                : ' and ${count - 1} others'
                          : ''} ${verbs[n['kind']]?[app.language == 'uk' ? 0 : 1] ?? ''}',
                      style: const TextStyle(fontSize: 12, height: 1.6),
                    ),
                    subtitle: Text(
                      ago(n['created_at']),
                      style: const TextStyle(fontSize: 10),
                    ),
                    onTap: () => go(
                      context,
                      n['kind'] == 'follow'
                          ? ProfilePage(text(n['actor_id']))
                          : n['kind'] == 'message'
                          ? ChatPage(conversation: text(n['target']))
                          : ThreadPage(text(n['target']), single: true),
                    ),
                  ),
                );
              },
            ),
          if (groups.isEmpty) const EmptyState(title: 'Немає нових сповіщень'),
        ],
      ),
    );
  }
}
