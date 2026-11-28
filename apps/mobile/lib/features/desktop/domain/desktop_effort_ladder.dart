/// A model's effort levels in slider order, weakest to strongest, as the
/// desktop's `effortLadder.ts` orders them. Providers do not agree on order,
/// so known levels are ranked here; numeric levels are thinking budgets,
/// where -1 means dynamic, the strongest.
const _namedRank = {
  'none': 0,
  'off': 0,
  'minimal': 1,
  'min': 1,
  'low': 2,
  'medium': 3,
  'med': 3,
  'high': 4,
  'xhigh': 5,
  'extra-high': 5,
  'extra_high': 5,
  'max': 6,
  'maximum': 6,
  'ultra': 7,
  'ultrathink': 8,
  'ultracode': 9,
};

/// Strength of one level, or null when the rank table does not know it.
double? desktopEffortRank(String id) {
  final key = id.trim().toLowerCase();
  if (_namedRank[key] case final rank?) return rank.toDouble();
  if (RegExp(r'^-?\d+$').hasMatch(key)) {
    final budget = double.parse(key);
    return budget < 0 ? double.infinity : budget;
  }
  return null;
}

/// Weakest to strongest. A ladder with any level the table does not know
/// keeps the provider's order, since its strength cannot be judged.
List<String> orderDesktopEfforts(Iterable<String> efforts) {
  final levels = efforts.toList();
  final ranks = [for (final level in levels) desktopEffortRank(level)];
  if (ranks.contains(null)) return levels;
  final order = List.generate(levels.length, (i) => i)
    ..sort((a, b) {
      final byRank = ranks[a]!.compareTo(ranks[b]!);
      return byRank == 0 ? a.compareTo(b) : byRank;
    });
  return [for (final i in order) levels[i]];
}

/// The slider's one special stop: Ultracode where it exists, else the top
/// of the ladder (Max, Extra High or High, depending on the provider).
String? desktopTopEffort(List<String> ordered) =>
    ordered.contains('ultracode') ? 'ultracode' : ordered.lastOrNull;

/// The slider's stops, weakest to strongest. Ultrathink is a word the
/// desktop puts at the start of the message, not a setting, and the phone
/// has no prompt control for it, so it is never a stop.
List<String> desktopEffortLadder(Iterable<String> efforts) =>
    orderDesktopEfforts(
      efforts.where((level) => level.trim().toLowerCase() != 'ultrathink'),
    );

/// True while the strongest stop is chosen (the desktop's
/// `isTopEffortSelected`). One-stop ladders never count.
bool desktopIsTopEffort(Iterable<String> efforts, String? effort) {
  final ladder = desktopEffortLadder(efforts);
  return ladder.length > 1 &&
      effort != null &&
      effort == desktopTopEffort(ladder);
}

/// The provider's own label for a level. The desktop never translates
/// these, so the phone shows the same words.
String desktopEffortLabel(String effort) {
  final key = effort.trim().toLowerCase();
  return switch (key) {
    'none' => 'None',
    'off' => 'Off',
    'minimal' || 'min' => 'Minimal',
    'low' => 'Low',
    'medium' || 'med' => 'Medium',
    'high' => 'High',
    'xhigh' || 'extra-high' || 'extra_high' => 'Extra High',
    'max' || 'maximum' => 'Max',
    'ultra' => 'Ultra',
    'ultrathink' => 'Ultrathink',
    'ultracode' => 'Ultracode',
    // Thinking budgets, labelled as the desktop's contract labels them.
    _ when RegExp(r'^-?\d+$').hasMatch(key) =>
      key.startsWith('-') ? 'Dynamic' : '$key Tokens',
    _ =>
      key
          .split(RegExp('[-_ ]'))
          .where((word) => word.isNotEmpty)
          .map((word) => '${word[0].toUpperCase()}${word.substring(1)}')
          .join(' '),
  };
}
