import SwiftUI
import Capacitor

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AppBridgeViewController()
    }

    func updateUIViewController(_ uiViewController: CAPBridgeViewController, context: Context) {}
}

/// Tells the page where iOS would put a bar along the top edge. On an open iPhone Duo held upright the
/// status bar only fills a corner, and CSS has the height of the safe area but not the room beside it.
/// The page's half is src/lib/topBar.ts.
class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        let topBar = TopBarPlugin()
        bridge?.registerPluginInstance(topBar)
        // Before iOS 27.1 there are no bar regions, and no iPhone Duo.
        if #available(iOS 27.1, *) {
            let tracker = TopBarTracker(frame: view.bounds)
            tracker.onChange = { [weak topBar] in topBar?.update($0) }
            view.addSubview(tracker)
        }
    }
}

class TopBarPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "TopBarPlugin"
    let jsName = "TopBar"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise)]

    private var region: [String: Double] = [:]

    @MainActor func update(_ new: [String: Double]) {
        guard new != region else { return }
        region = new
        notifyListeners("change", data: new)
    }

    @objc func get(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(self.region) }
    }
}

/// An invisible view over the web view. Its child is pinned to iOS's guide for a top bar, so Auto Layout
/// runs layoutSubviews whenever that guide moves, even if the screen and safe area stay the same.
@available(iOS 27.1, *)
private final class TopBarTracker: UIView {
    /// The height of the page's title bar buttons (--touch-target in src/app.css).
    private static let barHeight: CGFloat = 44
    var onChange: (([String: Double]) -> Void)?
    private let bar = UIView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        backgroundColor = .clear
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
        bar.translatesAutoresizingMaskIntoConstraints = false
        addSubview(bar)
        let guide = layoutGuide(for: .bar(onEdge: UIRectEdge.top, extent: Self.barHeight))
        NSLayoutConstraint.activate([
            bar.topAnchor.constraint(equalTo: guide.topAnchor),
            bar.bottomAnchor.constraint(equalTo: guide.bottomAnchor),
            bar.leftAnchor.constraint(equalTo: guide.leftAnchor),
            bar.rightAnchor.constraint(equalTo: guide.rightAnchor),
        ])
    }

    required init?(coder: NSCoder) { nil }

    override func safeAreaInsetsDidChange() {
        super.safeAreaInsetsDidChange()
        setNeedsLayout()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        guard window != nil else { return }
        onChange?([
            "safeTop": safeAreaInsets.top,
            "top": bar.frame.minY,
            "left": bar.frame.minX,
            "right": bounds.width - bar.frame.maxX,
        ])
    }
}
