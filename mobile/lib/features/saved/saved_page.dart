import 'dart:async';

import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../posts.dart';

class SavedPage extends StatefulWidget {
  const SavedPage({super.key});
  @override
  State<SavedPage> createState() => _SavedPageState();
}

class _SavedPageState extends StoreState<SavedPage> {
  List<LelekaRecord> posts = [];
  String error = '';
  bool loading = true;
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      final ids = app.saves.map((s) => text(s['post_id'])).toList();
      posts = ids.isEmpty
          ? []
          : await app.db
                .from('posts')
                .select(postSelect)
                .inFilter('id', ids)
                .order('created_at', ascending: false);
    } catch (e) {
      error = app.message(e);
    }
    if (mounted) setState(() => loading = false);
  }

  @override
  Widget build(BuildContext context) => NativePage(
    title: 'Збережене',
    body: RefreshIndicator(
      onRefresh: () async {
        await app.refresh();
        await load();
      },
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (loading) const Center(child: CircularProgressIndicator()),
          if (error.isNotEmpty) EmptyState(detail: error),
          for (final p in posts.where((p) => app.saved(p['id']))) PostCard(p),
          if (!loading && posts.where((p) => app.saved(p['id'])).isEmpty)
            const EmptyState(
              detail: 'Збережіть пост або ланцюжок, щоб повернутися до нього.',
            ),
        ],
      ),
    ),
  );
}
