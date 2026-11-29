import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:mime/mime.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'palette.dart';
import 'services/apple_auth.dart' as apple_auth;

import 'core/config.dart';
import 'core/records.dart';
import 'l10n/translations.dart';
export 'core/config.dart';
export 'core/records.dart';

final app = AppStore();

class AppStore extends ChangeNotifier {
  late SharedPreferences prefs;
  SupabaseClient get db => Supabase.instance.client;
  User? get user => db.auth.currentUser;
  String? get uid => user?.id;
  LelekaRecord? get me {
    for (final p in profiles) {
      if (p['id'] == uid) return p;
    }
    return null;
  }

  List<LelekaRecord> profiles = [],
      posts = [],
      stories = [],
      series = [],
      threads = [],
      follows = [],
      saves = [],
      notices = [],
      conversations = [],
      blocks = [],
      reads = [];
  LelekaPalette palette = LelekaPalette.all.first;
  String language = 'uk', error = '';
  bool loading = true,
      admin = false,
      hasMore = true,
      online = true,
      recovering = false;
  int limit = 24, _generation = 0;
  String? _sessionOwner;
  RealtimeChannel? _channel;
  Timer? _refreshTimer;
  bool _eventNeedsFullRefresh = false;
  Future<void>? _refreshWork;
  bool _refreshAgain = false, _needsFullRefresh = false;
  Future<void> initialize() async {
    prefs = await SharedPreferences.getInstance();
    palette = LelekaPalette.fromId(prefs.getString('theme'));
    language = prefs.getString('language') ?? 'uk';
    _sessionOwner = uid;
    db.auth.onAuthStateChange.listen(
      (event) {
        if (_sessionOwner != uid) {
          _sessionOwner = uid;
          _generation++;
          profiles = [];
          posts = [];
          stories = [];
          series = [];
          threads = [];
          follows = [];
          saves = [];
          notices = [];
          conversations = [];
          blocks = [];
          reads = [];
          admin = false;
          loading = true;
          error = '';
          limit = 24;
          notifyListeners();
        }
        if (event.event == AuthChangeEvent.passwordRecovery) recovering = true;
        _subscribe();
        unawaited(refresh());
      },
      onError: (Object e) {
        error = message(e);
        notifyListeners();
      },
    );
    _subscribe();
    unawaited(refresh());
  }

  void _subscribe() {
    if (_channel != null) unawaited(db.removeChannel(_channel!));
    final channel = db.channel('native:${uid ?? 'public'}');
    void changed(PostgresChangePayload payload) {
      _eventNeedsFullRefresh =
          _eventNeedsFullRefresh || payload.table != 'posts';
      _refreshTimer?.cancel();
      _refreshTimer = Timer(const Duration(milliseconds: 400), () {
        final full = _eventNeedsFullRefresh;
        _eventNeedsFullRefresh = false;
        unawaited(refresh(postsOnly: !full));
      });
    }

    channel.onPostgresChanges(
      event: PostgresChangeEvent.all,
      schema: 'public',
      table: 'posts',
      callback: changed,
    );
    if (uid != null) {
      channel.onPostgresChanges(
        event: PostgresChangeEvent.all,
        schema: 'public',
        table: 'notifications',
        filter: PostgresChangeFilter(
          type: PostgresChangeFilterType.eq,
          column: 'recipient_id',
          value: uid!,
        ),
        callback: changed,
      );
    }
    _channel = channel.subscribe();
  }

  Future<void> refresh({bool more = false, bool postsOnly = false}) {
    if (more) limit += 24;
    _refreshAgain = true;
    _needsFullRefresh = _needsFullRefresh || !postsOnly;
    return _refreshWork ??= _drainRefresh();
  }

  Future<void> _drainRefresh() async {
    try {
      while (_refreshAgain) {
        _refreshAgain = false;
        final full = _needsFullRefresh;
        _needsFullRefresh = false;
        await _refreshOnce(postsOnly: !full);
      }
    } finally {
      _refreshWork = null;
    }
  }

