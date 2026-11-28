// Port of apps/web/src/lib/providerDiscovery.ts ranking: lower scores mean
// stronger intent; fuzzy matching only on primary (weight 0) fields.
import 'dart:math' as math;

typedef DiscoveryField = ({String? value, int weight});

String normalizeDiscoveryText(String? value) {
  if (value == null || value.isEmpty) return '';
  return value
      .toLowerCase()
      .replaceAll(RegExp(r'[:/_-]+'), ' ')
      .replaceAll(RegExp(r'\s+'), ' ')
      .trim();
}

String _compact(String value) => value.replaceAll(RegExp(r'\s+'), '');

int? _subsequence(String value, String query) {
  if (query.isEmpty) return 0;
  var queryIndex = 0, first = -1, previous = -1, gaps = 0;
  for (var i = 0; i < value.length; i++) {
    if (value[i] != query[queryIndex]) continue;
    if (first == -1) first = i;
    if (previous != -1) gaps += i - previous - 1;
    previous = i;
    queryIndex += 1;
    if (queryIndex == query.length) {
      return first * 2 + gaps * 4 + math.min(64, value.length - query.length);
    }
  }
  return null;
}

int? _tokenCoverage(String value, String query) {
  final tokens = query.split(' ').where((t) => t.isNotEmpty).toList();
  if (tokens.length <= 1) return null;
  var offset = 0, distance = 0;
  for (final token in tokens) {
    final index = value.indexOf(token, offset);
    if (index == -1) return null;
    distance += index - offset;
    offset = index + token.length;
  }
  return distance;
}

int? _score(String value, String query, {required bool fuzzy}) {
  if (query.isEmpty) return 0;
  if (value.isEmpty) return null;
  final compactValue = _compact(value), compactQuery = _compact(query);
  if (value == query || compactValue == compactQuery) return 0;
  if (value.startsWith(query) || compactValue.startsWith(compactQuery)) {
    return 10;
  }
  final words = value.split(' ').where((w) => w.isNotEmpty).toList();
  final wordIndex = words.indexWhere((w) => w.startsWith(query));
  if (wordIndex != -1) return 20 + wordIndex;
  final boundary = value.indexOf(' $query');
  if (boundary != -1) return 30 + boundary;
  final phrase = value.indexOf(query);
  if (phrase != -1) return 40 + phrase;
  final coverage = _tokenCoverage(value, query);
  if (coverage != null) return 80 + coverage;
  if (!fuzzy) return null;
  final subsequence = _subsequence(compactValue, compactQuery);
  return subsequence == null ? null : 120 + subsequence;
}

int? _scoreFields(String query, List<DiscoveryField> fields) {
  if (query.isEmpty) return 0;
  int? best;
  for (final field in fields) {
    final score = _score(
      normalizeDiscoveryText(field.value),
      query,
      fuzzy: field.weight == 0,
    );
    if (score == null) continue;
    final weighted = field.weight + score;
    if (best == null || weighted < best) best = weighted;
  }
  return best;
}

List<T> rankDiscoveryItems<T>(
  List<T> items,
  String query,
  List<DiscoveryField> Function(T item) fields,
) {
  final normalized = normalizeDiscoveryText(query);
  if (normalized.isEmpty) return [...items];
  final ranked = <(T, int, int)>[];
  for (var i = 0; i < items.length; i++) {
    final score = _scoreFields(normalized, fields(items[i]));
    if (score != null) ranked.add((items[i], score, i));
  }
  ranked.sort((a, b) => a.$2 != b.$2 ? a.$2 - b.$2 : a.$3 - b.$3);
  return [for (final entry in ranked) entry.$1];
}
