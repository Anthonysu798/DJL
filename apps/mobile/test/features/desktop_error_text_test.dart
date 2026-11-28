import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('errors read as their message, without Dart\'s "Bad state:" prefix', () {
    expect(
      desktopErrorText(StateError('The run has no ID yet. Try again shortly.')),
      'The run has no ID yet. Try again shortly.',
    );
    expect(desktopErrorText(const FormatException('Bad code')), 'Bad code');
    expect(desktopErrorText(Exception('kept')), 'Exception: kept');
  });
}
