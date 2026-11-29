import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:leleka_thoughts/services/apple_auth.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  AuthorizationCredentialAppleID credential(String? token) =>
      AuthorizationCredentialAppleID(
        authorizationCode: 'fixture-authorization-code',
        identityToken: token,
        userIdentifier: 'fixture-user',
        givenName: null,
        familyName: null,
        email: null,
        state: null,
      );
  test('Apple nonce binds the native credential request to Supabase token exchange', () async {
    final exchanges = <Map<String, dynamic>>[];
    final hashes = <String>[];
    final client = SupabaseClient(
      'https://auth.example.invalid',
      'public-test-key',
      authOptions: const AuthClientOptions(autoRefreshToken: false),
      httpClient: MockClient((request) async {
        expect(request.url.path, '/auth/v1/token');
        expect(request.url.queryParameters['grant_type'], 'id_token');
        exchanges.add(jsonDecode(request.body) as Map<String, dynamic>);
        final payload = base64Url.encode(
          utf8.encode(
            jsonEncode({
              'exp': DateTime.now().millisecondsSinceEpoch ~/ 1000 + 3600,
            }),
          ),
        );
        return http.Response(
          jsonEncode({
            'access_token': 'eyJhbGciOiJIUzI1NiJ9.$payload.fixture',
            'refresh_token': 'fixture-refresh-token',
            'token_type': 'bearer',
            'expires_in': 3600,
            'user': {
              'id': '90000000-0000-4000-8000-000000000001',
              'aud': 'authenticated',
              'role': 'authenticated',
              'app_metadata': {},
              'user_metadata': {},
              'created_at': '2026-11-30T00:00:00Z',
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }),
    );
    try {
      for (var i = 0; i < 2; i++) {
        await signInWithApple(
          client,
          authorize: (hash) async {
            hashes.add(hash);
            return credential('fixture-apple-token');
          },
        );
      }
      expect(exchanges.length, 2);
      expect(exchanges[0]['provider'], 'apple');
      expect(exchanges[0]['id_token'], 'fixture-apple-token');
      expect(exchanges[0]['nonce'], isNot(exchanges[1]['nonce']));
      for (var i = 0; i < 2; i++) {
        expect(base64Url.decode(exchanges[i]['nonce'] as String).length, 32);
        expect(
          sha256
              .convert(utf8.encode(exchanges[i]['nonce'] as String))
              .toString(),
          hashes[i],
        );
      }
    } finally {
      await client.dispose();
    }
  });
  test(
    'Missing Apple identity token never creates a Supabase session',
    () async {
      var requests = 0;
      final client = SupabaseClient(
        'https://auth.example.invalid',
        'public-test-key',
        authOptions: const AuthClientOptions(autoRefreshToken: false),
        httpClient: MockClient((request) async {
          requests++;
          return http.Response('{}', 500);
        }),
      );
      try {
        await expectLater(
          signInWithApple(client, authorize: (_) async => credential(null)),
          throwsA(isA<AuthException>()),
        );
        expect(requests, 0);
        expect(client.auth.currentSession, isNull);
      } finally {
        await client.dispose();
      }
    },
  );
}
