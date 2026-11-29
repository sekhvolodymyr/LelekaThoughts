import '../drafts/drafts_page.dart';

import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../posts.dart';

class MyThreadsPage extends StatelessWidget {
  const MyThreadsPage({super.key});
  @override
  Widget build(BuildContext context) => NativePage(
    title: 'Мої ланцюжки',
    body: ListView(
      children: [
        for (final t in app.threads.where((t) => t['author_id'] == app.uid))
          ListTile(
            leading: const Icon(Icons.link),
            title: Text(text(t['title'])),
            trailing: const Icon(Icons.north_east),
            onTap: () => go(context, ThreadPage(text(t['id']))),
          ),
        if (!app.threads.any((t) => t['author_id'] == app.uid))
          const EmptyState(
            detail: 'Створіть перший ланцюжок через «Продовжити» під власним постом.',
          ),
        ListTile(
          leading: const Icon(Icons.edit_note),
          title: Text(app.t('Мої чернетки')),
          onTap: () => go(context, const DraftsPage()),
        ),
      ],
    ),
  );
}
