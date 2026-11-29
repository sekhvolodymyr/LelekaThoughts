import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../editor.dart';

class DraftsPage extends StatefulWidget {
  const DraftsPage({super.key});
  @override
  State<DraftsPage> createState() => _DraftsPageState();
}

class _DraftsPageState extends State<DraftsPage> {
  List<LelekaRecord> drafts = [];
  String error = '';
  @override
  void initState() {
    super.initState();
    app.db
        .from('drafts')
        .select()
        .order('updated_at', ascending: false)
        .then((data) {
          if (mounted) setState(() => drafts = data);
        })
        .catchError((Object e) {
          if (mounted) setState(() => error = app.message(e));
        });
  }

  @override
  Widget build(BuildContext context) => NativePage(
    title: 'Мої чернетки',
    body: ListView(
      children: [
        if (error.isNotEmpty) Text(error),
        for (final d in drafts)
          ListTile(
            title: Text(
              text(d['body']),
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
            ),
            subtitle: Text(ago(d['updated_at'])),
            onTap: () async {
              LelekaRecord? parent;
              if (d['parent_id'] != null) {
                parent = await app.db
                    .from('posts')
                    .select(postSelect)
                    .eq('id', d['parent_id'])
                    .maybeSingle();
              }
              if (context.mounted) await go(context, Editor(parent: parent));
            },
          ),
        if (drafts.isEmpty) const EmptyState(),
      ],
    ),
  );
}
