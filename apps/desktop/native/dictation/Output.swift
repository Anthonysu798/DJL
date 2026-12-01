import Darwin
import Foundation

/// NDJSON on stdout: one JSON object per line. The last line decides the exit code.
enum Output {
    private static let lock = NSLock()

    static func emit(_ object: [String: Any]) {
        lock.lock()
        defer { lock.unlock() }
        write(object)
    }

    /// Writes the final line and exits: 0 after a result or status, 1 after an error.
    /// The lock is never released, so a racing timeout or signal cannot print a second final line.
    static func finish(_ object: [String: Any]) -> Never {
        lock.lock()
        write(object)
        exit(object["type"] as? String == "error" ? EXIT_FAILURE : EXIT_SUCCESS)
    }

    static func fail(_ code: String, _ message: String) -> Never {
        finish(["type": "error", "code": code, "message": message])
    }

    private static func write(_ object: [String: Any]) {
        guard var line = try? JSONSerialization.data(
            withJSONObject: object,
            options: [.sortedKeys, .withoutEscapingSlashes]
        ) else { return }
        line.append(0x0A)
        FileHandle.standardOutput.write(line)
    }
}

/// An expected failure that maps to one of the contract's error codes.
struct HelperError: Error {
    let code: String
    let message: String

    init(_ code: String, _ message: String) {
        self.code = code
        self.message = message
    }
}
