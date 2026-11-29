import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

typedef AppleCredentialLoader = Future<AuthorizationCredentialAppleID> Function(
  String hashedNonce,
);

Future<void> signInWithApple(
  SupabaseClient client, {
  AppleCredentialLoader? authorize,
}) async {
  final random = Random.secure();
  final nonce = base64Url.encode(
    List<int>.generate(32, (_) => random.nextInt(256)),
  );
  final hashedNonce = sha256.convert(utf8.encode(nonce)).toString();
  final credential =
      await (authorize?.call(hashedNonce) ??
          SignInWithApple.getAppleIDCredential(
            scopes: [
              AppleIDAuthorizationScopes.email,
              AppleIDAuthorizationScopes.fullName,
            ],
            nonce: hashedNonce,
          ));
  final token = credential.identityToken;
  if (token == null || token.isEmpty) {
    throw const AuthException('Apple did not return an identity token');
  }
  await client.auth.signInWithIdToken(
    provider: OAuthProvider.apple,
    idToken: token,
    nonce: nonce,
  );
  // Apple returns the name only on first authorization; it is display data.
  final name = [
    credential.givenName,
    credential.familyName,
  ].whereType<String>().where((part) => part.trim().isNotEmpty).join(' ');
  if (name.isNotEmpty) {
    await client.auth.updateUser(UserAttributes(data: {'display_name': name}));
  }
}
