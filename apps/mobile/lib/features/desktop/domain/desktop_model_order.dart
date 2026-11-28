/// Orders models newest first, the way people expect a model list to read.
///
/// The desktop sends no release dates, so age comes from the name: the
/// version it carries decides, higher first, whether written with dots
/// (`gpt-5.5`, `qwen3.8-27b`) or hyphens (`claude-sonnet-5-5`). A date in
/// the name (`claude-3-5-sonnet-20241022`) only orders models that share a
/// version. Names with no version keep their place at the end. Ties keep
/// the order the desktop sent.
///
/// Claude models are grouped by family first, strongest family first
/// (Mythos, Fable, Opus, Sonnet, Haiku), and run newest first inside each
/// family.
List<T> sortModelsNewestFirst<T>(
  Iterable<T> models,
  String Function(T model) name,
) {
  final indexed = models.indexed.toList();
  indexed.sort((a, b) {
    final byFamily = _familyRank(name(a.$2)).compareTo(_familyRank(name(b.$2)));
    if (byFamily != 0) return byFamily;
    final byAge = _ModelAge.of(name(b.$2)).compareTo(_ModelAge.of(name(a.$2)));
    return byAge != 0 ? byAge : a.$1.compareTo(b.$1);
  });
  return [for (final entry in indexed) entry.$2];
}

const _claudeFamilies = ['mythos', 'fable', 'opus', 'sonnet', 'haiku'];

/// A Claude family's place in the list; every other name shares the last.
int _familyRank(String name) {
  final lower = name.toLowerCase();
  final index = _claudeFamilies.indexWhere(lower.contains);
  return index < 0 ? _claudeFamilies.length : index;
}

/// The name a model is known by: `model`, else the id after `provider::`.
String desktopModelSortName(Map<String, Object?> model) {
  final explicit = model['model'];
  if (explicit is String && explicit.isNotEmpty) return explicit;
  final id = '${model['id'] ?? ''}';
  final split = id.lastIndexOf('::');
  return split < 0 ? id : id.substring(split + 2);
}

class _ModelAge implements Comparable<_ModelAge> {
  const _ModelAge(this.date, this.version);
  final int date;
  final List<int> version;

  static final _date = RegExp(
    r'(?<!\d)(20\d{2})-?(0[1-9]|1[0-2])-?([0-2]\d|3[01])(?!\d)',
  );
  // A minor part is one or two digits after a dot or hyphen, so
  // `sonnet-5-5` reads 5.5 while `k2-0905` and `3-235b` stay 2 and 3.
  static final _version = RegExp(
    r'(\d+)(?:[.-](\d{1,2})(?![\dbmk]))?(?:[.-](\d{1,2})(?![\dbmk]))?',
  );

  static _ModelAge of(String name) {
    final lower = name.toLowerCase();
    final dated = _date.firstMatch(lower);
    final date = dated == null
        ? 0
        : int.parse('${dated[1]}${dated[2]}${dated[3]}');
    // The first version in the name is its generation; a size such as
    // `27b` or a date never counts as one.
    final withoutDate = dated == null
        ? lower
        : lower.replaceRange(dated.start, dated.end, '');
    for (final match in _version.allMatches(withoutDate)) {
      final after = match.end < withoutDate.length
          ? withoutDate[match.end]
          : '';
      if (after == 'b' || after == 'm' || after == 'k') {
        // A parameter count (27b, 8m) is not a version.
        final next = match.end + 1 < withoutDate.length
            ? withoutDate[match.end + 1]
            : '';
        if (!RegExp(r'[a-z]').hasMatch(next)) continue;
      }
      return _ModelAge(date, [
        for (final part in [match[1], match[2], match[3]])
          int.tryParse(part ?? '') ?? 0,
      ]);
    }
    return _ModelAge(date, const []);
  }

  @override
  int compareTo(_ModelAge other) {
    // A versioned model is newer than one without a version.
    if (version.isEmpty != other.version.isEmpty) {
      return version.isEmpty ? -1 : 1;
    }
    for (var i = 0; i < 3; i++) {
      final a = i < version.length ? version[i] : 0;
      final b = i < other.version.length ? other.version[i] : 0;
      if (a != b) return a.compareTo(b);
    }
    return date.compareTo(other.date);
  }
}
