import '../messages/messages_page.dart';
import '../settings/settings_page.dart';

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../auth.dart';
import '../../posts.dart';
import '../../stories.dart';

import '../../features/messages/messages_page.dart';

class ProfilePage extends StatefulWidget {
  final String id;
  final bool embedded;
  const ProfilePage(this.id, {super.key, this.embedded = false});
  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends StoreState<ProfilePage> {
  LelekaRecord? profile;
  List<LelekaRecord> posts = [], collections = [];
  int tab = 0;
  bool loading = true;
  String error = '';
  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void didUpdateWidget(ProfilePage old) {
    super.didUpdateWidget(old);
    if (old.id != widget.id) load();
  }

  Future<void> load() async {
    try {
      profile = await app.db
          .from('profiles')
          .select()
          .eq('id', widget.id)
          .maybeSingle();
      collections = await app.db
          .from('series')
          .select()
          .eq('author_id', widget.id)
          .order('created_at', ascending: false);
      if (tab == 2) {
        final reposts = await app.db
            .from('reposts')
            .select('post_id')
            .eq('user_id', widget.id);
        final ids = reposts.map((r) => text(r['post_id'])).toList();
        posts = ids.isEmpty
            ? []
            : await app.db
                  .from('posts')
                  .select(postSelect)
                  .inFilter('id', ids)
                  .order('created_at', ascending: false)
                  .limit(200);
      } else {
        posts = await app.db
            .from('posts')
            .select(postSelect)
            .eq('author_id', widget.id)
            .order('created_at', ascending: false)
            .limit(200);
      }
      final pinned = profile?['pinned_post'];
      posts.sort(
        (a, b) => a['id'] == pinned
            ? -1
            : b['id'] == pinned
            ? 1
            : text(b['created_at']).compareTo(text(a['created_at'])),
      );
      error = '';
    } catch (e) {
      error = app.message(e);
    }
    if (mounted) setState(() => loading = false);
  }

  Future<void> moderation(String action) async {
    if (!await ensureAuth(context) || !mounted) return;
    if (action == 'report') {
      final reason = await prompt(context, 'Причина');
      if (reason != null && mounted) {
        await attempt(
          context,
          () => app.action('report', {
            'id': widget.id,
            'target_type': 'profile',
            'reason': reason,
          }),
        );
      }
    } else if (await confirm(
      context,
      app.blocks.any((b) => b['blocked_id'] == widget.id)
          ? 'Розблокувати'
          : 'Заблокувати',
    )) {
      if (mounted) {
        await attempt(context, () => app.action('block', {'id': widget.id}));
      }
      await load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final own = app.uid == widget.id;
    final p = profile;
    if (p == null) {
      final body = loading
          ? const Center(child: CircularProgressIndicator())
          : EmptyState(title: 'Немає результатів', detail: error);
      return widget.embedded ? body : NativePage(title: 'Профіль', body: body);
    }
    final body = RefreshIndicator(
      onRefresh: load,
      child: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    PersonAvatar(p, size: 76),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            text(p['display_name']),
                            style: const TextStyle(
                              fontSize: 21,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            '@${p['username']}',
                            style: TextStyle(
                              color: app.palette.muted,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (own)
                      IconButton(
                        tooltip: app.t('Налаштування'),
                        onPressed: () async {
                          await go(context, const SettingsPage());
                          await load();
                        },
                        icon: const Icon(Icons.settings_outlined),
                      ),
                  ],
                ),
                if (yes(p['is_demo']))
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(
                      app.t('Демонстраційний профіль'),
                      style: TextStyle(fontSize: 11, color: app.palette.muted),
                    ),
                  ),
                if (text(p['bio']).isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      text(p['bio']),
                      style: const TextStyle(height: 1.6),
                    ),
                  ),
                if (text(p['website']).startsWith('https://') ||
                    text(p['website']).startsWith('http://'))
                  TextButton.icon(
                    onPressed: () => launchUrl(
                      Uri.parse(text(p['website'])),
                      mode: LaunchMode.externalApplication,
                    ),
                    icon: const Icon(Icons.link, size: 16),
                    label: Text(
                      text(p['website']),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                Wrap(
                  spacing: 20,
                  children: [
                    Text(
                      '${app.follows.where((f) => f['following_id'] == widget.id).length} ${app.t('Підписники')}',
                      style: TextStyle(fontSize: 12, color: app.palette.muted),
                    ),
                    Text(
                      '${app.follows.where((f) => f['follower_id'] == widget.id).length} ${app.t('Підписки профілю')}',
                      style: TextStyle(fontSize: 12, color: app.palette.muted),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                if (!own)
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      FilledButton(
                        onPressed: () async {
                          if (await ensureAuth(context) && context.mounted) {
                            await attempt(
                              context,
                              () => app.action('follow', {'id': widget.id}),
                            );
                          }
                        },
                        child: Text(
                          app.t(
                            app.followed(widget.id)
                                ? 'Ви підписані'
                                : 'Підписатися',
                          ),
                        ),
                      ),
                      if (!yes(p['is_demo']))
                        OutlinedButton(
                          onPressed: () async {
                            if (await ensureAuth(context) && context.mounted) {
                              await go(context, ChatPage(recipient: widget.id));
                            }
                          },
                          child: Text(app.t('Повідомлення')),
                        ),
                      PopupMenuButton<String>(
                        onSelected: moderation,
                        itemBuilder: (_) => [
                          PopupMenuItem(
                            value: 'report',
                            child: Text(app.t('Поскаржитися')),
                          ),
                          PopupMenuItem(
                            value: 'block',
                            child: Text(
                              app.t(
                                app.blocks.any(
                                      (b) => b['blocked_id'] == widget.id,
                                    )
                                    ? 'Розблокувати'
                                    : 'Заблокувати',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                if (collections.isNotEmpty) ...[
                  const SizedBox(height: 22),
                  SizedBox(
                    height: 104,
                    child: ListView(
                      scrollDirection: Axis.horizontal,
                      children: collections
                          .map(
                            (s) => SizedBox(
                              width: 92,
                              child: InkWell(
                                onTap: () =>
                                    go(context, SeriesPage(text(s['id']))),
                                child: Padding(
                                  padding: const EdgeInsets.only(right: 12),
                                  child: Column(
                                    children: [
                                      Container(
                                        height: 72,
                                        decoration: BoxDecoration(
                                          color: app.palette.accent,
                                          borderRadius: BorderRadius.circular(
                                            14,
                                          ),
                                        ),
                                        child: const Center(
                                          child: Icon(
                                            Icons.auto_stories_outlined,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(height: 6),
                                      Text(
                                        text(s['title']),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(fontSize: 10),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          )
                          .toList(),
                    ),
                  ),
                ],
              ],
            ),
          ),
          Row(
            children: [
              for (var i = 0; i < 3; i++)
                Expanded(
                  child: TextButton(
                    onPressed: () {
                      setState(() => tab = i);
                      load();
                    },
                    style: TextButton.styleFrom(
                      foregroundColor: tab == i
                          ? app.palette.primary
                          : app.palette.muted,
                    ),
                    child: Text(app.t(['Пости', 'Ланцюжки', 'Репости'][i])),
                  ),
                ),
            ],
          ),
          line(),
          if (error.isNotEmpty) EmptyState(detail: error),
          if (tab == 1)
            ...app.threads
                .where((t) => t['author_id'] == widget.id)
                .map(
                  (t) => ListTile(
                    leading: const Icon(Icons.link),
                    title: Text(text(t['title'])),
                    trailing: const Icon(Icons.north_east, size: 18),
                    onTap: () => go(context, ThreadPage(text(t['id']))),
                  ),
                )
          else
            ...posts.map((p) => PostCard(p, key: ValueKey(p['id']))),
          if (!loading &&
              (tab == 1
                  ? !app.threads.any((t) => t['author_id'] == widget.id)
                  : posts.isEmpty))
            const EmptyState(),
        ],
      ),
    );
    return widget.embedded
        ? body
        : NativePage(
            title: 'Профіль',
            body: body,
            actions: [
              IconButton(
                onPressed: () => shareLink('profile/${widget.id}'),
                icon: const Icon(Icons.ios_share),
              ),
            ],
          );
  }
}
