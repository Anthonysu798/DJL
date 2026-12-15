part of 'desktop_controller.dart';

/// A DJL machine the connected computer added over SSH (a VPS running
/// `djl serve`) that this phone has not paired with yet. The computer hands
/// over the machine's pairing code, so adding it is one tap instead of a typed
/// code.
class MachineOffer {
  const MachineOffer({
    required this.name,
    required this.code,
    required this.macDeviceId,
  });

  final String name;
  final String code;

  /// The machine's own id on the relay: offers for machines already paired
  /// are dropped by it.
  final String macDeviceId;
}

extension DesktopMachineOffers on DesktopController {
  Future<void> loadMachineOffers({
    Duration timeout = const Duration(seconds: 20),
  }) async {
    if (!supportsMachinePairing) {
      if (machineOffers.isEmpty) return;
      machineOffers = const [];
      _notify();
      return;
    }
    final mac = active?.macDeviceId;
    bool stale() => _disposed || active?.macDeviceId != mac;
    try {
      final result = await transport.request(
        'djl/machines/phonePairings',
        {},
        timeout: timeout,
      );
      if (stale()) return;
      final offers = <MachineOffer>[];
      for (final entry
          in result['data'] is List ? result['data'] as List : const []) {
        if (entry is! Map ||
            entry['machineName'] is! String ||
            entry['pairingCode'] is! String) {
          continue;
        }
        final Pairing pair;
        try {
          // Read-only on the relay: it names the machine behind the code.
          pair = await pairings.resolveCode(
            entry['pairingCode'] as String,
            defaultRelayUrl(),
          );
        } catch (_) {
          continue; // Expired, or the machine is offline: nothing to offer.
        }
        if (stale()) return;
        if (pair.macDeviceId == mac ||
            trusted.any((saved) => saved.macDeviceId == pair.macDeviceId)) {
          continue;
        }
        offers.add(
          MachineOffer(
            name: entry['machineName'] as String,
            code: entry['pairingCode'] as String,
            macDeviceId: pair.macDeviceId,
          ),
        );
      }
      machineOffers = offers;
    } catch (_) {
      // A computer that is slow to answer keeps what it offered last; a code
      // that ran out meanwhile fails at pairing with the reason.
      return;
    }
    _notify();
  }

  /// Pairs with the machine and switches to it, as a typed code would.
  Future<void> addMachineOffer(MachineOffer offer) =>
      pairCode(offer.code, defaultRelayUrl());
}
