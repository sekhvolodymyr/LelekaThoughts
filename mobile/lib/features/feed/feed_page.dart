import 'dart:async';

import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../auth.dart';
import '../../posts.dart';
import '../../stories.dart';
import '../../editor.dart';

class FeedPage extends StatefulWidget {
  const FeedPage({super.key});
  @override
  State<FeedPage> createState() => _FeedPageState();
}

class _FeedPageState extends StoreState<FeedPage> {
  bool following = false, more = false;
  final scroll = ScrollController();
  @override
  void initState() {
    super.initState();
    scroll.addListener(() {
      if (scroll.position.extentAfter < 400 &&
          !more &&
          app.hasMore &&
          !app.loading) {
        loadMore();
      }
    });
  }

  @override
  void dispose() {
    scroll.dispose();
    super.dispose();
  }

  Future<void> loadMore() async {
    setState(() => more = true);
    await app.refresh(more: true);
    if (mounted) setState(() => more = false);
  }

  @override
  Widget build(BuildContext context) {
    var list = app.posts
        .where((p) => !yes(p['deleted']) || p['thread_id'] != null)
        .toList();
    if (following) {
      list = list
          .where(
            (p) =>
                app.followed(p['author_id']) ||
                rows(p['reposts']).any((r) => app.followed(r['user_id'])),
          )
          .toList();
    } else {
      final interests = List<String>.from(app.me?['interests'] ?? []);
      int score(LelekaRecord p) =>
          List<String>.from(p['topics'] ?? []).any(interests.contains) ? 1 : 0;
      list.sort(
        (a, b) => score(b).compareTo(score(a)) != 0
            ? score(b).compareTo(score(a))
            : text(b['created_at']).compareTo(text(a['created_at'])),
      );
    }
    return RefreshIndicator(
      onRefresh: app.refresh,
      child: ListView(
        controller: scroll,
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          Row(
            children: [
              for (final v in [false, true])
                Expanded(
                  child: InkWell(
                    onTap: () => setState(() => following = v),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 15),
                      decoration: BoxDecoration(
                        border: Border(
                          bottom: BorderSide(
                            color: following == v
                                ? app.palette.primary
                                : app.palette.border,
                            width: following == v ? 2 : 1,
                          ),
                        ),
                      ),
                      child: Text(
                        app.t(v ? 'Підписки' : 'Для тебе'),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontWeight: following == v
                              ? FontWeight.w600
                              : FontWeight.normal,
                          color: following == v
                              ? app.palette.primary
                              : app.palette.muted,
                          fontSize: 13,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const StoryStrip(),
          line(),
          InkWell(
            onTap: () async {
              if (await ensureAuth(context) && context.mounted) {
                await go(context, const Editor());
              }
            },
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
              child: Row(
                children: [
                  PersonAvatar(app.me, size: 36),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      app.t('З чого починається твоя ідея?'),
                      style: TextStyle(fontSize: 12, color: app.palette.muted),
                    ),
                  ),
                  const Icon(Icons.add, size: 20),
                ],
              ),
            ),
          ),
          line(),
          if (app.loading)
            const Padding(
              padding: EdgeInsets.all(48),
              child: Center(child: CircularProgressIndicator()),
            ),
          if (app.error.isNotEmpty)
            EmptyState(
              title: 'Не вдалося завантажити дані',
              detail: app.error,
              action: TextButton(
                onPressed: app.refresh,
                child: Text(app.t('Спробувати ще')),
              ),
            ),
          if (!app.loading && list.isEmpty && app.error.isEmpty)
            EmptyState(
              detail: following
                  ? 'Підписуйтесь на креаторів, щоб бачити їхні пости тут.'
                  : 'Додайте першу публікацію',
            ),
          for (final p in list) PostCard(p, key: ValueKey(p['id'])),
          if (app.hasMore)
            Padding(
              padding: const EdgeInsets.all(16),
              child: TextButton(
                onPressed: more ? null : loadMore,
                child: Text(app.t(more ? 'Завантаження…' : 'Завантажити ще')),
              ),
            ),
        ],
      ),
    );
  }
}
