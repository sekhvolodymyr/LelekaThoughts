import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'store.dart';
import 'app/application.dart';
export 'app/application.dart' show LelekaApplication, HomeShell;

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Supabase.initialize(
    url: apiUrl,
    publishableKey: publicKey,
    debug: false,
  );
  await app.initialize();
  runApp(const LelekaApplication());
}
