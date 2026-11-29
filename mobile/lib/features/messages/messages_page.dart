import 'dart:async';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../auth.dart';
import '../../posts.dart';
import '../../stories.dart';

import '../../shared/auth_required.dart';

class MessagesPage extends StatefulWidget {
  const MessagesPage({super.key});
  @override
  State<MessagesPage> createState() => _MessagesPageState();
}

class _MessagesPageState extends StoreState<MessagesPage> {
  @override
  Widget build(BuildContext context) {
    if (app.uid == null) return const AuthRequired();
    return RefreshIndicator(
      onRefresh: app.refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          Align(
            alignment: Alignment.centerRight,
            child: TextButton.icon(
              onPressed: () => newChat(context),
              icon: const Icon(Icons.add),
              label: Text(app.t('Новий діалог')),
            ),
          ),
          for (final c in app.conversations)
            Builder(
              builder: (context) {
                final other = c['member_a'] == app.uid
                    ? c['member_b']
                    : c['member_a'];
                final p = app.person(other);
                final unread = app.notices
                    .where(
                      (n) =>
                          n['kind'] == 'message' &&
                          n['target'] == c['id'] &&
                          !yes(n['read']),
                    )
                    .length;
                return ListTile(
                  leading: PersonAvatar(p),
                  title: Text(
                    text(p['display_name']),
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  subtitle: Text(
                    c['status'] == 'pending'
                        ? app.t(
                            c['initiator'] == app.uid
                                ? 'Очікує на прийняття'
                                : 'Запит на спілкування',
                          )
                        : '@${p['username']}',
                    style: TextStyle(fontSize: 11, color: app.palette.muted),
                  ),
                  trailing: unread > 0
                      ? Badge(label: Text('$unread'))
                      : const Icon(Icons.chat_bubble_outline, size: 18),
                  onTap: () =>
                      go(context, ChatPage(conversation: text(c['id']))),
                );
              },
            ),
          if (app.conversations.isEmpty)
            EmptyState(
              title: 'Новий діалог',
              detail: 'Почніть із пошуку людини або відкрийте її профіль.',
              action: OutlinedButton(
                onPressed: () => newChat(context),
                child: Text(app.t('Новий діалог')),
              ),
            ),
        ],
      ),
    );
  }
}

Future<void> newChat(
  BuildContext context, {
  String? post,
  String? series,
}) async {
  if (!await ensureAuth(context) || !context.mounted) return;
  final selected = await showDialog<String>(
    context: context,
    builder: (c) => Dialog(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 450, maxHeight: 550),
        child: PersonChooser(),
      ),
    ),
  );
  if (selected == null || !context.mounted) return;
  if (post != null || series != null) {
    final result = await attempt(
      context,
      () => app.action('send', {
        'recipient_id': selected,
        'body': app.t(post != null ? 'Пост' : 'Серії'),
        'share_post': ?post,
        'share_series': ?series,
      }),
    );
    if (result != null && context.mounted) {
      await go(context, ChatPage(conversation: text(result['id'])));
    }
  } else {
    await go(context, ChatPage(recipient: selected));
  }
}

class PersonChooser extends StatefulWidget {
  const PersonChooser({super.key});
  @override
  State<PersonChooser> createState() => _PersonChooserState();
}

class _PersonChooserState extends State<PersonChooser> {
  String query = '';
  @override
  Widget build(BuildContext context) {
    final list = app.profiles
        .where(
          (p) =>
              p['id'] != app.uid &&
              !yes(p['is_demo']) &&
              !app.blocks.any((b) => b['blocked_id'] == p['id']) &&
              '${p['display_name']} ${p['username']}'.toLowerCase().contains(
                query.toLowerCase(),
              ),
        )
        .toList();
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Padding(
          padding: const EdgeInsets.all(20),
          child: TextField(
            autofocus: true,
            decoration: InputDecoration(labelText: app.t('Пошук')),
            onChanged: (v) => setState(() => query = v),
          ),
        ),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            children: [
              for (final p in list)
                ListTile(
                  leading: PersonAvatar(p),
                  title: Text(text(p['display_name'])),
                  subtitle: Text('@${p['username']}'),
                  onTap: () => Navigator.pop(context, text(p['id'])),
                ),
              if (list.isEmpty) const EmptyState(title: 'Немає результатів'),
            ],
          ),
        ),
      ],
    );
  }
}

