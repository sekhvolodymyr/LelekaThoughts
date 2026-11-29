import 'package:flutter/material.dart';

import '../store.dart';
import '../widgets.dart';
import '../auth.dart';

class AuthRequired extends StatelessWidget {
  const AuthRequired({super.key});
  @override
  Widget build(BuildContext context) => EmptyState(
    title: 'Увійдіть, щоб долучитися',
    action: FilledButton(
      onPressed: () => showAuth(context),
      child: Text(app.t('Увійти')),
    ),
  );
}
