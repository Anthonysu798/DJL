// djl-dictation-helper: transcribes a WAV file with Apple's on-device speech recognition.
// The DJL server spawns it and reads NDJSON from stdout. Commands:
//   status --locale <bcp47|auto>
//   install-assets --locale <bcp47|auto>
//   transcribe --input <absolute wav path> --locale <bcp47|auto> [--timeout-ms N]
//   request-authorization [--locale <bcp47|auto>]

import Darwin
import Dispatch
import Foundation

private let commandOptions: [String: (required: Set<String>, optional: Set<String>)] = [
    "status": (["--locale"], []),
    "install-assets": (["--locale"], []),
    "transcribe": (["--input", "--locale"], ["--timeout-ms"]),
    "request-authorization": ([], ["--locale"]),
]

private func parseCommandLine(_ arguments: [String]) throws -> (command: String, options: [String: String]) {
    guard let command = arguments.first, let spec = commandOptions[command] else {
        throw HelperError("badInput", "Unknown command. Use status, install-assets, transcribe or request-authorization.")
    }
    var options: [String: String] = [:]
    var index = 1
    while index < arguments.count {
        let name = arguments[index]
        guard spec.required.contains(name) || spec.optional.contains(name) else {
            throw HelperError("badInput", "Unknown argument for \(command): \(name)")
        }
        guard index + 1 < arguments.count, !arguments[index + 1].isEmpty else {
            throw HelperError("badInput", "\(name) requires a value.")
        }
        options[name] = arguments[index + 1]
        index += 2
    }
    if let missing = spec.required.sorted().first(where: { options[$0] == nil }) {
        throw HelperError("badInput", "\(command) requires \(missing).")
    }
    return (command, options)
}

let parentMonitor = ParentProcessMonitor()
parentMonitor.start()

let invocation: (command: String, options: [String: String])
do {
    invocation = try parseCommandLine(Array(CommandLine.arguments.dropFirst()))
} catch {
    let failure = error as? HelperError ?? HelperError("badInput", String(describing: error))
    Output.fail(failure.code, failure.message)
}

var timeoutMilliseconds = 60_000
if let value = invocation.options["--timeout-ms"] {
    guard let parsed = Int(value), parsed > 0 else {
        Output.fail("badInput", "--timeout-ms must be a positive integer.")
    }
    timeoutMilliseconds = parsed
}

let work = Task.detached {
    do {
        switch invocation.command {
        case "status":
            Output.finish(await statusLine(localeArgument: invocation.options["--locale"]!))
        case "install-assets":
            try await installAssets(localeArgument: invocation.options["--locale"]!)
            Output.finish(["type": "result"])
        case "transcribe":
            Output.finish(try await transcribe(
                inputPath: invocation.options["--input"]!,
                localeArgument: invocation.options["--locale"]!
            ))
        default:
            await requestAuthorization()
            Output.finish(await statusLine(localeArgument: invocation.options["--locale"] ?? "auto"))
        }
    } catch let error as HelperError {
        Output.fail(error.code, error.message)
    } catch is CancellationError {
        Output.fail("cancelled", "The request was cancelled.")
    } catch {
        Output.fail("unavailable", error.localizedDescription)
    }
}

if invocation.command == "transcribe" {
    DispatchQueue.global().asyncAfter(deadline: .now() + .milliseconds(timeoutMilliseconds)) {
        work.cancel()
        Output.fail("timeout", "Transcription took longer than \(timeoutMilliseconds) ms.")
    }
}

// SIGTERM cancels the work (an asset download stops instead of continuing in the background),
// then exits 1 even if the cancellation does not unwind promptly.
signal(SIGTERM, SIG_IGN)
let terminationSource = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .global())
terminationSource.setEventHandler {
    work.cancel()
    DispatchQueue.global().asyncAfter(deadline: .now() + .seconds(2)) {
        Output.fail("cancelled", "The request was cancelled.")
    }
}
terminationSource.resume()

dispatchMain()
