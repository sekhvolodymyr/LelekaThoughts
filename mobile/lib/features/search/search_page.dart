import 'dart:async';

import 'package:flutter/material.dart';

import '../../store.dart';
import '../../widgets.dart';
import '../../posts.dart';
import '../../stories.dart';

import '../../shared/person_tile.dart';

class SearchPage extends StatefulWidget {
  const SearchPage({super.key});
  @override
  State<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends StoreState<SearchPage> {
  final query = TextEditingController();
  int tab = 0;
  List<LelekaRecord> results = [];
  bool busy = true;
  String error = '';
  Timer? timer;
  int generation = 0;
  @override
  void initState() {
    super.initState();
    search();
  }

  @override
  void dispose() {
    timer?.cancel();
    query.dispose();
    super.dispose();
  }

  Future<void> search() async {
    final current = ++generation;
    setState(() => busy = true);
    try {
      final q = query.text.trim().replaceAll(RegExp(r'[%_,()]'), ' ');
      List<LelekaRecord> data;
      if (tab == 0) {
        data = await app.db
            .from('profiles')
            .select()
            .or(
              'display_name.ilike.%$q%,username.ilike.%${q.replaceFirst(RegExp(r'^@'), '')}%',
            )
            .limit(40);
      } else if (tab == 1) {
        data = await app.db
            .from('posts')
            .select(postSelect)
            .eq('deleted', false)
            .ilike('body', '%$q%')
            .order('created_at', ascending: false)
            .limit(40);
      } else {
        data = await app.db
            .from(tab == 2 ? 'threads' : 'series')
            .select()
            .ilike('title', '%$q%')
            .limit(40);
      }
      if (mounted && generation == current) {
        setState(() {
          results = data;
          error = '';
          busy = false;
        });
      }
    } catch (e) {
      if (mounted && current == generation) {
        setState(() {
          error = app.message(e);
          busy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Padding(
        padding: const EdgeInsets.all(18),
        child: TextField(
          key: const ValueKey('search-query'),
          controller: query,
          decoration: InputDecoration(
            hintText: app.t('Пошук…'),
            prefixIcon: const Icon(Icons.search),
          ),
          onChanged: (_) {
            timer?.cancel();
            timer = Timer(const Duration(milliseconds: 300), search);
          },
        ),
      ),
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: [
            for (var i = 0; i < 4; i++)
              TextButton(
                onPressed: () {
                  setState(() => tab = i);
                  search();
                },
                style: TextButton.styleFrom(
                  foregroundColor: i == tab
                      ? app.palette.primary
                      : app.palette.muted,
                ),
                child: Text(app.t(['Люди', 'Пости', 'Ланцюжки', 'Серії'][i])),
              ),
          ],
        ),
      ),
      line(),
      Expanded(
        child: busy
            ? const Center(child: CircularProgressIndicator())
            : error.isNotEmpty
            ? EmptyState(detail: error)
            : results.isEmpty
            ? const EmptyState(title: 'Немає результатів')
            : ListView.builder(
                itemCount: results.length,
                itemBuilder: (c, i) {
                  final item = results[i];
                  if (tab == 0) return PersonTile(item);
                  if (tab == 1) return PostCard(item);
                  return ListTile(
                    leading: const Icon(Icons.link),
                    title: Text(text(item['title'])),
                    trailing: const Icon(Icons.north_east, size: 18),
                    onTap: () => go(
                      context,
                      tab == 2
                          ? ThreadPage(text(item['id']))
                          : SeriesPage(text(item['id'])),
                    ),
                  );
                },
              ),
      ),
    ],
  );
}
