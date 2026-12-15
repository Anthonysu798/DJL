import 'package:flutter/cupertino.dart'
    show CupertinoTextThemeData, CupertinoThemeData;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../core/design/djl_tokens.dart';
import '../features/settings/domain/appearance.dart';

ThemeData djlTheme(
  Brightness brightness, {
  AppFontStyle font = AppFontStyle.system,
  bool liquidGlass = true,
}) {
  final dark = brightness == Brightness.dark;
  final colors = dark ? DjlColors.dark : DjlColors.light;
  // Every Material role is pinned to a token so no tinted default leaks in.
  final scheme = ColorScheme(
    brightness: brightness,
    primary: colors.ink,
    onPrimary: colors.onInk,
    primaryContainer: colors.surfaceSunken,
    onPrimaryContainer: colors.ink,
    secondary: colors.ink,
    onSecondary: colors.onInk,
    secondaryContainer: colors.surfaceSunken,
    onSecondaryContainer: colors.ink,
    tertiary: colors.ink,
    onTertiary: colors.onInk,
    tertiaryContainer: colors.surfaceSunken,
    onTertiaryContainer: colors.ink,
    // Problems are told in words, in ink. Red (`danger`) is kept for
    // destructive actions, which use it directly.
    error: colors.ink,
    onError: colors.onInk,
    errorContainer: colors.surfaceRaised,
    onErrorContainer: colors.ink,
    surface: colors.surface,
    onSurface: colors.ink,
    onSurfaceVariant: colors.inkMuted,
    surfaceDim: colors.surfaceSunken,
    surfaceBright: colors.surface,
    surfaceContainerLowest: colors.surface,
    surfaceContainerLow: colors.surfaceRaised,
    surfaceContainer: colors.surfaceRaised,
    surfaceContainerHigh: colors.surfaceSunken,
    surfaceContainerHighest: colors.surfaceSunken,
    outline: colors.inkFaint,
    outlineVariant: colors.hairline,
    inverseSurface: colors.ink,
    onInverseSurface: colors.onInk,
    inversePrimary: colors.onInk,
    surfaceTint: Colors.transparent,
    shadow: const Color(0xff000000),
    scrim: const Color(0xff000000),
  );
  // Android gets the bundled grotesk; iOS keeps the system face.
  final family =
      font.family ??
      (defaultTargetPlatform == TargetPlatform.android ? 'Geist' : null);
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: family,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
  );
  TextStyle? style(TextStyle? from, double size, FontWeight weight) =>
      from?.copyWith(
        fontSize: size,
        fontWeight: weight,
        // Tighter at display sizes, the way a grotesk is set in print.
        letterSpacing: size >= 20
            ? -.4
            : size >= 16
            ? -.15
            : 0,
        color: colors.ink,
      );
  final text = base.textTheme;
  // Built from the theme's own label style so it animates with Material's.
  final buttonText = text.labelLarge?.copyWith(
    inherit: false,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    letterSpacing: -.15,
  );
  return base.copyWith(
    textTheme: text.copyWith(
      headlineLarge: style(text.headlineLarge, 30, FontWeight.w700),
      headlineMedium: style(text.headlineMedium, 22, FontWeight.w700),
      headlineSmall: style(text.headlineSmall, 18, FontWeight.w600),
      titleLarge: style(text.titleLarge, 20, FontWeight.w600),
      titleMedium: style(text.titleMedium, 16, FontWeight.w600),
      titleSmall: style(text.titleSmall, 14, FontWeight.w600),
      bodyLarge: style(text.bodyLarge, 16, FontWeight.w400),
      bodyMedium: style(text.bodyMedium, 15, FontWeight.w400),
      bodySmall: style(
        text.bodySmall,
        13,
        FontWeight.w400,
      )?.copyWith(color: colors.inkMuted),
      labelLarge: style(text.labelLarge, 15, FontWeight.w600),
      labelMedium: style(
        text.labelMedium,
        12,
        FontWeight.w500,
      )?.copyWith(color: colors.inkMuted),
      labelSmall: style(
        text.labelSmall,
        11,
        FontWeight.w500,
      )?.copyWith(color: colors.inkMuted),
    ),
    extensions: [
      colors,
      DjlAppearance(font: font, liquidGlass: liquidGlass),
    ],
    cupertinoOverrideTheme: CupertinoThemeData(
      brightness: brightness,
      primaryColor: colors.ink,
      scaffoldBackgroundColor: colors.canvas,
      barBackgroundColor: colors.canvas,
      textTheme: family == null ? null : _cupertinoText(family),
    ),
    scaffoldBackgroundColor: colors.canvas,
    iconTheme: IconThemeData(color: colors.ink, size: 22),
    // Progress is a quiet hairline, not a thick Material bar.
    progressIndicatorTheme: ProgressIndicatorThemeData(
      color: colors.ink,
      linearTrackColor: colors.hairline,
      linearMinHeight: 2,
      circularTrackColor: Colors.transparent,
      borderRadius: BorderRadius.circular(1),
    ),
    // Notices sit on the page itself, not on a grey slab with a rule.
    bannerTheme: MaterialBannerThemeData(
      backgroundColor: colors.surface,
      surfaceTintColor: Colors.transparent,
      dividerColor: Colors.transparent,
      elevation: 0,
      contentTextStyle: TextStyle(color: colors.inkMuted, fontSize: 14),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: colors.canvas,
      foregroundColor: colors.ink,
      scrolledUnderElevation: 0,
      elevation: 0,
      centerTitle: false,
    ),
    // Dark fields are a raised fill; light ones stay white with a fine line.
    // Only the default border: fields that set their own (composers) keep it.
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: colors.surfaceRaised,
      hintStyle: TextStyle(color: colors.inkMuted),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(DjlRadius.md),
        borderSide: dark ? BorderSide.none : BorderSide(color: colors.hairline),
      ),
    ),
    // One button system: an ink pill for the main action, a hairline pill
    // for everything beside it, and semibold ink for text actions. Same
    // height and type on every screen, in both themes.
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 52),
        shape: const StadiumBorder(),
        backgroundColor: colors.go,
        foregroundColor: Colors.white,
        disabledBackgroundColor: dark
            ? colors.surfaceSunken
            : colors.go.withValues(alpha: .35),
        disabledForegroundColor: dark
            ? colors.ink.withValues(alpha: .38)
            : Colors.white,
        textStyle: buttonText,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 52),
        shape: const StadiumBorder(),
        backgroundColor: dark ? colors.surfaceRaised : colors.surface,
        foregroundColor: colors.ink,
        disabledForegroundColor: colors.ink.withValues(alpha: .38),
        side: BorderSide(color: colors.hairline),
        textStyle: buttonText,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: colors.ink,
        textStyle: buttonText?.copyWith(fontSize: 15, letterSpacing: 0),
      ),
    ),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: colors.ink,
      foregroundColor: colors.onInk,
    ),
    textSelectionTheme: TextSelectionThemeData(
      cursorColor: dark ? colors.ink : colors.accent,
      selectionColor: (dark ? colors.ink : colors.accent).withValues(
        alpha: dark ? .18 : .2,
      ),
      selectionHandleColor: dark ? colors.ink : colors.accent,
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: colors.surface,
      surfaceTintColor: Colors.transparent,
      // The hairline keeps a sheet's edge visible on a black page.
      shape: RoundedRectangleBorder(
        side: BorderSide(color: colors.hairline),
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(DjlRadius.lg),
        ),
      ),
    ),
    dialogTheme: DialogThemeData(
      // A light dim, so a glass dialog still shows the page behind it.
      barrierColor: Colors.black.withValues(alpha: dark ? .38 : .18),
      backgroundColor: colors.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        side: BorderSide(color: colors.hairline),
        borderRadius: BorderRadius.circular(DjlRadius.lg),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: colors.ink,
      contentTextStyle: TextStyle(color: colors.onInk, fontSize: 14),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(DjlRadius.md),
      ),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.disabled)) return null;
        return states.contains(WidgetState.selected)
            ? colors.onInk
            : colors.surface;
      }),
      trackColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.disabled)) return null;
        return states.contains(WidgetState.selected)
            ? colors.ink
            : colors.inkFaint;
      }),
      trackOutlineColor: const WidgetStatePropertyAll(Colors.transparent),
      trackOutlineWidth: const WidgetStatePropertyAll(0),
    ),
    dividerTheme: DividerThemeData(color: colors.hairline, space: 1),
  );
}

// Cupertino widgets fall back to Roboto on Android unless told the family.
CupertinoTextThemeData _cupertinoText(String family) {
  const base = CupertinoTextThemeData();
  TextStyle f(TextStyle style) => style.copyWith(fontFamily: family);
  return CupertinoTextThemeData(
    textStyle: f(base.textStyle),
    actionTextStyle: f(base.actionTextStyle),
    actionSmallTextStyle: f(base.actionSmallTextStyle),
    tabLabelTextStyle: f(base.tabLabelTextStyle),
    navTitleTextStyle: f(base.navTitleTextStyle),
    navLargeTitleTextStyle: f(base.navLargeTitleTextStyle),
    navActionTextStyle: f(base.navActionTextStyle),
    pickerTextStyle: f(base.pickerTextStyle),
    dateTimePickerTextStyle: f(base.dateTimePickerTextStyle),
  );
}
