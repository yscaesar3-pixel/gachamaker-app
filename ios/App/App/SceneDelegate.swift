import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GachaBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        for context in connectionOptions.urlContexts { GachaSharePlugin.receive(context.url) }
        for activity in connectionOptions.userActivities where activity.activityType == NSUserActivityTypeBrowsingWeb {
            if let url = activity.webpageURL { GachaSharePlugin.receive(url) }
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
        for context in URLContexts { GachaSharePlugin.receive(context.url) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
        if userActivity.activityType == NSUserActivityTypeBrowsingWeb, let url = userActivity.webpageURL {
            GachaSharePlugin.receive(url)
        }
    }
}


// Local share/copy and incoming links: no third-party SDK, clipboard reads or network calls.
final class GachaBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        let plugin = GachaSharePlugin()
        GachaSharePlugin.active = plugin
        bridge?.registerPluginInstance(plugin)
    }
}

@objc(GachaSharePlugin)
public final class GachaSharePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GachaSharePlugin"
    public let jsName = "GachaShare"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "copy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takePendingLink", returnType: CAPPluginReturnPromise)
    ]

    // Scene callbacks run on the main thread. Save a cold-start URL until JS
    // has registered its listener; warm starts use the same one-shot queue.
    fileprivate static weak var active: GachaSharePlugin?
    private static var pendingLink: String?

    fileprivate static func receive(_ url: URL) {
        let value = url.absoluteString
        guard value.utf8.count <= 1800,
              value.hasPrefix("https://yscaesar3-pixel.github.io/gacha-share/#g=") ||
              value.hasPrefix("gachamaker-yutaxxx://share/#g=") else { return }
        DispatchQueue.main.async {
            GachaSharePlugin.pendingLink = value
            GachaSharePlugin.active?.notifyListeners("incomingShare", data: [:])
        }
    }

    @objc public func takePendingLink(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = Self.pendingLink {
                Self.pendingLink = nil
                call.resolve(["url": url])
            } else {
                call.resolve()
            }
        }
    }

    private func shareText(_ call: CAPPluginCall) -> String? {
        guard let text = call.getString("text"), !text.isEmpty, text.utf16.count <= 16000 else {
            call.reject("Invalid share text")
            return nil
        }
        return text
    }

    @objc public func copy(_ call: CAPPluginCall) {
        guard let text = shareText(call) else { return }
        DispatchQueue.main.async {
            UIPasteboard.general.string = text
            call.resolve()
        }
    }

    @objc public func share(_ call: CAPPluginCall) {
        guard let text = shareText(call) else { return }
        DispatchQueue.main.async { [weak self] in
            guard let presenter = self?.bridge?.viewController,
                  presenter.viewIfLoaded?.window != nil,
                  presenter.presentedViewController == nil else {
                call.reject("Share sheet unavailable")
                return
            }
            let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = presenter.view
                popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
            }
            sheet.completionWithItemsHandler = { _, completed, _, error in
                if let error = error { call.reject(error.localizedDescription) }
                else { call.resolve(["completed": completed]) }
            }
            presenter.present(sheet, animated: true)
        }
    }
}
