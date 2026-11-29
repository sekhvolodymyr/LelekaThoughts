import '../profile/profile_page.dart';

import 'dart:async';

import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../posts.dart';

class AdminPage extends StatefulWidget {
  const AdminPage({super.key});
  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  List<LelekaRecord> reports = [];
  String error = '';
  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    try {
      reports = await app.db
          .from('reports')
          .select()
          .eq('status', 'open')
          .order('created_at');
    } catch (e) {
      error = app.message(e);
    }
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => NativePage(
    title: 'Адмінпанель',
    body: !app.admin
        ? const EmptyState()
        : ListView(
            padding: const EdgeInsets.all(20),
            children: [
              if (error.isNotEmpty) Text(error),
              for (final r in reports)
                Padding(
                  padding: const EdgeInsets.only(bottom: 20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${r['target_type']} · ${app.person(r['reporter_id'])['username']}',
                        style: TextStyle(
                          color: app.palette.muted,
                          fontSize: 11,
                        ),
                      ),
                      Text(text(r['reason'])),
                      Wrap(
                        spacing: 8,
                        children: [
                          TextButton(
                            onPressed: () => go(
                              context,
                              r['target_type'] == 'profile'
                                  ? ProfilePage(text(r['target_id']))
                                  : ThreadPage(
                                      text(r['target_id']),
                                      single: true,
                                    ),
                            ),
                            child: Text(app.t('Відкрити')),
                          ),
                          TextButton(
                            onPressed: () async {
                              await attempt(
                                context,
                                () => app.action('admin', {
                                  'id': r['target_id'],
                                  'operation': r['target_type'] == 'profile'
                                      ? 'suspend'
                                      : r['target_type'] == 'story'
                                      ? 'hide_story'
                                      : 'hide_post',
                                }),
                              );
                              await load();
                            },
                            child: Text(
                              app.t(
                                r['target_type'] == 'profile'
                                    ? 'Призупинити акаунт'
                                    : 'Приховати',
                              ),
                            ),
                          ),
                          TextButton(
                            onPressed: () async {
                              await attempt(
                                context,
                                () => app.action('admin', {
                                  'id': r['id'],
                                  'operation': 'resolve',
                                }),
                              );
                              await load();
                            },
                            child: Text(app.t('Розглянуто')),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              if (reports.isEmpty) const EmptyState(),
            ],
          ),
  );
}