class ChatPage extends StatefulWidget {
  final String? recipient, conversation;
  const ChatPage({super.key, this.recipient, this.conversation});
  @override
  State<ChatPage> createState() => _ChatPageState();
}

class _ChatPageState extends StoreState<ChatPage> {
  final input = TextEditingController(), scroll = ScrollController();
  List<LelekaRecord> messages = [];
  LelekaRecord? selected;
  String? recipient, id;
  String error = '';
  bool busy = false, loading = true;
  RealtimeChannel? subscription;
  Timer? reloadTimer;
  bool reloading = false, reloadAgain = false;
  late final String? accountOwner;
  String get draftKey => 'native.message:$accountOwner:$recipient';
  @override
  void initState() {
    super.initState();
    accountOwner = app.uid;
    recipient = widget.recipient;
    id = widget.conversation;
    initialize();
  }

  Future<void> initialize() async {
    selected = app.conversations.cast<LelekaRecord?>().firstWhere((c) {
      if (c == null) return false;
      if (id != null) return c['id'] == id;
      return c['member_a'] == recipient || c['member_b'] == recipient;
    }, orElse: () => null);
    if (selected != null) {
      id = text(selected!['id']);
      recipient = text(
        selected!['member_a'] == app.uid
            ? selected!['member_b']
            : selected!['member_a'],
      );
    }
    input.text = app.prefs.getString(draftKey) ?? '';
    await load();
    subscribe();
  }

