import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../../core/design/djl_tokens.dart';

/// Tabler brand icons (MIT, see assets/platforms/LICENSE), as the desktop maps them.
const multiPostPlatformAssets = <String, String>{
  'bilibili': 'assets/platforms/bilibili.svg',
  'bluesky': 'assets/platforms/bluesky.svg',
  'douban': 'assets/platforms/douban.svg',
  'douyin': 'assets/platforms/tiktok.svg',
  'facebook': 'assets/platforms/facebook.svg',
  'instagram': 'assets/platforms/instagram.svg',
  'linkedin': 'assets/platforms/linkedin.svg',
  'medium': 'assets/platforms/medium.svg',
  'pinterest': 'assets/platforms/pinterest.svg',
  'reddit': 'assets/platforms/reddit.svg',
  'threads': 'assets/platforms/threads.svg',
  'tiktok': 'assets/platforms/tiktok.svg',
  'weixin': 'assets/platforms/wechat.svg',
  'weixinchannel': 'assets/platforms/wechat.svg',
  'weibo': 'assets/platforms/weibo.svg',
  'wordpress': 'assets/platforms/wordpress.svg',
  'x': 'assets/platforms/x.svg',
  'youtube': 'assets/platforms/youtube.svg',
  'zhihu': 'assets/platforms/zhihu.svg',
  'webhook': 'assets/platforms/webhook.svg',
};

class MultiPostPlatformMark extends StatelessWidget {
  const MultiPostPlatformMark({
    super.key,
    required this.platformKey,
    required this.name,
    this.size = 18,
  });

  final String platformKey, name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final ink = DjlColors.of(context).ink;
    final asset = multiPostPlatformAssets[platformKey];
    if (asset != null) {
      return SvgPicture.asset(
        asset,
        width: size,
        height: size,
        excludeFromSemantics: true,
        colorFilter: ColorFilter.mode(ink, BlendMode.srcIn),
      );
    }
    final letter = name.trim().isEmpty
        ? '?'
        : name.trim().characters.first.toUpperCase();
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: ink.withValues(alpha: .45)),
        ),
        child: Text(
          letter,
          textScaler: TextScaler.noScaling,
          style: TextStyle(
            fontSize: size * .56,
            fontWeight: FontWeight.w600,
            color: ink,
          ),
        ),
      ),
    );
  }
}
