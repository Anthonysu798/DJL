import 'package:flutter/widgets.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

/// The app's single icon family. Screens name what an icon means; the glyph
/// set is chosen here.
abstract final class DjlIcons {
  // Navigation
  static const IconData back = PhosphorIconsLight.caretLeft;
  static const IconData chevronLeft = PhosphorIconsLight.caretLeft;
  static const IconData chevronRight = PhosphorIconsLight.caretRight;
  static const IconData chevronUp = PhosphorIconsLight.caretUp;
  static const IconData chevronDown = PhosphorIconsLight.caretDown;
  static const IconData expandVertical = PhosphorIconsLight.caretUpDown;
  static const IconData menu = PhosphorIconsLight.list;
  static const IconData more = PhosphorIconsLight.dotsThree;
  static const IconData close = PhosphorIconsLight.x;
  static const IconData clear = PhosphorIconsFill.xCircle;
  static const IconData search = PhosphorIconsLight.magnifyingGlass;
  static const IconData arrowUp = PhosphorIconsLight.arrowUp;
  static const IconData arrowDown = PhosphorIconsLight.arrowDown;
  static const IconData arrowRight = PhosphorIconsLight.arrowRight;
  static const IconData arrowUpRight = PhosphorIconsLight.arrowUpRight;
  static const IconData arrowCircleRight = PhosphorIconsFill.arrowCircleRight;
  static const IconData arrowBendLeft = PhosphorIconsLight.arrowBendDownLeft;
  static const IconData arrowBendRight = PhosphorIconsLight.arrowBendDownRight;
  static const IconData expand = PhosphorIconsLight.arrowsOutSimple;
  static const IconData swap = PhosphorIconsLight.arrowsLeftRight;
  static const IconData openExternal = PhosphorIconsLight.arrowSquareOut;
  static const IconData openBrowser = PhosphorIconsLight.browser;

  // Actions
  static const IconData add = PhosphorIconsLight.plus;
  static const IconData minus = PhosphorIconsLight.minus;
  static const IconData check = PhosphorIconsLight.check;
  static const IconData checkCircle = PhosphorIconsLight.checkCircle;
  static const IconData checkCircleFill = PhosphorIconsFill.checkCircle;
  static const IconData circle = PhosphorIconsLight.circle;
  static const IconData circleFill = PhosphorIconsFill.circle;
  static const IconData edit = PhosphorIconsLight.pencilSimple;
  static const IconData compose = PhosphorIconsLight.notePencil;
  static const IconData copy = PhosphorIconsLight.copy;
  static const IconData flag = PhosphorIconsLight.flag;
  static const IconData delete = PhosphorIconsLight.trash;
  static const IconData archive = PhosphorIconsLight.archive;
  static const IconData pin = PhosphorIconsLight.pushPin;
  static const IconData pinFill = PhosphorIconsFill.pushPin;
  static const IconData unpin = PhosphorIconsLight.pushPinSlash;
  static const IconData share = PhosphorIconsLight.export;
  static const IconData upload = PhosphorIconsLight.uploadSimple;
  static const IconData download = PhosphorIconsLight.downloadSimple;
  static const IconData update = PhosphorIconsLight.arrowLineDown;
  static const IconData refresh = PhosphorIconsLight.arrowClockwise;
  static const IconData sync = PhosphorIconsLight.arrowsClockwise;
  static const IconData undo = PhosphorIconsLight.arrowCounterClockwise;
  static const IconData restore = PhosphorIconsLight.clockCounterClockwise;
  static const IconData link = PhosphorIconsLight.link;
  static const IconData scan = PhosphorIconsLight.qrCode;
  static const IconData power = PhosphorIconsLight.power;

  // Playback and voice
  static const IconData play = PhosphorIconsFill.play;
  static const IconData pause = PhosphorIconsFill.pause;
  static const IconData pauseCircle = PhosphorIconsFill.pauseCircle;
  static const IconData stop = PhosphorIconsFill.stop;
  static const IconData stopCircle = PhosphorIconsLight.stopCircle;
  static const IconData mic = PhosphorIconsLight.microphone;
  static const IconData micActive = PhosphorIconsFill.microphone;
  static const IconData speaker = PhosphorIconsLight.speakerHigh;
  static const IconData personality = PhosphorIconsLight.sparkle;
  static const IconData memory = PhosphorIconsLight.brain;
  static const IconData keyboard = PhosphorIconsLight.keyboard;

