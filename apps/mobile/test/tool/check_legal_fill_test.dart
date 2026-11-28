import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../../tool/check_legal_fill.dart';

void main() {
  test('finds every unfilled legal marker with its file and line', () {
    final dir = Directory.systemTemp.createTempSync('legal_fill');
    addTearDown(() => dir.deleteSync(recursive: true));
    File('${dir.path}/a.dart').writeAsStringSync(
      "const ok = 'Acme Ltd';\nconst name = '[TO FILL: operator legal name]';\n",
    );
    Directory('${dir.path}/sub').createSync();
    File('${dir.path}/sub/b.dart').writeAsStringSync('// nothing here\n');
    final found = findLegalFillMarkers(dir);
    expect(found, hasLength(1));
    expect(found.single, endsWith("a.dart:2: [TO FILL: operator legal name]"));
  });

  test('a filled app has no markers', () {
    final dir = Directory.systemTemp.createTempSync('legal_fill');
    addTearDown(() => dir.deleteSync(recursive: true));
    File('${dir.path}/a.dart').writeAsStringSync("const name = 'Acme Ltd';\n");
    expect(findLegalFillMarkers(dir), isEmpty);
  });
}