  void subscribe() {
    if (id == null || subscription != null) return;
    subscription = app.db
        .channel('native-chat:$id')
        .onPostgresChanges(
          event: PostgresChangeEvent.insert,
          schema: 'public',
          table: 'messages',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'conversation_id',
            value: id!,
          ),
          callback: (_) {
            reloadTimer?.cancel();
            reloadTimer = Timer(const Duration(milliseconds: 250), () async {
              if (!mounted) return;
              if (reloading) {
                reloadAgain = true;
                return;
              }
              reloading = true;
              do {
                reloadAgain = false;
                await load();
              } while (reloadAgain && mounted);
              reloading = false;
            });
          },
        )
        .subscribe();
  }

  Future<void> markRead() async {
    if (app.uid != accountOwner) return;
    if (id != null) {
      try {
        await app.db.rpc(
          'app_action',
          params: {
            'action': 'read_chat',
            'payload': {'id': id},
          },
        );
        if (mounted) app.markChatRead(id!);
      } catch (e) {
        /* Retain the local state for a manual retry. */
      }
    }
  }

  Future<void> load() async {
    if (app.uid != accountOwner) return;
    try {
      if (id != null) {
        messages = await app.db
            .from('messages')
            .select()
            .eq('conversation_id', id!)
            .order('created_at', ascending: false)
            .limit(300);
        messages = messages.reversed.toList();
        selected = await app.db
            .from('conversations')
            .select()
            .eq('id', id!)
            .maybeSingle();
        await markRead();
      }
      error = '';
    } catch (e) {
      error = app.message(e);
    }
    if (mounted) setState(() => loading = false);
    bottom();
  }

  void bottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (scroll.hasClients) {
        scroll.animateTo(
          scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 180),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  void dispose() {
    reloadTimer?.cancel();
    if (subscription != null) unawaited(app.db.removeChannel(subscription!));
    input.dispose();
    scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final person = app.person(recipient),
        pending = selected?['status'] == 'pending',
        incoming = pending && selected?['initiator'] != app.uid;
    if (app.uid == null || app.uid != accountOwner) {
      return const NativePage(title: 'Повідомлення', body: AuthRequired());
    }
    final disabled =
        selected?['status'] == 'declined' ||
        pending && (incoming || messages.isNotEmpty);
    return NativePage(
      title: text(person['display_name']),
      body: Column(
        children: [
          ListTile(
            dense: true,
            leading: PersonAvatar(person, size: 32),
            title: Text(
              '@${person['username']}',
              style: TextStyle(color: app.palette.muted, fontSize: 12),
            ),
          ),
          if (pending)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              color: app.palette.accent,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    app.t(
                      incoming ? 'Запит на спілкування' : 'Очікує на прийняття',
                    ),
                    style: const TextStyle(fontSize: 12),
                  ),
                  if (incoming)
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final accept in [true, false])
                          TextButton(
                            onPressed: () async {
                              await attempt(
                                context,
                                () => app.action('accept_chat', {
                                  'id': id,
                                  'accept': accept,
                                }),
                              );
                              await load();
                            },
                            child: Text(
                              app.t(accept ? 'Прийняти' : 'Відхилити'),
                            ),
                          ),
                      ],
                    ),
                ],
              ),
            ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : RefreshIndicator(
                    onRefresh: load,
                    child: ListView(
                      controller: scroll,
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: const EdgeInsets.all(18),
                      children: [
                        for (final m in messages)
                          Align(
                            alignment: m['sender_id'] == app.uid
                                ? Alignment.centerRight
                                : Alignment.centerLeft,
                            child: Container(
                              constraints: BoxConstraints(
                                maxWidth:
                                    MediaQuery.sizeOf(context).width * .78,
                              ),
                              margin: const EdgeInsets.only(bottom: 12),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: m['sender_id'] == app.uid
                                    ? app.palette.accent
                                    : app.palette.sidebar,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(
                                    text(m['body']),
                                    style: const TextStyle(
                                      fontSize: 13,
                                      height: 1.5,
                                    ),
                                  ),
                                  if (m['share_post'] != null)
                                    TextButton(
                                      onPressed: () => go(
                                        context,
                                        ThreadPage(
                                          text(m['share_post']),
                                          single: true,
                                        ),
                                      ),
                                      child: Text('${app.t('Пост')} ↗'),
                                    ),
                                  if (m['share_series'] != null)
                                    TextButton(
                                      onPressed: () => go(
                                        context,
                                        SeriesPage(text(m['share_series'])),
                                      ),
                                      child: Text('${app.t('Серії')} ↗'),
                                    ),
                                  Text(
                                    (DateTime.tryParse(text(m['created_at']))
                                                ?.toLocal()
                                                .toIso8601String()
                                                .split('T')
                                                .last ??
                                            '')
                                        .substring(0, 5),
                                    style: TextStyle(
                                      fontSize: 9,
                                      color: app.palette.muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        if (messages.isEmpty)
                          const EmptyState(title: 'Новий діалог'),
                      ],
                    ),
                  ),
          ),
          if (error.isNotEmpty)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Text(
                error,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          if (selected?['status'] == 'declined')
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(app.t('Запит відхилено')),
            )
          else
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 8, 14, 14),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: TextField(
                      controller: input,
                      enabled: !disabled,
                      minLines: 1,
                      maxLines: 5,
                      maxLength: 4000,
                      onChanged: (v) => app.prefs.setString(draftKey, v),
                      decoration: InputDecoration(
                        hintText: app.t('Напишіть повідомлення…'),
                        counterText: '',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    tooltip: app.t('Надіслати'),
                    onPressed: busy || disabled
                        ? null
                        : () async {
                            if (input.text.trim().isEmpty ||
                                recipient == null) {
                              return;
                            }
                            setState(() => busy = true);
                            try {
                              final result = await app.action('send', {
                                'recipient_id': recipient,
                                'body': input.text,
                              });
                              id = text(result['id']);
                              input.clear();
                              await app.prefs.remove(draftKey);
                              await load();
                              subscribe();
                            } catch (e) {
                              if (mounted) {
                                setState(() => error = app.message(e));
                              }
                            } finally {
                              if (mounted) setState(() => busy = false);
                            }
                          },
                    icon: const Icon(Icons.send_outlined),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
