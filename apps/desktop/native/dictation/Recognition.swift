import AVFoundation
import Foundation
import Speech

/// On-device recognition APIs, best first.
enum RecognitionApi: String {
    case speechTranscriber
    case dictationTranscriber
    case sfSpeech
}

struct Selection {
    let api: RecognitionApi
    let locale: Locale
}

func requestedLocale(_ value: String) -> Locale {
    value == "auto" ? Locale.current : Locale(identifier: value)
}

func bcp47(_ locale: Locale) -> String {
    if #available(macOS 13, *) {
        return locale.identifier(.bcp47)
    }
    return locale.identifier.replacingOccurrences(of: "_", with: "-")
}

/// The first API, in preference order, that supports the locale on this Mac.
func selectApi(for requested: Locale) async -> Selection? {
    if #available(macOS 26, *) {
        if SpeechTranscriber.isAvailable,
           let locale = await SpeechTranscriber.supportedLocale(equivalentTo: requested) {
            return Selection(api: .speechTranscriber, locale: locale)
        }
        if let locale = await DictationTranscriber.supportedLocale(equivalentTo: requested) {
            return Selection(api: .dictationTranscriber, locale: locale)
        }
    }
    if let recognizer = SFSpeechRecognizer(locale: requested) {
        return Selection(api: .sfSpeech, locale: recognizer.locale)
    }
    return nil
}

@available(macOS 26, *)
private func analyzerModule(_ selection: Selection) -> any SpeechModule {
    switch selection.api {
    case .speechTranscriber:
        return SpeechTranscriber(locale: selection.locale, preset: .transcription)
    default:
        return DictationTranscriber(locale: selection.locale, preset: .longDictation)
    }
}

private func authorizationName(_ status: SFSpeechRecognizerAuthorizationStatus) -> String {
    switch status {
    case .authorized: return "authorized"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "notDetermined"
    @unknown default: return "notDetermined"
    }
}

// MARK: - status

func statusLine(localeArgument: String) async -> [String: Any] {
    let requested = requestedLocale(localeArgument)
    let selection = await selectApi(for: requested)
    var assetsInstalled = false
    var authorization = authorizationName(SFSpeechRecognizer.authorizationStatus())

    if let selection {
        if selection.api == .sfSpeech {
            assetsInstalled = SFSpeechRecognizer(locale: selection.locale)?.supportsOnDeviceRecognition ?? false
        } else if #available(macOS 26, *) {
            // SpeechAnalyzer modules need no speech-recognition authorization.
            authorization = "notRequired"
            assetsInstalled = await AssetInventory.status(forModules: [analyzerModule(selection)]) == .installed
        }
    }

    return [
        "type": "status",
        "available": selection != nil && authorization != "denied" && authorization != "restricted",
        "api": selection.map { $0.api.rawValue as Any } ?? NSNull(),
        "locale": selection.map { bcp47($0.locale) } ?? (localeArgument == "auto" ? bcp47(requested) : localeArgument),
        "localeSupported": selection != nil,
        "assetsInstalled": assetsInstalled,
        "authorization": authorization,
        "os": ProcessInfo.processInfo.operatingSystemVersionString,
    ]
}

// MARK: - request-authorization

func requestAuthorization() async {
    await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
        SFSpeechRecognizer.requestAuthorization { _ in continuation.resume() }
    }
}

// MARK: - install-assets

func installAssets(localeArgument: String) async throws {
    guard let selection = await selectApi(for: requestedLocale(localeArgument)) else {
        throw HelperError("localeUnsupported", "On-device speech recognition does not support \(localeArgument).")
    }
    guard #available(macOS 26, *), selection.api != .sfSpeech else {
        throw HelperError(
            "unavailable",
            "This macOS version cannot download speech models on request. Add the language under System Settings > Keyboard > Dictation."
        )
    }
    guard let request = try await AssetInventory.assetInstallationRequest(supporting: [analyzerModule(selection)]) else {
        return
    }

    let progress = request.progress
    let reporter = DispatchSource.makeTimerSource(queue: .global(qos: .utility))
    reporter.schedule(deadline: .now() + .milliseconds(200), repeating: .milliseconds(200))
    reporter.setEventHandler {
        Output.emit(["type": "progress", "fraction": min(max(progress.fractionCompleted, 0), 1)])
    }
    reporter.resume()
    defer { reporter.cancel() }
    try await request.downloadAndInstall()
}

// MARK: - transcribe

