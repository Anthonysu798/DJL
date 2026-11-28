// Fails while any legal fact in the app is still a `[TO FILL: …]` marker.
// Run before an App Store or Play submission:
//   dart run tool/check_legal_fill.dart
import 'dart:io';

final _marker = RegExp(r'\[TO FILL:[^\]]*\]');

/// Every marker under [root], as `path:line: marker`.
List<String> findLegalFillMarkers(Directory root) => [
  for (final file
      in root.listSync(recursive: true).whereType<File>().toList()
        ..sort((a, b) => a.path.compareTo(b.path)))
    if (file.path.endsWith('.dart') || file.path.endsWith('.arb'))
      for (final (i, line) in file.readAsLinesSync().indexed)
        for (final match in _marker.allMatches(line))
          '${file.path}:${i + 1}: ${match[0]}',
];

void main() {
  final found = findLegalFillMarkers(Directory('lib'));
  if (found.isEmpty) {
    stdout.writeln('Every legal fact is filled in.');
    return;
  }
  stderr
    ..writeln('Not ready for the stores: fill these first.')
    ..writeAll(found, '\n')
    ..writeln();
  exitCode = 1;
}
