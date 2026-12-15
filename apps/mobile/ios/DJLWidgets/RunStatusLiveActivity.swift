import ActivityKit
import SwiftUI
import WidgetKit

struct RunStatusLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RunStatusAttributes.self) { context in
            // Lock Screen: the system material, so it reads on light and dark
            // wallpapers alike.
            RunStatusLockScreenView(state: context.state, stale: context.isStale)
                .padding(16)
                .widgetURL(context.isStale ? nil : context.state.primaryURL)
        } dynamicIsland: { context in
            let state = context.state, stale = context.isStale
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    StatusMark(state: state, stale: stale, size: 44)
                        .padding(.leading, 6)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    PhaseBadge(state: state, stale: stale).padding(.trailing, 6)
                }
                DynamicIslandExpandedRegion(.center) {
                    (stale ? Text("Open DJL") : state.headline)
                        .font(.headline)
                        .lineLimit(1)
                        .padding(.top, 2)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if stale {
                        Text(state.runningCount > 0 ? "Paused · Open DJL for current status" : "Open DJL for current status")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    } else {
                        VStack(alignment: .leading, spacing: 8) {
                            LiveBar(state: state, tint: state.phase.tint)
                            if let detail = state.leadRow?.detail, !detail.isEmpty {
                                Label(detail, systemImage: "folder")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(1)
                            }
                            if state.rows.count > 1, state.hasTitles {
                                RunRowList(rows: Array(state.rows.dropFirst().prefix(2)), compact: true)
                            }
                        }
                        .padding(.horizontal, 6)
                    }
                }
            } compactLeading: {
                DJLGlyph(size: 16)
            } compactTrailing: {
                CompactStatus(state: state, stale: stale)
            } minimal: {
                MinimalStatus(state: state, stale: stale)
            }
            .keylineTint(stale ? .white : state.phase.tint)
            .widgetURL(stale ? nil : state.primaryURL)
        }
    }
}

// MARK: - Phase

/// What the whole activity is doing, from the most urgent row down.
enum RunPhase {
    case working, finishing, paused, failed, done

    var label: LocalizedStringKey {
        switch self {
        case .working: "Working"
        case .finishing: "Finishing"
        case .paused: "Paused"
        case .failed: "Failed"
        case .done: "Done"
        }
    }

    var symbol: String {
        switch self {
        case .working, .finishing: "circle.dotted"
        case .paused: "pause.circle.fill"
        case .failed: "exclamationmark.circle.fill"
        case .done: "checkmark.circle.fill"
        }
    }

    /// The only colours: DJL blue while an agent works, iOS green when it is
    /// done. A failure is said in words, in white, never red.
    var tint: Color {
        switch self {
        case .working, .finishing: DJLPalette.accent
        case .done: DJLPalette.go
        case .paused, .failed: .white
        }
    }

    init(_ state: String) {
        switch state {
        case "running": self = .working
        case "finishing": self = .finishing
        case "paused": self = .paused
        case "failed": self = .failed
        default: self = .done
        }
    }
}

enum DJLPalette {
    /// DJL blue, lifted for black (#5B9BFF).
    static let accent = Color(red: 0.357, green: 0.608, blue: 1.0)
    /// iOS system green on black (#30D158).
    static let go = Color(red: 0.188, green: 0.820, blue: 0.345)
}

extension RunStatusAttributes.ContentState {
    /// The row people care about most: one still working, then a failure,
    /// then whatever finished.
    var leadRow: RunStatusRow? {
        rows.first { ["running", "finishing"].contains($0.state) }
            ?? rows.first { $0.state == "paused" }
            ?? rows.first { $0.state == "failed" }
            ?? rows.first
    }

    var phase: RunPhase { leadRow.map { RunPhase($0.state) } ?? .done }

    var leadStart: Date? {
        guard let row = leadRow, ["running", "finishing"].contains(row.state) else { return nil }
        return Date(timeIntervalSince1970: TimeInterval(row.startedAt) / 1000)
    }