func transcribe(inputPath: String, localeArgument: String) async throws -> [String: Any] {
    guard inputPath.hasPrefix("/") else {
        throw HelperError("badInput", "--input must be an absolute path.")
    }
    let url = URL(fileURLWithPath: inputPath)
    let file: AVAudioFile
    do {
        file = try AVAudioFile(forReading: url)
    } catch {
        throw HelperError("badInput", "Could not read audio from \(inputPath): \(error.localizedDescription)")
    }
    guard file.length > 0 else {
        throw HelperError("noSpeech", "The recording is empty.")
    }

    guard let selection = await selectApi(for: requestedLocale(localeArgument)) else {
        throw HelperError("localeUnsupported", "On-device speech recognition does not support \(localeArgument).")
    }

    let text: String
    if selection.api == .sfSpeech {
        text = try await transcribeWithRecognizer(selection.locale, url: url)
    } else if #available(macOS 26, *) {
        text = try await transcribeWithAnalyzer(selection, file: file)
    } else {
        throw HelperError("unavailable", "On-device speech recognition is unavailable.")
    }

    let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else {
        throw HelperError("noSpeech", "No speech was recognized in the recording.")
    }
    return ["type": "result", "text": trimmed, "locale": bcp47(selection.locale), "api": selection.api.rawValue]
}

@available(macOS 26, *)
private func transcribeWithAnalyzer(_ selection: Selection, file: AVAudioFile) async throws -> String {
    let module = analyzerModule(selection)
    switch await AssetInventory.status(forModules: [module]) {
    case .installed:
        break
    case .unsupported:
        throw HelperError("localeUnsupported", "On-device speech recognition does not support \(bcp47(selection.locale)).")
    default:
        throw HelperError("assetsMissing", "The on-device speech model for \(bcp47(selection.locale)) is not installed.")
    }

    let collector: Task<String, Error>
    if let transcriber = module as? SpeechTranscriber {
        collector = Task {
            var text = ""
            for try await result in transcriber.results { text += String(result.text.characters) }
            return text
        }
    } else if let transcriber = module as? DictationTranscriber {
        collector = Task {
            var text = ""
            for try await result in transcriber.results { text += String(result.text.characters) }
            return text
        }
    } else {
        throw HelperError("unavailable", "Unexpected speech module.")
    }

    let analyzer = SpeechAnalyzer(modules: [module])
    do {
        if let end = try await analyzer.analyzeSequence(from: file) {
            try await analyzer.finalizeAndFinish(through: end)
        } else {
            await analyzer.cancelAndFinishNow()
        }
        return try await collector.value
    } catch let error as SFSpeechError {
        collector.cancel()
        switch error.code {
        case .noModel, .assetLocaleNotAllocated:
            throw HelperError("assetsMissing", error.localizedDescription)
        case .cannotAllocateUnsupportedLocale:
            throw HelperError("localeUnsupported", error.localizedDescription)
        default:
            throw HelperError("unavailable", error.localizedDescription)
        }
    } catch {
        collector.cancel()
        throw error
    }
}

private func transcribeWithRecognizer(_ locale: Locale, url: URL) async throws -> String {
    switch SFSpeechRecognizer.authorizationStatus() {
    case .authorized:
        break
    case .notDetermined:
        throw HelperError("permissionDenied", "Speech recognition has not been allowed yet. Run request-authorization first.")
    default:
        throw HelperError(
            "permissionDenied",
            "Speech recognition is turned off for DJL in System Settings > Privacy & Security > Speech Recognition."
        )
    }
    guard let recognizer = SFSpeechRecognizer(locale: locale) else {
        throw HelperError("localeUnsupported", "On-device speech recognition does not support \(bcp47(locale)).")
    }
    guard recognizer.supportsOnDeviceRecognition else {
        throw HelperError("assetsMissing", "The on-device speech model for \(bcp47(locale)) is not installed.")
    }
    guard recognizer.isAvailable else {
        throw HelperError("unavailable", "Speech recognition is unavailable right now.")
    }

    let queue = OperationQueue()
    queue.maxConcurrentOperationCount = 1
    recognizer.queue = queue
    let request = SFSpeechURLRecognitionRequest(url: url)
    request.requiresOnDeviceRecognition = true
    request.shouldReportPartialResults = false
    if #available(macOS 13, *) {
        request.addsPunctuation = true
    }

    return try await withCheckedThrowingContinuation { continuation in
        var resumed = false
        // Handlers run one at a time on `queue`, so `resumed` needs no lock.
        recognizer.recognitionTask(with: request) { result, error in
            guard !resumed else { return }
            if let error = error as NSError? {
                resumed = true
                // kAFAssistantErrorDomain 1110: no speech detected.
                let code = error.domain == "kAFAssistantErrorDomain" && error.code == 1110 ? "noSpeech" : "unavailable"
                continuation.resume(throwing: HelperError(code, error.localizedDescription))
            } else if let result, result.isFinal {
                resumed = true
                continuation.resume(returning: result.bestTranscription.formattedString)
            }
        }
    }
}
