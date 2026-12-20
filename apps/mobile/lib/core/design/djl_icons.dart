import 'package:flutter/widgets.dart';

/// The app's single icon family. Screens name what an icon means; the glyph
/// set is chosen here.
///
/// Every glyph is a Hugeicons icon built into assets/fonts/DjlIcons.ttf by
/// tool/icons/build_icon_font.py, which also writes the codepoints below.
/// Change an icon in tool/icons/djl_icons_map.json and rerun the script.
abstract final class DjlIcons {
  static const String _family = 'DjlIcons';

  // Navigation
  static const IconData back = IconData(0xE000, fontFamily: _family);
  static const IconData chevronLeft = IconData(0xE001, fontFamily: _family);
  static const IconData chevronRight = IconData(0xE002, fontFamily: _family);
  static const IconData chevronUp = IconData(0xE003, fontFamily: _family);
  static const IconData chevronDown = IconData(0xE004, fontFamily: _family);
  static const IconData expandVertical = IconData(0xE005, fontFamily: _family);
  static const IconData menu = IconData(0xE006, fontFamily: _family);
  static const IconData more = IconData(0xE007, fontFamily: _family);
  static const IconData close = IconData(0xE008, fontFamily: _family);
  static const IconData clear = IconData(0xE009, fontFamily: _family);
  static const IconData search = IconData(0xE00A, fontFamily: _family);
  static const IconData arrowUp = IconData(0xE00B, fontFamily: _family);
  static const IconData arrowDown = IconData(0xE00C, fontFamily: _family);
  static const IconData arrowRight = IconData(0xE00D, fontFamily: _family);
  static const IconData arrowUpRight = IconData(0xE00E, fontFamily: _family);
  static const IconData arrowCircleRight = IconData(
    0xE00F,
    fontFamily: _family,
  );
  static const IconData arrowBendLeft = IconData(0xE010, fontFamily: _family);
  static const IconData arrowBendRight = IconData(0xE011, fontFamily: _family);
  static const IconData expand = IconData(0xE012, fontFamily: _family);
  static const IconData swap = IconData(0xE013, fontFamily: _family);
  static const IconData openExternal = IconData(0xE014, fontFamily: _family);
  static const IconData openBrowser = IconData(0xE015, fontFamily: _family);

  // Actions
  static const IconData add = IconData(0xE016, fontFamily: _family);
  static const IconData minus = IconData(0xE017, fontFamily: _family);
  static const IconData check = IconData(0xE018, fontFamily: _family);
  static const IconData checkCircle = IconData(0xE019, fontFamily: _family);
  static const IconData checkCircleFill = IconData(0xE01A, fontFamily: _family);
  static const IconData circle = IconData(0xE01B, fontFamily: _family);
  static const IconData circleFill = IconData(0xE01C, fontFamily: _family);
  static const IconData edit = IconData(0xE01D, fontFamily: _family);
  static const IconData compose = IconData(0xE01E, fontFamily: _family);
  static const IconData copy = IconData(0xE01F, fontFamily: _family);
  static const IconData flag = IconData(0xE020, fontFamily: _family);
  static const IconData delete = IconData(0xE021, fontFamily: _family);
  static const IconData archive = IconData(0xE022, fontFamily: _family);
  static const IconData pin = IconData(0xE023, fontFamily: _family);
  static const IconData pinFill = IconData(0xE024, fontFamily: _family);
  static const IconData unpin = IconData(0xE025, fontFamily: _family);
  static const IconData share = IconData(0xE026, fontFamily: _family);
  static const IconData upload = IconData(0xE027, fontFamily: _family);
  static const IconData download = IconData(0xE028, fontFamily: _family);
  static const IconData update = IconData(0xE029, fontFamily: _family);
  static const IconData refresh = IconData(0xE02A, fontFamily: _family);
  static const IconData sync = IconData(0xE02B, fontFamily: _family);
  static const IconData undo = IconData(0xE02C, fontFamily: _family);
  static const IconData restore = IconData(0xE02D, fontFamily: _family);
  static const IconData link = IconData(0xE02E, fontFamily: _family);
  static const IconData scan = IconData(0xE02F, fontFamily: _family);
  static const IconData power = IconData(0xE030, fontFamily: _family);