    /// The window the live ring and bar fill over: five minutes from the
    /// latest progress the computer reported (a run reads as quiet 30 minutes
    /// after it). New progress restarts them, so they show the run is alive,
    /// not a completion percentage.
    var liveWindow: ClosedRange<Date>? {
        guard leadStart != nil, let row = leadRow else { return nil }
        let quiet = Date(timeIntervalSince1970: TimeInterval(row.staleAt) / 1000)
        let latest = quiet.addingTimeInterval(-30 * 60)
        return latest...latest.addingTimeInterval(5 * 60)
    }

    /// What the island says when the task has no visible title (titles are
    /// private unless the person shows task details on the Lock Screen).
    var headline: Text {
        if let title = leadRow?.title, !title.isEmpty { return Text(verbatim: title) }
        switch phase {
        case .working, .finishing: return Text("Your agent is working")
        case .paused: return Text("Task paused")
        case .failed: return Text("Task failed")
        case .done: return Text("Task finished")
        }
    }

    var hasTitles: Bool { rows.contains { $0.title?.isEmpty == false } }
}

// MARK: - Pieces

/// The DJL monogram from the symbol set, tinted like text.
struct DJLGlyph: View {
    var size: CGFloat
    var body: some View {
        Image("djl_symbol_medium")
            .resizable()
            .scaledToFit()
            .frame(width: size * 1.28, height: size)
            .foregroundStyle(.white)
            .accessibilityLabel("DJL")
    }
}

/// Elapsed time for the task that is working, counting up live.
private struct ElapsedTimer: View {
    let start: Date
    var body: some View {
        Text(timerInterval: start...Date.distantFuture, countsDown: false)
            .monospacedDigit()
            .multilineTextAlignment(.trailing)
    }
}

/// A ring that keeps moving while an agent works: timer-driven, so the
/// system animates it even while the app is suspended.
private struct LiveRing: View {
    let window: ClosedRange<Date>
    var tint: Color = DJLPalette.accent
    var body: some View {
        ProgressView(timerInterval: window, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
            .progressViewStyle(.circular)
            .tint(tint)
    }
}

/// A thin bar under the title that fills the same way.
private struct LiveBar: View {
    let state: RunStatusAttributes.ContentState
    let tint: Color
    var body: some View {
        if let window = state.liveWindow {
            ProgressView(timerInterval: window, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                .progressViewStyle(.linear)
                .tint(tint)
        } else {
            // Finished or failed: a settled, full bar in the phase colour.
            ProgressView(value: 1)
                .progressViewStyle(.linear)
                .tint(state.phase == .done ? tint : Color.white.opacity(0.35))
        }
    }
}

/// The DJL glyph inside the live ring, or the outcome when the run is over.
private struct StatusMark: View {
    let state: RunStatusAttributes.ContentState
    let stale: Bool
    var size: CGFloat
    var body: some View {
        ZStack {
            Circle().fill(Color.white.opacity(0.1))
            if !stale, let window = state.liveWindow {
                LiveRing(window: window)
                DJLGlyph(size: size * 0.32)
            } else if !stale, state.phase == .done || state.phase == .failed {
                Image(systemName: state.phase.symbol)
                    .font(.system(size: size * 0.5, weight: .semibold))
                    .foregroundStyle(state.phase.tint)
            } else {
                DJLGlyph(size: size * 0.32)
            }
        }
        .frame(width: size, height: size)
    }
}

private struct CompactStatus: View {
    let state: RunStatusAttributes.ContentState
    let stale: Bool
    var body: some View {
        if stale {
            Text("Open")
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.white.opacity(0.7))
        } else if let start = state.leadStart, let window = state.liveWindow {
            HStack(spacing: 5) {
                LiveRing(window: window)
                    .frame(width: 14, height: 14)
                ElapsedTimer(start: start)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(DJLPalette.accent)
                    .frame(maxWidth: 38)
            }
        } else {
            Image(systemName: state.phase.symbol)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(state.phase.tint)
        }
    }
}

private struct MinimalStatus: View {
    let state: RunStatusAttributes.ContentState
    let stale: Bool
    var body: some View {
        if !stale, let window = state.liveWindow {
            ZStack {
                LiveRing(window: window)
                DJLGlyph(size: 7)
            }
        } else if !stale, state.phase == .done || state.phase == .failed {
            Image(systemName: state.phase.symbol)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(state.phase.tint)
        } else {
            DJLGlyph(size: 11)
        }
    }
}

private struct PhaseBadge: View {
    let state: RunStatusAttributes.ContentState
    let stale: Bool
    var body: some View {
        VStack(alignment: .trailing, spacing: 1) {
            if stale {
                Text("Task status").font(.caption).foregroundStyle(.secondary)
            } else if let start = state.leadStart {
                ElapsedTimer(start: start)
                    .font(.system(size: 22, weight: .semibold, design: .rounded))
                    .foregroundStyle(DJLPalette.accent)
                    .frame(maxWidth: 84, alignment: .trailing)
                Text(state.phase.label)
                    .font(.caption2.weight(.medium))
                    .foregroundStyle(.secondary)
            } else {
                Label(state.phase.label, systemImage: state.phase.symbol)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(state.phase.tint)
            }
        }
    }
}

private struct RunRowList: View {
    let rows: [RunStatusRow]
    var compact = false
    var body: some View {
        VStack(alignment: .leading, spacing: compact ? 6 : 8) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                if let url = row.url.flatMap(URL.init(string:)) {
                    Link(destination: url) { RunRow(row: row) }
                } else {
                    RunRow(row: row)
                }
            }
        }
    }
}

