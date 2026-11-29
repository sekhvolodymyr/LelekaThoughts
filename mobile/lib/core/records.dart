import 'config.dart';

typedef LelekaRecord = Map<String, dynamic>;
LelekaRecord row(dynamic value) =>
    value is Map ? Map<String, dynamic>.from(value) : {};
List<LelekaRecord> rows(dynamic value) =>
    value is List ? value.map(row).toList() : [];
String text(dynamic value) => value?.toString() ?? '';
String mediaUrl(dynamic value) {
  final source = text(value);
  if (source.isEmpty) return '';
  final uri = Uri.tryParse(source);
  return uri != null && !uri.hasScheme
      ? Uri.parse('$website/').resolve(source).toString()
      : source;
}

bool yes(dynamic value) => value == true;
