import Darwin
import Dispatch

/// Exits when the process that started the helper goes away, so an abandoned transcription or
/// download never outlives DJL. Same check as appsnap/ParentProcessMonitor.swift, on a dispatch
/// timer because this helper parks the main thread in dispatchMain() instead of a run loop.
final class ParentProcessMonitor {
    private let originalParentProcessIdentifier = getppid()
    private var timer: DispatchSourceTimer?

    func start() {
        guard originalParentProcessIdentifier > 1 else {
            exit(EXIT_FAILURE)
        }

        let parent = originalParentProcessIdentifier
        let timer = DispatchSource.makeTimerSource(queue: .global(qos: .utility))
        timer.schedule(deadline: .now(), repeating: .milliseconds(500))
        timer.setEventHandler {
            if getppid() != parent || (Darwin.kill(parent, 0) != 0 && errno == ESRCH) {
                exit(EXIT_FAILURE)
            }
        }
        timer.resume()
        self.timer = timer
    }
}
