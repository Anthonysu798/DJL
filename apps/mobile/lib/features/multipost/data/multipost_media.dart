import 'package:image_picker/image_picker.dart';

const multiPostMaxFileBytes = 100 * 1024 * 1024;

// The photo and video types the computer's MultiPost accepts.
const _types = {
  'jpg': 'image/jpeg',
  'jpeg': 'image/jpeg',
  'png': 'image/png',
  'webp': 'image/webp',
  'avif': 'image/avif',
  'gif': 'image/gif',
  'mp4': 'video/mp4',
  'mov': 'video/quicktime',
  'webm': 'video/webm',
};

enum MultiPostMediaIssue { tooLarge, unsupported, heic }

class MultiPostMediaException implements Exception {
  const MultiPostMediaException(this.issue);
  final MultiPostMediaIssue issue;
  @override
  String toString() => 'MultiPostMediaException($issue)';
}

/// A photo or video picked on the phone, ready to upload as it is.
class MultiPostMedia {
  const MultiPostMedia({
    required this.file,
    required this.name,
    required this.mimeType,
    required this.sizeBytes,
  });
  final XFile file;
  final String name, mimeType;
  final int sizeBytes;
  bool get video => mimeType.startsWith('video/');
}

Future<MultiPostMedia> multiPostMediaFromPick(XFile file) async {
  final name = file.name.isNotEmpty ? file.name : file.path.split('/').last;
  final extension = name.contains('.')
      ? name.split('.').last.toLowerCase()
      : '';
  // iOS saves HEIC as JPEG before Dart sees it; this guards Android.
  if (extension == 'heic' || extension == 'heif') {
    throw const MultiPostMediaException(MultiPostMediaIssue.heic);
  }
  final type = _types[extension];
  if (type == null) {
    throw const MultiPostMediaException(MultiPostMediaIssue.unsupported);
  }
  final size = await file.length();
  if (size > multiPostMaxFileBytes) {
    throw const MultiPostMediaException(MultiPostMediaIssue.tooLarge);
  }
  return MultiPostMedia(
    file: file,
    name: name,
    mimeType: type,
    sizeBytes: size,
  );
}

/// Picks originals: no resizing or recompression.
class MultiPostMediaPicker {
  MultiPostMediaPicker({ImagePicker? picker})
    : _picker = picker ?? ImagePicker();
  final ImagePicker _picker;

  Future<List<XFile>> pickPhotosAndVideos() =>
      _picker.pickMultipleMedia(requestFullMetadata: false);

  Future<XFile?> pickVideo() => _picker.pickVideo(source: ImageSource.gallery);
}