  Future<void> _refreshOnce({required bool postsOnly}) async {
    final generation = ++_generation;
    final requestedUid = uid;
    try {
      if (postsOnly) {
        final result = await Future.wait([
          db
              .from('posts')
              .select(postSelect)
              .order('created_at', ascending: false)
              .limit(limit),
          db
              .from('threads')
              .select()
              .order('created_at', ascending: false)
              .limit(100),
        ]).timeout(const Duration(seconds: 25));
        if (generation != _generation || requestedUid != uid) return;
        posts = rows(result[0]);
        threads = rows(result[1]);
        hasMore = posts.length == limit;
        error = '';
        online = true;
        return;
      }
      final result = await Future.wait<dynamic>([
        db.from('profiles').select().order('created_at').limit(200),
        db
            .from('posts')
            .select(postSelect)
            .order('created_at', ascending: false)
            .limit(limit),
        db.from('stories').select().order('created_at').limit(200),
        db
            .from('series')
            .select()
            .order('created_at', ascending: false)
            .limit(100),
        db
            .from('threads')
            .select()
            .order('created_at', ascending: false)
            .limit(100),
        db.from('follows').select().limit(3000),
        if (uid != null) db.from('saves').select() else Future.value([]),
        if (uid != null)
          db
              .from('notifications')
              .select()
              .order('created_at', ascending: false)
              .limit(100)
        else
          Future.value([]),
        if (uid != null)
          db
              .from('conversations')
              .select()
              .order('created_at', ascending: false)
        else
          Future.value([]),
        if (uid != null) db.from('blocks').select() else Future.value([]),
        if (uid != null)
          db.from('message_reads').select()
        else
          Future.value([]),
      ]).timeout(const Duration(seconds: 25));
      if (generation != _generation || requestedUid != uid) return;
      profiles = rows(result[0]);
      posts = rows(result[1]);
      stories = rows(result[2]);
      series = rows(result[3]);
      threads = rows(result[4]);
      follows = rows(result[5]);
      saves = rows(result[6]);
      notices = rows(result[7]);
      conversations = rows(result[8]);
      blocks = rows(result[9]);
      reads = rows(result[10]);
      hasMore = posts.length == limit;
      if (uid != null) {
        final own = await db
            .from('profiles')
            .select()
            .eq('id', uid!)
            .maybeSingle();
        if (generation != _generation || requestedUid != uid) return;
        if (own != null && !profiles.any((p) => p['id'] == uid)) {
          profiles.add(own);
        }
        final isAdmin = await db.rpc('my_admin_status') == true;
        if (generation != _generation || requestedUid != uid) return;
        admin = isAdmin;
      } else {
        admin = false;
      }
      error = '';
      online = true;
    } catch (e) {
      if (generation != _generation || requestedUid != uid) return;
      error = message(e);
      if (e is SocketException || e is TimeoutException) online = false;
    } finally {
      if (generation == _generation) {
        loading = false;
        notifyListeners();
      }
    }
  }

  Future<dynamic> action(String name, [LelekaRecord payload = const {}]) async {
    final result = await db
        .rpc('app_action', params: {'action': name, 'payload': payload})
        .timeout(const Duration(seconds: 25));
    await refresh();
    return result;
  }

  Future<LelekaRecord> account(LelekaRecord payload) async {
    final response = await http
        .post(
          Uri.parse('$website/api/account'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization':
                'Bearer ${db.auth.currentSession?.accessToken ?? publicAnonJwt}',
          },
          body: jsonEncode(payload),
        )
        .timeout(const Duration(seconds: 25));
    final result = row(jsonDecode(response.body));
    if (response.statusCode >= 400) {
      throw Exception(result['error'] ?? t('Не вдалося завершити дію'));
    }
    return result;
  }

  Future<void> signIn(String login, String password) async {
    if (login.contains('@') && !login.startsWith('@')) {
      await db.auth.signInWithPassword(email: login.trim(), password: password);
    } else {
      final result = await account({
        'action': 'username_login',
        'username': login.trim().replaceFirst(RegExp(r'^@'), ''),
        'password': password,
      });
      await db.auth.setSession(text(row(result['session'])['refresh_token']));
    }
    await refresh();
  }