  // Conversation
  static const IconData chat = PhosphorIconsLight.chatCircle;
  static const IconData chatFill = PhosphorIconsFill.chatCircle;
  static const IconData chatText = PhosphorIconsLight.chatText;
  static const IconData chats = PhosphorIconsLight.chats;
  static const IconData chatsFill = PhosphorIconsFill.chats;
  static const IconData group = PhosphorIconsLight.usersThree;
  static const IconData groupFill = PhosphorIconsFill.usersThree;
  // A square glyph, so the Bots tab sits even with its neighbours.
  static const IconData bot = PhosphorIconsLight.headCircuit;
  static const IconData botFill = PhosphorIconsFill.headCircuit;
  static const IconData mention = PhosphorIconsLight.at;
  static const IconData send = PhosphorIconsBold.arrowUp;
  static const IconData feedback = PhosphorIconsLight.chatCircleDots;
  static const IconData report = PhosphorIconsLight.flag;

  // Status
  static const IconData info = PhosphorIconsLight.info;
  static const IconData error = PhosphorIconsLight.warningCircle;
  static const IconData warning = PhosphorIconsLight.warning;
  static const IconData warningFill = PhosphorIconsFill.warning;
  static const IconData clock = PhosphorIconsLight.clock;
  static const IconData timer = PhosphorIconsLight.timer;
  static const IconData hourglass = PhosphorIconsLight.hourglass;
  static const IconData bell = PhosphorIconsLight.bell;
  static const IconData bellRinging = PhosphorIconsLight.bellRinging;
  static const IconData lock = PhosphorIconsLight.lock;
  static const IconData shieldCheck = PhosphorIconsLight.shieldCheck;
  static const IconData hand = PhosphorIconsLight.hand;
  static const IconData visible = PhosphorIconsLight.eye;
  static const IconData hidden = PhosphorIconsLight.eyeSlash;
  static const IconData hiddenFill = PhosphorIconsFill.eyeSlash;

  // Things
  static const IconData laptop = PhosphorIconsLight.laptop;
  static const IconData desktop = PhosphorIconsLight.desktop;
  static const IconData offline = PhosphorIconsLight.wifiSlash;
  static const IconData cloud = PhosphorIconsLight.cloud;
  static const IconData globe = PhosphorIconsLight.globe;
  static const IconData account = PhosphorIconsLight.userCircle;
  static const IconData accountFill = PhosphorIconsFill.userCircle;
  static const IconData settings = PhosphorIconsLight.gearSix;
  static const IconData appearance = PhosphorIconsLight.paintBrush;
  static const IconData sun = PhosphorIconsLight.sun;
  static const IconData image = PhosphorIconsLight.image;
  static const IconData images = PhosphorIconsLight.images;
  static const IconData socialPost = PhosphorIconsLight.megaphone;
  static const IconData video = PhosphorIconsLight.filmStrip;
  static const IconData calendar = PhosphorIconsLight.calendarBlank;
  static const IconData document = PhosphorIconsLight.fileText;
  static const IconData attach = PhosphorIconsLight.paperclip;
  static const IconData camera = PhosphorIconsLight.camera;
  static const IconData file = PhosphorIconsLight.file;
  static const IconData filePdf = PhosphorIconsLight.filePdf;
  static const IconData fileDoc = PhosphorIconsLight.fileDoc;
  static const IconData fileSlides = PhosphorIconsLight.filePpt;
  static const IconData fileSheet = PhosphorIconsLight.fileXls;
  static const IconData fileCode = PhosphorIconsLight.fileCode;
  static const IconData fileArchive = PhosphorIconsLight.fileZip;
  static const IconData folder = PhosphorIconsLight.folder;
  static const IconData folderAdd = PhosphorIconsLight.folderPlus;
  static const IconData quick = PhosphorIconsLight.lightning;
  static const IconData model = PhosphorIconsLight.cube;
  static const IconData attention = PhosphorIconsLight.bellSimple;
  static const IconData attentionFill = PhosphorIconsFill.bellSimple;
  static const IconData book = PhosphorIconsLight.bookOpen;
  static const IconData mail = PhosphorIconsFill.envelope;
  static const IconData mailCode = PhosphorIconsFill.envelopeSimpleOpen;
  static const IconData tag = PhosphorIconsFill.tag;
  static const IconData diamond = PhosphorIconsFill.diamond;
  static const IconData textAlign = PhosphorIconsLight.textAlignLeft;
  static const IconData apple = PhosphorIconsFill.appleLogo;
  static const IconData google = PhosphorIconsBold.googleLogo;

  // Developer tools, shown under "More"
  static const IconData tool = PhosphorIconsLight.wrench;
  static const IconData terminal = PhosphorIconsLight.terminalWindow;
  static const IconData code = PhosphorIconsLight.code;
  static const IconData branch = PhosphorIconsLight.gitBranch;
  static const IconData diff = PhosphorIconsLight.gitDiff;
  static const IconData goal = PhosphorIconsLight.target;
  static const IconData checklist = PhosphorIconsLight.listChecks;
  static const IconData chip = PhosphorIconsLight.cpu;
  static const IconData storage = PhosphorIconsLight.hardDrives;
}