private struct RunRow: View {
    let row: RunStatusRow
    var body: some View {
        let phase = RunPhase(row.state)
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Image(systemName: phase.symbol)
                .font(.footnote.weight(.semibold))
                .foregroundStyle(phase == .paused || phase == .failed ? Color.secondary : phase.tint)
                .frame(width: 16)
            VStack(alignment: .leading, spacing: 1) {
                Text(row.title?.isEmpty == false ? row.title! : String(localized: phase.labelResource))
                    .font(.subheadline.weight(.medium))
                    .lineLimit(1)
                if let detail = row.detail, !detail.isEmpty {
                    Text(detail).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            Text(phase.label).font(.caption).foregroundStyle(.secondary)
        }
    }
}

private extension RunPhase {
    var labelResource: LocalizedStringResource {
        switch self {
        case .working: "Working"
        case .finishing: "Finishing"
        case .paused: "Paused"
        case .failed: "Failed"
        case .done: "Done"
        }
    }
}

/// The Lock Screen banner: glyph and status on top, then the tasks.
private struct RunStatusLockScreenView: View {
    let state: RunStatusAttributes.ContentState
    let stale: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Image("djl_symbol_medium")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 23, height: 18)
                    .accessibilityLabel("DJL")
                Text("DJL").font(.headline)
                Spacer()
                if stale {
                    Text("Open DJL").font(.caption).foregroundStyle(.secondary)
                } else {
                    Label(state.phase.label, systemImage: state.phase.symbol)
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(state.phase == .paused || state.phase == .failed ? Color.primary : state.phase.lockScreenTint)
                    if let start = state.leadStart {
                        Text(timerInterval: start...Date.distantFuture, countsDown: false)
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: 56, alignment: .trailing)
                    }
                }
            }
            if stale {
                // ActivityKit marks the whole content stale at the first row
                // deadline. Hide outcomes, counts and private links together.
                Text(state.runningCount > 0 ? "Paused · Open DJL for current status" : "Open DJL for current status")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            } else {
                if let window = state.liveWindow {
                    ProgressView(timerInterval: window, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
                        .progressViewStyle(.linear)
                        .tint(state.phase.lockScreenTint)
                }
                if state.hasTitles {
                    RunRowList(rows: state.rows)
                } else {
                    state.headline.font(.subheadline.weight(.medium))
                }
                if state.rows.count > 1 {
                    Text("\(state.runningCount) active/paused · \(state.failedCount) failed · \(state.readyCount) ready")
                        .font(.caption2)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }
}

private extension RunPhase {
    /// Darker shades for a light Lock Screen material: DJL blue #1F6FEB and
    /// iOS green, both readable on white and on dark glass.
    var lockScreenTint: Color {
        switch self {
        case .working, .finishing: Color(red: 0.122, green: 0.435, blue: 0.922)
        case .done: Color(red: 0.204, green: 0.780, blue: 0.349)
        case .paused, .failed: .primary
        }
    }
}
