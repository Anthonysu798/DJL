// A task another bot handed to this bot's chat (`djl_hand_off` on the
// computer). Only the computer makes one: its message id names the sending bot
// (`bot-handoff-h<hop>-<bot>-<nonce>`) and its text starts with who it is
// from, so a message the person typed never reads as one.
import '../../pairing/data/pairing_repository.dart' show RemoteJson;

final _handoffId = RegExp(r'^bot-handoff-h\d+-[A-Za-z0-9_]+-[A-Za-z0-9_]+$');
final _handoffHeader = RegExp(r'^From (.+) \(another of your bots\):\n\n');

typedef DesktopBotHandoff = ({String fromBotName, String task});

DesktopBotHandoff? desktopBotHandoff(RemoteJson item, String text) {
  final id = item['id'];
  if (id is! String || !_handoffId.hasMatch(id)) return null;
  final header = _handoffHeader.firstMatch(text);
  if (header == null) return null;
  return (fromBotName: header.group(1)!, task: text.substring(header.end));
}