  // Playback and voice
  static const IconData play = IconData(0xE031, fontFamily: _family);
  static const IconData pause = IconData(0xE032, fontFamily: _family);
  static const IconData pauseCircle = IconData(0xE033, fontFamily: _family);
  static const IconData stop = IconData(0xE034, fontFamily: _family);
  static const IconData stopCircle = IconData(0xE035, fontFamily: _family);
  static const IconData mic = IconData(0xE036, fontFamily: _family);
  static const IconData micActive = IconData(0xE037, fontFamily: _family);
  static const IconData speaker = IconData(0xE038, fontFamily: _family);
  static const IconData personality = IconData(0xE039, fontFamily: _family);
  static const IconData memory = IconData(0xE03A, fontFamily: _family);
  static const IconData keyboard = IconData(0xE03B, fontFamily: _family);

  // Conversation
  static const IconData chat = IconData(0xE03C, fontFamily: _family);
  static const IconData chatFill = IconData(0xE03D, fontFamily: _family);
  static const IconData chatText = IconData(0xE03E, fontFamily: _family);
  static const IconData chats = IconData(0xE03F, fontFamily: _family);
  static const IconData chatsFill = IconData(0xE040, fontFamily: _family);
  static const IconData group = IconData(0xE041, fontFamily: _family);
  static const IconData groupFill = IconData(0xE042, fontFamily: _family);
  // A square glyph, so the Bots tab sits even with its neighbours.
  static const IconData bot = IconData(0xE043, fontFamily: _family);
  static const IconData botFill = IconData(0xE044, fontFamily: _family);
  static const IconData mention = IconData(0xE045, fontFamily: _family);
  static const IconData send = IconData(0xE046, fontFamily: _family);
  static const IconData feedback = IconData(0xE047, fontFamily: _family);
  static const IconData report = IconData(0xE048, fontFamily: _family);

  // Status
  static const IconData info = IconData(0xE049, fontFamily: _family);
  static const IconData error = IconData(0xE04A, fontFamily: _family);
  static const IconData warning = IconData(0xE04B, fontFamily: _family);
  static const IconData warningFill = IconData(0xE04C, fontFamily: _family);
  static const IconData clock = IconData(0xE04D, fontFamily: _family);
  static const IconData timer = IconData(0xE04E, fontFamily: _family);
  static const IconData hourglass = IconData(0xE04F, fontFamily: _family);
  static const IconData bell = IconData(0xE050, fontFamily: _family);
  static const IconData bellRinging = IconData(0xE051, fontFamily: _family);
  static const IconData lock = IconData(0xE052, fontFamily: _family);
  static const IconData shieldCheck = IconData(0xE053, fontFamily: _family);
  static const IconData hand = IconData(0xE054, fontFamily: _family);
  static const IconData visible = IconData(0xE055, fontFamily: _family);
  static const IconData hidden = IconData(0xE056, fontFamily: _family);
  static const IconData hiddenFill = IconData(0xE057, fontFamily: _family);