  Future<void> apple() async {
    await apple_auth.signInWithApple(db);
    await refresh();
  }

  Future<void> google() async {
    final response = await http
        .get(
          Uri.parse('$apiUrl/auth/v1/settings'),
          headers: {'apikey': publicKey},
        )
        .timeout(const Duration(seconds: 10));
    if (response.statusCode != 200) {
      throw Exception(t('Не вдалося підключитися до сервісу входу'));
    }
    if (row(jsonDecode(response.body))['external']?['google'] != true) {
      throw Exception(
        t('Вхід через Google ще не налаштовано. Скористайтеся email.'),
      );
    }
    await db.auth.signInWithOAuth(
      OAuthProvider.google,
      redirectTo: authCallback,
      authScreenLaunchMode: LaunchMode.externalApplication,
    );
  }

  Future<LelekaRecord> upload(XFile file, {double? duration}) async {
    final status = row(
      await db.rpc(
        'app_action',
        params: {'action': 'upload_status', 'payload': {}},
      ),
    );
    if (status['enabled'] != true) {
      throw Exception(t('Завантаження медіа тимчасово призупинено'));
    }
    final bytes = await file.readAsBytes();
    if (bytes.length > 50 * 1024 * 1024) {
      throw Exception(t('Один файл має бути до 50 МБ'));
    }
    final type =
        lookupMimeType(file.name, headerBytes: bytes.take(20).toList()) ??
        'application/octet-stream';
    if (!type.startsWith('image/') && !type.startsWith('video/')) {
      throw Exception(t('Оберіть фото або відео'));
    }
    if (type.startsWith('video/') &&
        (duration == null || duration <= 0 || duration > 30)) {
      throw Exception(t('Відео має тривати до 30 секунд'));
    }
    final response = await http
        .post(
          Uri.parse('$apiUrl/functions/v1/media'),
          headers: {
            'apikey': publicKey,
            'Authorization': 'Bearer ${db.auth.currentSession?.accessToken}',
            'Content-Type': type,
          },
          body: bytes,
        )
        .timeout(const Duration(seconds: 90));
    final media = row(jsonDecode(response.body));
    if (response.statusCode != 200)
      throw Exception(media['error'] ?? 'Upload failed');
    return {...media, 'duration': ?duration};
  }

  Future<void> removeMedia(List<LelekaRecord> media) async {
    final paths = media
        .map((m) => text(m['path']))
        .where((p) => p.isNotEmpty)
        .toList();
    if (paths.isNotEmpty) await db.storage.from('media').remove(paths);
  }

  LelekaRecord person(dynamic id) => profiles.firstWhere(
    (p) => p['id'] == id,
    orElse: () => {
      'display_name': t('Видалений користувач'),
      'username': 'deleted',
    },
  );
  bool followed(dynamic id) =>
      follows.any((f) => f['follower_id'] == uid && f['following_id'] == id);
  bool saved(dynamic id) => saves.any((s) => s['post_id'] == id);
  void markChatRead(String id) {
    var changed = false;
    for (final n in notices) {
      if (n['kind'] == 'message' && n['target'] == id && !yes(n['read'])) {
        n['read'] = true;
        changed = true;
      }
    }
    if (changed) notifyListeners();
  }

  void setTheme(String id) {
    palette = LelekaPalette.fromId(id);
    unawaited(prefs.setString('theme', palette.id));
    notifyListeners();
  }

  void setLanguage(String value) {
    language = value;
    unawaited(prefs.setString('language', value));
    notifyListeners();
  }

  String t(String value) =>
      language == 'en' ? (translations[value] ?? value) : value;
  String message(Object e) {
    if (e is SocketException ||
        e is TimeoutException ||
        e is http.ClientException) {
      return t('Немає інтернету. Спробуйте ще раз.');
    }
    if (e is AuthException) return e.message;
    if (e is PostgrestException) return e.message;
    return e.toString().replaceFirst('Exception: ', '');
  }
}
