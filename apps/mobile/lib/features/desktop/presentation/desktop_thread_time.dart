import 'package:flutter/widgets.dart';
import 'package:intl/intl.dart';

/// A short, localized time for a chat row, the way a messages app shows it:
/// the clock time today, the weekday this week, otherwise the date.
String desktopThreadTimeLabel(
  BuildContext context,
  DateTime time, {
  DateTime? now,
}) {
  final current = now ?? DateTime.now();
  final locale = Localizations.maybeLocaleOf(context)?.toLanguageTag();
  final today = DateTime(current.year, current.month, current.day);
  final day = DateTime(time.year, time.month, time.day);
  final days = today.difference(day).inDays;
  DateFormat format(DateFormat Function(String?) make) {
    try {
      return make(locale);
    } catch (_) {
      return make(null);
    }
  }

  if (days <= 0) return format(DateFormat.jm).format(time);
  if (days < 7) return format(DateFormat.E).format(time);
  if (time.year == current.year) return format(DateFormat.MMMd).format(time);
  return format(DateFormat.yMMMd).format(time);
}