  // Things
  static const IconData laptop = IconData(0xE058, fontFamily: _family);
  static const IconData desktop = IconData(0xE059, fontFamily: _family);
  static const IconData offline = IconData(0xE05A, fontFamily: _family);
  static const IconData cloud = IconData(0xE05B, fontFamily: _family);
  static const IconData globe = IconData(0xE05C, fontFamily: _family);
  static const IconData account = IconData(0xE05D, fontFamily: _family);
  static const IconData accountFill = IconData(0xE05E, fontFamily: _family);
  static const IconData settings = IconData(0xE05F, fontFamily: _family);
  static const IconData appearance = IconData(0xE060, fontFamily: _family);
  static const IconData sun = IconData(0xE061, fontFamily: _family);
  static const IconData image = IconData(0xE062, fontFamily: _family);
  static const IconData images = IconData(0xE063, fontFamily: _family);
  static const IconData socialPost = IconData(0xE064, fontFamily: _family);
  static const IconData video = IconData(0xE065, fontFamily: _family);
  static const IconData calendar = IconData(0xE066, fontFamily: _family);
  static const IconData document = IconData(0xE067, fontFamily: _family);
  static const IconData attach = IconData(0xE068, fontFamily: _family);
  static const IconData camera = IconData(0xE069, fontFamily: _family);
  static const IconData file = IconData(0xE06A, fontFamily: _family);
  static const IconData filePdf = IconData(0xE06B, fontFamily: _family);
  static const IconData fileDoc = IconData(0xE06C, fontFamily: _family);
  static const IconData fileSlides = IconData(0xE06D, fontFamily: _family);
  static const IconData fileSheet = IconData(0xE06E, fontFamily: _family);
  static const IconData fileCode = IconData(0xE06F, fontFamily: _family);
  static const IconData fileArchive = IconData(0xE070, fontFamily: _family);
  static const IconData folder = IconData(0xE071, fontFamily: _family);
  static const IconData folderAdd = IconData(0xE072, fontFamily: _family);
  static const IconData quick = IconData(0xE073, fontFamily: _family);
  static const IconData model = IconData(0xE074, fontFamily: _family);
  static const IconData attention = IconData(0xE075, fontFamily: _family);
  static const IconData attentionFill = IconData(0xE076, fontFamily: _family);
  static const IconData book = IconData(0xE077, fontFamily: _family);
  static const IconData mail = IconData(0xE078, fontFamily: _family);
  static const IconData mailCode = IconData(0xE079, fontFamily: _family);
  static const IconData tag = IconData(0xE07A, fontFamily: _family);
  static const IconData diamond = IconData(0xE07B, fontFamily: _family);
  static const IconData textAlign = IconData(0xE07C, fontFamily: _family);
  static const IconData apple = IconData(0xE07D, fontFamily: _family);
  static const IconData google = IconData(0xE07E, fontFamily: _family);

  // Developer tools, shown under "More"
  static const IconData tool = IconData(0xE07F, fontFamily: _family);
  static const IconData terminal = IconData(0xE080, fontFamily: _family);
  static const IconData code = IconData(0xE081, fontFamily: _family);
  static const IconData branch = IconData(0xE082, fontFamily: _family);
  static const IconData diff = IconData(0xE083, fontFamily: _family);
  static const IconData goal = IconData(0xE084, fontFamily: _family);
  static const IconData checklist = IconData(0xE085, fontFamily: _family);
  static const IconData chip = IconData(0xE086, fontFamily: _family);
  static const IconData storage = IconData(0xE087, fontFamily: _family);
  static const IconData folderOpen = IconData(0xE088, fontFamily: _family);
  static const IconData folderLink = IconData(0xE089, fontFamily: _family);
  static const IconData gitCommit = IconData(0xE08A, fontFamily: _family);
  static const IconData gitFork = IconData(0xE08B, fontFamily: _family);
  static const IconData github = IconData(0xE08C, fontFamily: _family);
  static const IconData cloudUpload = IconData(0xE08D, fontFamily: _family);
  static const IconData arrowUpCircle = IconData(0xE08E, fontFamily: _family);
  static const IconData devices = IconData(0xE08F, fontFamily: _family);
  static const IconData shieldKey = IconData(0xE090, fontFamily: _family);
  static const IconData addCircle = IconData(0xE091, fontFamily: _family);
  static const IconData worktree = IconData(0xE092, fontFamily: _family);

  // A buddy's settings.
  static const IconData tidy = IconData(0xE093, fontFamily: _family);
  static const IconData ask = IconData(0xE094, fontFamily: _family);
  static const IconData computerUse = IconData(0xE095, fontFamily: _family);
  static const IconData readAloud = IconData(0xE096, fontFamily: _family);

  // The Settings tab, selected.
  static const IconData settingsFill = IconData(0xE097, fontFamily: _family);
}
